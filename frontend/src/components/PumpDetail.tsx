import * as React from "react";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { FieldPath, useForm, useWatch, UseFormReturn } from "react-hook-form";
import { Link } from "@tanstack/react-router";
import { AlertTriangle, BookOpen, Calculator, Check, Eye, ImageUp, Loader2, Lock, Undo2, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { FormField, FormItem, FormMessage } from "@/components/ui/form";
import { EditPage } from "@/components/form/EditPage";
import { FormSection } from "@/components/form/FormSection";
import { NumberField, SelectField, TextField } from "@/components/form/fields";
import { FieldOption, fieldGridClass, lastUpdated } from "@/components/form/utils";
import { CataloguePicker, PickerChange } from "@/components/form/CataloguePicker";
import { ReportSectionNav } from "@/components/report/ReportSections";
import { HeadFlowGraph } from "@/components/chart/HeadFlowGraph";
import {
  PumpDetailFormSchema,
  MotorAndCouplingDetailFormSchema,
  MaterialDetailFormSchema,
  MechanicalSealDetailFormSchema,
  FlangeAndBearingDetailFormSchema,
} from "@/validators/pump";
import { useGetAllCompaniesDetail } from "@/hook/users/company";
import {
  useGetAllUnitLOVData,
  useGetAllPumpLOVData,
  useGetPumpDetailLOV,
  useGetMaterialDetailLOV,
  useGetShaftSealDetailLOV,
  useGetMotorDetailLOV,
  useGetMediaLOVData,
  useCreatePumpDetail,
  useGetPumpDetail,
  useUpdatePumpDetail,
  useUploadPumpImage,
} from "@/hook/pump/pump";
import { useGetCalPumpData } from "@/hook/factory_curve/factory_curve";
import {
  MediaLOVResponse,
  MotorDetailLOVResponse,
  PumpDetailLOVResponse,
  PumpMatLOVResponse,
  PumpShaftSealLOVResponse,
} from "@/types/pump/pumps";
import { CompaniesResponse } from "@/types/users/company";
import { cn } from "@/lib/utils";

/* eslint-disable @typescript-eslint/no-explicit-any */

/* ------------------------------------------------------------------ schema */

const BaseSchema = PumpDetailFormSchema.merge(MaterialDetailFormSchema)
  .merge(MotorAndCouplingDetailFormSchema)
  .merge(MechanicalSealDetailFormSchema)
  .merge(FlangeAndBearingDetailFormSchema);

const KEYS = Object.keys(BaseSchema.shape) as (keyof z.infer<typeof BaseSchema>)[];

/** Must be filled before saving. */
const REQUIRED: Record<string, string> = {
  company_code: "Pick a customer",
  pump_code_name: "Pick a pump model",
  tag_no: "Required",
  media_name: "Required",
  media_density: "Required",
  pump_speed: "Required",
  design_flow: "Required",
  design_head: "Required",
};

/** Numbers: may be blank, but if filled must be a number. */
const NUMBERS = [
  "operating_temperature", "media_density", "media_viscosity", "vapor_pressure", "media_concentration_percentage",
  "solid_diameter", "solid_percentage", "design_impeller_dia", "max_temp", "pump_speed", "design_flow", "design_head",
  "motor_speed", "motor_rated", "motor_factor", "motor_efficiency", "motor_rated_current", "voltage",
  "mech_size", "mech_main_pre", "mech_main_temp", "suction_pipe_id", "suction_pipe_length", "suction_head",
  "suction_elbow", "suction_tee", "suction_reducer", "suction_valve", "suction_y_strainer",
  "discharge_pipe_id", "discharge_pipe_length_h", "discharge_pipe_length_v",
  "discharge_head", "discharge_elbow", "discharge_tee", "discharge_reducer", "discharge_valve", "discharge_y_strainer",
];

const PumpFormSchema = BaseSchema.superRefine((v, ctx) => {
  const rec = v as Record<string, string | undefined>;
  for (const [k, msg] of Object.entries(REQUIRED)) {
    if (!rec[k] || !String(rec[k]).trim()) ctx.addIssue({ code: "custom", path: [k], message: msg });
  }
  for (const k of NUMBERS) {
    const s = String(rec[k] ?? "").trim();
    if (s && Number.isNaN(Number(s))) ctx.addIssue({ code: "custom", path: [k], message: "Enter a number" });
  }
});

type PumpForm = z.infer<typeof BaseSchema>;
type Key = FieldPath<PumpForm>;

const EMPTY = Object.fromEntries(KEYS.map((k) => [k, ""])) as PumpForm;
/** A new pump starts with the usual units picked. */
const NEW_DEFAULTS = {
  ...EMPTY,
  pump_speed_unit: "rpm",
  design_flow_unit: "m3/h",
  design_head_unit: "m",
  media_density_unit: "kg/m3",
} as PumpForm;

/** API record → form values (everything as a string, never null). */
function toForm(d: Record<string, unknown> | undefined): PumpForm {
  if (!d) return EMPTY;
  const out: Record<string, string> = {};
  for (const k of KEYS) {
    const v = d[k];
    out[k] = v === null || v === undefined ? "" : String(v);
  }
  // Dates arrive as ISO timestamps; the date inputs want YYYY-MM-DD.
  for (const k of ["doc_date", "bearing_last_chg_dt"]) if (out[k]) out[k] = out[k].slice(0, 10);
  return out as PumpForm;
}

/** Inputs of the factory-curve calculation. Changing any of them makes the results out of date. */
const CALC_INPUTS: Key[] = [
  "design_impeller_dia", "pump_model", "pump_model_size", "pump_speed", "pump_speed_unit", "design_flow",
  "design_flow_unit", "design_head", "design_head_unit", "media_name", "media_density", "media_density_unit",
];
const CALC_REQUIRED: Key[] = ["pump_speed", "design_flow", "design_head", "media_name", "media_density"];
const CALC_ERROR = "calc_results" as Key;

type Picked = Record<string, string | null | undefined>;
/** Catalogue entries use "-" for "no value". */
const blank = (v: unknown) => ["", "-", "—"].includes(String(v ?? "").trim());
/** Ids filled by a pick: applied, but not listed as a change. */
const HIDDEN_PICK = new Set(["company_id", "pump_lov_id", "mat_lov_id", "motor_lov_id", "shaft_seal_lov_id", "media_lov_id"]);
/** Labels for the "what changes" list. */
const PICK_LABELS: Record<string, string> = {
  company_code: "Customer code", customer_industry_group: "Industry group", company_name_en: "Name (EN)",
  company_name_th: "Name (TH)", address_en: "Address (EN)", address_th: "Address (TH)", map: "Map",
  province: "Province", sales_area: "Sales area",
  pump_code_name: "Pump model", pump_brand: "Brand", pump_model: "Model", pump_model_size: "Model size",
  pump_design: "Design", pump_standard: "Standard", pump_standard_no: "Standard no.", pump_impeller_type: "Impeller type",
  pump_flange_con_std: "Flange standard", pump_type_name: "Type", pump_stage: "Stages", pump_seal_chamber: "Seal chamber",
  pump_oil_seal: "Oil seal", pump_max_temp: "Max temperature", pump_suction_size_id: "Suction ID",
  pump_suction_size: "Suction size", pump_suction_rating: "Suction rating", pump_discharge_size_id: "Discharge ID",
  pump_discharge_size: "Discharge size", pump_discharge_rating: "Discharge rating", pump_impeller_max_size: "Max impeller Ø",
  mat_code_name: "Material set", pump_type_mat: "Material type", pump_mat_code: "Material code", casing_mat: "Casing",
  casing_cover_mat: "Casing cover", impeller_mat: "Impeller", liner_mat: "Liner", pump_base_mat: "Base",
  pump_head_mat: "Pump head", pump_head_cover_mat: "Pump head cover", stage_casing_diffuser_mat: "Stage casing / diffuser",
  motor_code_name: "Motor", motor_model: "Model", motor_brand: "Brand", motor_drive: "Drive", motor_standard: "Standard",
  motor_ie: "IE class", motor_speed: "Speed", motor_rated: "Rated power", motor_factor: "Power factor",
  motor_connection: "Connection", motor_phase: "Phase", motor_efficiency: "Efficiency", motor_rated_current: "Rated current",
  coup_type: "Coupling",
  shaft_seal_code_name: "Shaft seal", shaft_seal_design: "Design", shaft_seal_brand: "Brand", shaft_seal_model: "Model",
  shaft_seal_material: "Material", mechanical_seal_api_plan: "API plan",
};

/** Labels in page order, for the error summary. */
const LABELS: Record<string, string> = {
  company_code: "Customer",
  tag_no: "Tag no.",
  pump_code_name: "Pump model",
  media_name: "Media",
  operating_temperature: "Operating temperature",
  media_density: "Density",
  media_viscosity: "Viscosity",
  vapor_pressure: "Vapor pressure",
  media_concentration_percentage: "Concentration",
  solid_diameter: "Solid diameter",
  solid_percentage: "Solid percentage",
  pump_speed: "Speed",
  design_flow: "Design flow",
  design_head: "Design head",
  design_impeller_dia: "Impeller Ø",
  max_temp: "Max temperature",
  [CALC_ERROR]: "Performance results",
  motor_speed: "Motor speed",
  motor_rated: "Rated power",
  motor_factor: "Power factor",
  motor_efficiency: "Motor efficiency",
  motor_rated_current: "Rated current",
  voltage: "Voltage",
  mech_size: "Seal size",
  mech_main_pre: "Seal main pressure",
  mech_main_temp: "Seal temperature",
  suction_pipe_id: "Suction pipe ID",
  suction_pipe_length: "Suction pipe length",
  suction_head: "Suction head",
  discharge_pipe_id: "Discharge pipe ID",
  discharge_pipe_length_h: "Discharge horizontal length",
  discharge_pipe_length_v: "Discharge vertical length",
};

const SECTIONS = [
  { id: "pe-customer", label: "Customer" },
  { id: "pe-model", label: "Pump model" },
  { id: "pe-application", label: "Application" },
  { id: "pe-performance", label: "Performance" },
  { id: "pe-materials", label: "Materials" },
  { id: "pe-motor", label: "Motor" },
  { id: "pe-seal", label: "Seal" },
  { id: "pe-flanges", label: "Flanges & piping" },
  { id: "pe-bearings", label: "Bearings" },
];

const fixed = (n: number) => (typeof n === "number" && Number.isFinite(n) ? n.toFixed(2) : "");

/* ------------------------------------------------------------------ page */

export default function PumpList({ editId }: { editId?: string } = {}) {
  const isEdit = !!editId;
  const form = useForm<PumpForm>({ resolver: zodResolver(PumpFormSchema), defaultValues: isEdit ? EMPTY : NEW_DEFAULTS });
  const c = form.control;

  /* data */
  const pumpQuery = useGetPumpDetail(editId ?? null);
  const unitQuery = useGetAllUnitLOVData();
  const lovQuery = useGetAllPumpLOVData();
  const mediaQuery = useGetMediaLOVData("");
  const modelQuery = useGetPumpDetailLOV("");
  const matQuery = useGetMaterialDetailLOV("");
  const motorQuery = useGetMotorDetailLOV("");
  const sealQuery = useGetShaftSealDetailLOV("");
  const companyQuery = useGetAllCompaniesDetail();
  const pump = (isEdit ? pumpQuery.data : undefined) as Record<string, any> | undefined;

  // Edit: wait for FRESH pump data. Data remembered from an earlier visit would show at once
  // and then be silently replaced when the background refetch lands (no loading sign, and
  // anything typed in between would be wiped), so treat "not fetched since this page
  // opened" as still loading.
  const pumpLoad = {
    ...pumpQuery,
    isLoading: pumpQuery.isLoading || (pumpQuery.isFetching && !pumpQuery.isFetchedAfterMount),
  };
  const loaders = [
    ...(isEdit ? [{ label: "Pump", query: pumpLoad }] : []),
    { label: "Units", query: unitQuery },
    { label: "Lists", query: lovQuery },
    { label: "Media", query: mediaQuery },
    { label: "Pump models", query: modelQuery },
    { label: "Materials", query: matQuery },
    { label: "Motors", query: motorQuery },
    { label: "Shaft seals", query: sealQuery },
    { label: "Customers", query: companyQuery },
  ];

  /** Unit choices by LOV product name, plus any extra the LOV is missing. */
  const units = React.useCallback(
    (product: string, extra: string[] = []): FieldOption[] => {
      const vals = (unitQuery.data ?? []).filter((r) => r.product_name === product).map((r) => r.data_value ?? "");
      return [...new Set([...vals, ...extra].filter(Boolean))].map((v) => ({ value: v, label: v }));
    },
    [unitQuery.data],
  );
  /** Choices for a pump-data list. */
  const lov = React.useCallback(
    (product: string): FieldOption[] =>
      [...new Set((lovQuery.data ?? []).filter((r) => r.product_name === product).map((r) => r.data_value ?? ""))]
        .filter(Boolean)
        .map((v) => ({ value: v, label: v })),
    [lovQuery.data],
  );
  const mediaOptions = React.useMemo(
    () =>
      ((mediaQuery.data ?? []) as MediaLOVResponse[])
        .map((m) => m.media_name ?? "")
        .filter(Boolean)
        .map((v) => ({ value: v, label: v })),
    [mediaQuery.data],
  );

  /* load the pump — fresh data only, and never over changes the user has started */
  const freshPump = pumpQuery.isFetchedAfterMount ? pump : undefined;
  React.useEffect(() => {
    if (freshPump && !form.formState.isDirty) form.reset(toForm(freshPump));
  }, [freshPump, form]);

  /* photo */
  const [photo, setPhoto] = React.useState<File | null>(null);
  const [photoUrl, setPhotoUrl] = React.useState<string | null>(null);
  React.useEffect(() => () => void (photoUrl && URL.revokeObjectURL(photoUrl)), [photoUrl]);

  /* ---------------- factory-curve calculation */
  const calc = useGetCalPumpData();
  const [cal, setCal] = React.useState<any>();
  const [calError, setCalError] = React.useState<string | null>(null);
  const [calcKey, setCalcKey] = React.useState<string | null>(null);
  /** Own loading flag: the request's promise always settles, so this can't get stuck. */
  const [calcing, setCalcing] = React.useState(false);
  const calcInputs = useWatch({ control: c, name: CALC_INPUTS });
  const currentKey = JSON.stringify(calcInputs);
  const savedEfficiency = useWatch({ control: c, name: "pump_efficiency" });
  const hasResults = !!savedEfficiency || !!cal;
  const stale = hasResults && calcKey !== null && calcKey !== currentKey;

  const calcPayload = () => {
    const v = form.getValues();
    return {
      pump_lov_id: v.pump_lov_id,
      ...Object.fromEntries(CALC_INPUTS.map((k) => [k, (v as any)[k] ?? ""])),
    };
  };

  /** Puts the calculated numbers into the form. */
  const applyCal = (d: any) => {
    const set = (k: Key, val: string) => form.setValue(k, val as any, { shouldDirty: true });
    if (d.impeller_dia_estimated && d.impeller_dia_used != null) set("design_impeller_dia", String(d.impeller_dia_used));
    set("min_flow", fixed(d.min_flow_point?.point_flow));
    set("min_head", fixed(d.min_flow_point?.point_head));
    set("max_flow", fixed(d.max_flow_point?.point_flow));
    set("max_head", fixed(d.max_flow_point?.point_head));
    set("bep_flow", fixed(d.bep_point?.point_flow));
    set("bep_head", fixed(d.bep_point?.point_head));
    set("shut_off_head", fixed(d.shut_off_head));
    set("npshr", fixed(d.npshr));
    set("pump_efficiency", fixed(d.operation_point?.eff));
    set("hyd_power", fixed(d.hydraulic_power_kW));
    set("power_min_flow", fixed(d.power_min_flow_kW));
    set("power_max_flow", fixed(d.power_max_flow_kW));
    set("power_required_cal", fixed(d.power_required_cal_kW));
    set("power_bep_flow", fixed(d.power_bep_kW));
    const u = d.units ?? {};
    // `||`, not `??`: the calc can return an empty unit string, which `??`
    // kept — the auto fields then saved without a unit (e.g. Max head).
    const flowU = u.unit_flow || form.getValues("design_flow_unit") || "m3/h";
    const headU = u.unit_head || form.getValues("design_head_unit") || "m";
    for (const k of ["min_flow_unit", "max_flow_unit", "bep_flow_unit"] as Key[]) set(k, String(flowU));
    for (const k of ["min_head_unit", "max_head_unit", "bep_head_unit", "shut_off_head_unit", "npshr_unit"] as Key[])
      set(k, String(headU));
    for (const k of ["hyd_power_unit", "power_min_flow_unit", "power_max_flow_unit", "power_required_cal_unit", "power_bep_flow_unit"] as Key[])
      set(k, "kW");
    set("pump_efficiency_unit", String(u.unit_eff || "%"));
    if (d.suction_velo_m_s != null) {
      set("suction_velo", fixed(d.suction_velo_m_s));
      set("suction_velo_unit", "m/s");
    }
    if (d.discharge_velo_m_s != null) {
      set("discharge_velo", fixed(d.discharge_velo_m_s));
      set("discharge_velo_unit", "m/s");
    }
  };

  /** Runs the calculation. `apply`: write the results into the form (Recalculate), or only draw the curve (on load). */
  const runCalc = async (apply: boolean) => {
    const key = JSON.stringify(form.getValues(CALC_INPUTS));
    setCalcing(true);
    try {
      const timeout = new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), 30_000));
      const d: any = await Promise.race([calc.mutateAsync(calcPayload() as any), timeout]);
      if (d?.error) {
        setCal(undefined);
        setCalError(String(d.error));
        return;
      }
      setCal(d);
      setCalError(null);
      if (apply) {
        applyCal(d);
        form.clearErrors(CALC_ERROR);
      }
      // Results now match these inputs (re-read: the impeller Ø may have been filled in).
      setCalcKey(apply ? JSON.stringify(form.getValues(CALC_INPUTS)) : key);
    } catch (e) {
      setCal(undefined);
      setCalError(
        e instanceof Error && e.message === "timeout"
          ? "The calculation took too long. Try again."
          : "Couldn’t reach the calculation service. Try again.",
      );
    } finally {
      setCalcing(false);
    }
  };

  const recalculate = async () => {
    const ok = await form.trigger(CALC_REQUIRED);
    if (ok) runCalc(true);
  };

  // Edit: draw the curve for the saved duty point (keeps the saved numbers).
  const loadedFor = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (!freshPump || !editId || loadedFor.current === editId) return;
    loadedFor.current = editId;
    const v = toForm(freshPump) as any;
    setCalcKey(JSON.stringify(CALC_INPUTS.map((k) => v[k])));
    if (CALC_REQUIRED.every((k) => String(v[k] ?? "").trim())) runCalc(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [freshPump]);

  /* ---------------- catalogue picks */
  const setMany = (vals: Record<string, string | undefined | null>) => {
    for (const [k, v] of Object.entries(vals)) form.setValue(k as Key, (v ?? "") as any, { shouldDirty: true, shouldValidate: true });
  };
  const companyValues = (d: CompaniesResponse): Picked => ({
      company_id: d.company_id != null ? String(d.company_id) : "",
      company_code: d.customer_code,
      customer_industry_group: d.customer_industry_group,
      company_name_en: d.company_name_en,
      company_name_th: d.company_name_th,
      address_en: d.address_en,
      address_th: d.address_th,
      map: d.map,
      province: d.province,
      sales_area: d.sales_area,
  });
  const modelValues = (d: PumpDetailLOVResponse): Picked => ({
      pump_lov_id: d.pump_lov_id, pump_code_name: d.pump_code_name, pump_brand: d.pump_brand, pump_model: d.pump_model,
      pump_model_size: d.pump_model_size, pump_design: d.pump_design, pump_standard: d.pump_standard,
      pump_standard_no: d.pump_standard_no, pump_impeller_type: d.pump_impeller_type, pump_flange_con_std: d.pump_flange_con_std,
      pump_type_name: d.pump_type_name, pump_stage: d.pump_stage, pump_seal_chamber: d.pump_seal_chamber,
      pump_oil_seal: d.pump_oil_seal, pump_max_temp: d.pump_max_temp, pump_suction_size_id: d.pump_suction_size_id,
      pump_suction_size: d.pump_suction_size, pump_suction_rating: d.pump_suction_rating,
      pump_discharge_size_id: d.pump_discharge_size_id, pump_discharge_size: d.pump_discharge_size,
      pump_discharge_rating: d.pump_discharge_rating, pump_impeller_max_size: d.pump_impeller_max_size,
  });
  const pickMedia = (name: string) => {
    const m = ((mediaQuery.data ?? []) as MediaLOVResponse[]).find((x) => x.media_name === name);
    if (!m) return;
    setMany({
      media_lov_id: m.media_lov_id, media_density: m.media_density, media_density_unit: m.media_density_unit,
      media_viscosity: m.media_viscosity, media_viscosity_unit: m.media_viscosity_unit,
      media_concentration_percentage: m.media_concentration_percentage, operating_temperature: m.operating_temperature,
      vapor_pressure: m.vapor_pressure, vapor_pressure_unit: m.vapor_pressure_unit,
    });
  };
  const materialValues = (d: PumpMatLOVResponse): Picked => ({
      mat_lov_id: d.mat_lov_id, mat_code_name: d.mat_code_name, pump_type_mat: d.pump_type_mat, pump_mat_code: d.pump_mat_code,
      casing_mat: d.casing_mat, casing_cover_mat: d.casing_cover_mat, impeller_mat: d.impeller_mat, liner_mat: d.liner_mat,
      pump_base_mat: d.pump_base_mat, pump_head_mat: d.pump_head_mat, pump_head_cover_mat: d.pump_head_cover_mat,
      stage_casing_diffuser_mat: d.stage_casing_diffuser_mat,
  });
  const motorValues = (d: MotorDetailLOVResponse): Picked => ({
      motor_lov_id: d.motor_lov_id, motor_code_name: d.motor_code_name, motor_model: d.motor_model, motor_brand: d.motor_brand,
      motor_drive: d.motor_drive, motor_standard: d.motor_standard, motor_ie: d.motor_ie, motor_speed: d.motor_speed,
      motor_speed_unit: d.motor_speed_unit, motor_rated: d.motor_rated, motor_rated_unit: d.motor_rated_unit,
      motor_factor: d.motor_factor, motor_connection: d.motor_connection, motor_phase: d.motor_phase,
      motor_efficiency: d.motor_efficiency, motor_efficiency_unit: d.motor_efficiency_unit,
      motor_rated_current: d.motor_rated_current, motor_rated_current_unit: d.motor_rated_current_unit,
      ...(d.coup_type ? { coup_type: d.coup_type } : {}),
  });
  const sealValues = (d: PumpShaftSealLOVResponse): Picked => ({
      shaft_seal_lov_id: d.shaft_seal_lov_id, shaft_seal_code_name: d.shaft_seal_code_name, shaft_seal_design: d.shaft_seal_design,
      shaft_seal_brand: d.shaft_seal_brand, shaft_seal_model: d.shaft_seal_model, shaft_seal_material: d.shaft_seal_material,
      mechanical_seal_api_plan: d.mechanical_seal_api_plan,
  });

  /** What a catalogue pick would change in the form (ids hidden, units shown with their value). */
  const changesOf = (vals: Picked): PickerChange[] => {
    const cur = form.getValues() as Record<string, string | undefined>;
    const show = (src: Record<string, string | null | undefined>, k: string) => {
      const val = blank(src[k]) ? "" : String(src[k]).trim();
      const unit = blank(src[`${k}_unit`]) ? "" : String(src[`${k}_unit`]).trim();
      return val && unit ? `${val} ${unit}` : val;
    };
    return Object.keys(vals)
      .filter((k) => !HIDDEN_PICK.has(k) && !k.endsWith("_unit"))
      .map((k) => ({ key: k, label: PICK_LABELS[k] ?? k, from: show(cur, k), to: show(vals, k) }))
      .filter((ch) => ch.from !== ch.to);
  };
  /** Writes a pick into the form. keepEmpty: leave the user's value where the catalogue has none. */
  const [undo, setUndo] = React.useState<{ message: string; snapshot: Picked; section: string } | null>(null);
  const [flash, setFlash] = React.useState<string | null>(null);
  React.useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 1600);
    return () => clearTimeout(t);
  }, [flash]);
  React.useEffect(() => {
    if (!undo) return;
    const t = setTimeout(() => setUndo(null), 10_000);
    return () => clearTimeout(t);
  }, [undo]);

  /** Writes a pick into the form, then offers Undo. keepEmpty: leave the user's value where the catalogue has none. */
  const applyPick = (
    vals: Picked,
    { keepEmpty }: { keepEmpty: boolean },
    meta: { what: string; name?: string | null; section: string },
  ) => {
    const cur = form.getValues() as Record<string, string | undefined>;
    const write = Object.fromEntries(Object.entries(vals).filter(([k, v]) => !(keepEmpty && blank(v) && !blank(cur[k]))));
    const snapshot = Object.fromEntries(Object.keys(write).map((k) => [k, cur[k] ?? ""]));
    const count = Object.keys(write).filter(
      (k) => !HIDDEN_PICK.has(k) && !k.endsWith("_unit") && String(cur[k] ?? "") !== String(write[k] ?? ""),
    ).length;
    setMany(write);
    setFlash(meta.section);
    setUndo({
      message: `${meta.what} changed${meta.name ? ` to ${meta.name}` : ""} · ${count} ${count === 1 ? "field" : "fields"} updated`,
      snapshot,
      section: meta.section,
    });
  };
  const v = useWatch({ control: c }) as PumpForm;

  const undoPick = () => {
    if (!undo) return;
    setMany(undo.snapshot);
    setFlash(undo.section);
    setUndo(null);
  };

  /* ---------------- save */
  const createMutation = useCreatePumpDetail();
  const updateMutation = useUpdatePumpDetail();
  const uploadMutation = useUploadPumpImage();
  const userEmail = React.useMemo(() => {
    const raw = window.localStorage.getItem("user");
    return raw ? JSON.parse(raw)?.user?.user_email : undefined;
  }, []);

  const onSave = async (values: PumpForm) => {
    if (stale) {
      form.setError(CALC_ERROR, { message: "Out of date — press Recalculate" });
      throw new Error("stale");
    }
    const now = new Date().toISOString();
    const data = { ...values, updated_at: now, updated_by: userEmail };
    if (isEdit && editId) {
      await updateMutation.mutateAsync({ id: editId, data });
      if (photo) await uploadMutation.mutateAsync({ id: editId, file: photo });
      return { pump_id: editId };
    }
    const res: any = await createMutation.mutateAsync({ ...data, created_at: now, created_by: userEmail });
    if (photo && res?.pump_id) await uploadMutation.mutateAsync({ id: res.pump_id, file: photo });
    return res;
  };

  const title = isEdit ? "Edit pump" : "Add pump";
  const subtitle = isEdit
    ? [v.pump_code_name, v.tag_no && `Tag ${v.tag_no}`].filter(Boolean).join(" · ") || undefined
    : "Pick the customer and pump model, then fill in the duty point.";

  const choice = (name: Key, label: string, product: string, extra?: { optional?: boolean; className?: string }) => {
    const opts = lov(product);
    return opts.length ? (
      <SelectField control={c} name={name} label={label} options={opts} optional={extra?.optional} className={extra?.className} />
    ) : (
      <TextField control={c} name={name} label={label} optional={extra?.optional} className={extra?.className} />
    );
  };

  const flowUnits = units("unit_flow", ["m3/h"]);
  const headUnits = units("unit_head", ["m"]);
  const sizeUnits = units("unit_size", ["mm"]);
  const lenUnits = units("unit_size", ["m"]);

  return (
    <EditPage
      form={form}
      isNew={!isEdit}
      title={title}
      subtitle={subtitle}
      listPath={isEdit ? "/pump/pump_detail" : "/pump/total_pump"}
      listSearch={isEdit ? { id: editId! } : undefined}
      listLabel={isEdit ? v.pump_code_name || "pump" : "Total Pumps"}
      loaders={loaders}
      labels={LABELS}
      saving={createMutation.isPending || updateMutation.isPending || uploadMutation.isPending}
      saveLabel={isEdit ? "Save pump" : "Add pump"}
      meta={isEdit ? lastUpdated(pump?.updated_by, pump?.updated_at) : undefined}
      onSave={onSave}
      afterSaveTo={(res: any) =>
        res?.pump_id ? { to: "/pump/pump_detail", search: { id: String(res.pump_id) } } : { to: "/pump/total_pump" }
      }
      headerActions={
        isEdit ? (
          <Button asChild variant="outline" className="h-11 gap-2 bg-card xl:h-9">
            <Link to="/pump/pump_detail" search={{ id: editId! }}>
              <Eye className="h-4 w-4" /> View pump
            </Link>
          </Button>
        ) : undefined
      }
      nav={<ReportSectionNav sections={SECTIONS} />}
      plain
    >
      {/* 1 · Customer & installation */}
      <Card id="pe-customer" flash={flash === "pe-customer"}>
        <FormSection
          first
          number={1}
          title="Customer & installation"
          description="Who owns the pump and where it is installed."
          control={c}
          fields={["company_code", "tag_no"]}
          required={["company_code", "tag_no"]}
        >
          <Chosen
            form={form}
            name="company_code"
            label="Customer"
            required
            title={v.company_name_en || v.company_code}
            sub={[v.company_code, v.company_name_th, v.province, v.sales_area].filter(Boolean).join(" · ")}
            empty="No customer picked yet"
            picker={
              <CataloguePicker
                title="Find customer"
                description="Search by customer code or name."
                items={(companyQuery.data ?? []) as CompaniesResponse[]}
                getKey={(d) => d.customer_code ?? String(d.company_id)}
                getTitle={(d) => d.company_name_en || d.customer_code || ""}
                getSub={(d) => [d.customer_code, d.company_name_th].filter(Boolean).join(" · ")}
                getSpecs={(d) => [[d.province], [d.sales_area]]}
                selected={v.company_code}
                addHref="/users/company_edit"
                addLabel="Add a customer"
                searchPlaceholder="Search code or name…"
                filter={{ label: "Sales area", get: (d) => d.sales_area }}
                getChanges={(d) => changesOf(companyValues(d))}
                onPick={(d, o) => applyPick(companyValues(d), o, { what: "Customer", name: d.company_name_en, section: "pe-customer" })}
              />
            }
          />
          {v.company_code && (
            <Facts
              note="From the customer record — edit it in Customers"
              items={[
                ["Customer code", v.company_code],
                ["Name (EN)", v.company_name_en],
                ["Name (TH)", v.company_name_th],
                ["Industry group", v.customer_industry_group],
                ["Province", v.province],
                ["Sales area", v.sales_area],
                ["Address (EN)", v.address_en],
                ["Address (TH)", v.address_th],
                ["Map", v.map],
              ]}
            />
          )}
          <SubHead>Installation</SubHead>
          <TextField control={c} name="tag_no" label="Tag no." required placeholder="e.g. P-1101A" />
          <TextField control={c} name="serial_no" label="Serial no." optional />
          <TextField control={c} name="location" label="Location" optional placeholder="e.g. Raw Water Pump House #1" />
          {choice("pump_status", "Pump status", "pump_status", { optional: true })}
          <SubHead>Document</SubHead>
          <TextField control={c} name="doc_customer" label="Customer PO" optional />
          <TextField control={c} name="doc_no" label="Document no." optional />
          <TextField control={c} name="doc_date" label="Document date" optional type="date" />
        </FormSection>
      </Card>

      {/* 2 · Pump model */}
      <Card id="pe-model" flash={flash === "pe-model"}>
        <FormSection
          first
          number={2}
          title="Pump model"
          description="Pick the model from the catalogue — its fixed specs fill in automatically."
          control={c}
          fields={["pump_code_name"]}
          required={["pump_code_name"]}
        >
          <div className="col-span-full grid gap-x-5 gap-y-[18px] lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <div className="min-w-0 space-y-[18px]">
              <Chosen
                form={form}
                name="pump_code_name"
                label="Pump model"
                required
                title={v.pump_code_name}
                sub={[v.pump_brand, v.pump_model_size, v.pump_design, v.pump_type_name].filter(Boolean).join(" · ")}
                empty="No model picked yet"
                picker={
                  <CataloguePicker
                    title="Find pump model"
                    description="Models from Pump Data."
                    items={(modelQuery.data ?? []) as PumpDetailLOVResponse[]}
                    getKey={(d) => d.pump_lov_id ?? d.pump_code_name ?? ""}
                    getTitle={(d) => d.pump_code_name || d.pump_model || ""}
                    getSub={(d) => [d.pump_brand, d.pump_design].filter(Boolean).join(" · ")}
                    getSpecs={(d) => [
                      [d.pump_model_size, "size"],
                      [d.pump_stage, d.pump_stage === "1" ? "stage" : "stages"],
                      [d.pump_impeller_max_size, "mm max Ø"],
                      [d.pump_suction_size && d.pump_discharge_size ? `${d.pump_suction_size} / ${d.pump_discharge_size}` : undefined, "suction / discharge"],
                    ]}
                    selected={v.pump_code_name}
                    addHref="/pump/pump_detail_lov_edit"
                    addLabel="Add a pump model"
                    searchPlaceholder="Search model, size, brand…"
                    filter={{ label: "Brand", get: (d) => d.pump_brand }}
                    getChanges={(d) => changesOf(modelValues(d))}
                onPick={(d, o) => applyPick(modelValues(d), o, { what: "Pump model", name: d.pump_code_name, section: "pe-model" })}
                  />
                }
              />
              {v.pump_code_name && (
                <Facts
                  note="From the catalogue — change the model above to update"
                  items={[
                    ["Brand", v.pump_brand],
                    ["Model size", v.pump_model_size],
                    ["Design", v.pump_design],
                    ["Type", v.pump_type_name],
                    ["Standard", [v.pump_standard, v.pump_standard_no].filter(Boolean).join(" ")],
                    ["Stages", v.pump_stage],
                    ["Impeller type", v.pump_impeller_type],
                    ["Max impeller", v.pump_impeller_max_size && `${v.pump_impeller_max_size} mm`],
                    ["Max temperature", v.pump_max_temp && `${v.pump_max_temp} °C`],
                    ["Flange standard", v.pump_flange_con_std],
                    ["Seal chamber", v.pump_seal_chamber],
                    ["Oil seal", v.pump_oil_seal],
                    [
                      "Suction",
                      [v.pump_suction_size, v.pump_suction_rating, v.pump_suction_size_id && `ID ${v.pump_suction_size_id} mm`]
                        .filter(Boolean)
                        .join(" · "),
                    ],
                    [
                      "Discharge",
                      [v.pump_discharge_size, v.pump_discharge_rating, v.pump_discharge_size_id && `ID ${v.pump_discharge_size_id} mm`]
                        .filter(Boolean)
                        .join(" · "),
                    ],
                  ]}
                />
              )}
              <div className={fieldGridClass}>
                <TextField control={c} name="base_plate" label="Base plate" optional />
                <TextField control={c} name="base_plate_id" label="Base plate ID" optional />
              </div>
            </div>
            <PhotoField
              current={photoUrl ?? (pump?.pump_image as string | undefined) ?? null}
              changed={!!photo}
              onPick={(f) => {
                setPhoto(f);
                setPhotoUrl(URL.createObjectURL(f));
              }}
              onClear={() => {
                setPhoto(null);
                setPhotoUrl(null);
              }}
            />
          </div>
        </FormSection>
      </Card>

      {/* 3 · Application */}
      <Card id="pe-application" flash={flash === "pe-application"}>
        <FormSection
          first
          number={3}
          title="Application"
          description="What the pump moves and at what conditions."
          control={c}
          fields={["media_name", "operating_temperature", "media_density", "media_viscosity", "vapor_pressure", "media_concentration_percentage", "solid_diameter", "solid_percentage"]}
          required={["media_name", "media_density"]}
        >
          <SelectField control={c} name="media_name" label="Media" required options={mediaOptions} onPick={pickMedia} help="Density and viscosity fill in from the media table." />
          <NumberField control={c} name="operating_temperature" label="Operating temperature" unit="°C" optional />
          <NumberField control={c} name="media_density" label="Density" required unitName="media_density_unit" unitOptions={units("unit_density")} />
          <NumberField control={c} name="media_viscosity" label="Viscosity" optional unitName="media_viscosity_unit" unitOptions={units("unit_viscosity")} />
          <NumberField control={c} name="vapor_pressure" label="Vapor pressure" optional unitName="vapor_pressure_unit" unitOptions={units("unit_pressure")} />
          <NumberField control={c} name="media_concentration_percentage" label="Concentration" unit="%" optional />
          {choice("solid_type", "Solid type", "solid_type", { optional: true })}
          <NumberField control={c} name="solid_diameter" label="Solid diameter" unit="mm" optional />
          <NumberField control={c} name="solid_percentage" label="Solid percentage" unit="%" optional />
          <SubHead>Tank</SubHead>
          <TextField control={c} name="tank_design" label="Tank design" optional />
          <TextField control={c} name="tank_position" label="Tank position" optional />
          <TextField control={c} name="tank_pressure" label="Tank pressure" optional />
        </FormSection>
      </Card>

      {/* 4 · Performance */}
      <Card id="pe-performance" flash={flash === "pe-performance"}>
        <FormSection
          first
          number={4}
          title="Performance"
          description="Duty point. The curve and the numbers below update when you recalculate."
          control={c}
          fields={["pump_speed", "design_flow", "design_head", "design_impeller_dia", "max_temp", CALC_ERROR]}
          required={["pump_speed", "design_flow", "design_head"]}
        >
          <div className="col-span-full grid items-start gap-x-7 gap-y-[18px] xl:grid-cols-[minmax(0,0.85fr)_minmax(0,1.4fr)]">
            <div className="grid gap-x-5 gap-y-[18px] sm:grid-cols-2 xl:grid-cols-1">
              <NumberField control={c} name="pump_speed" label="Speed" required unitName="pump_speed_unit" unitOptions={units("unit_speed", ["rpm"])} />
              <NumberField control={c} name="design_flow" label="Design flow" required unitName="design_flow_unit" unitOptions={flowUnits} />
              <NumberField control={c} name="design_head" label="Design head" required unitName="design_head_unit" unitOptions={headUnits} />
              <NumberField control={c} name="design_impeller_dia" label="Impeller Ø" unit="mm" optional help="Leave blank to estimate it from flow and head." />
              <NumberField control={c} name="max_temp" label="Max temperature" unit="°C" optional />
            </div>
            <div className="min-w-0">
              {calError ? (
                <p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                  {calError}
                </p>
              ) : cal ? (
                <div className={cn("transition-opacity", calcing && "pointer-events-none opacity-50")} aria-busy={calcing}>
                  <HeadFlowGraph
                    format={cal.curve_format}
                    chartData={[
                      ...cal.desire_imp_curve_data,
                      ...cal.efficiency_curve_data,
                      cal.min_flow_point,
                      cal.max_flow_point,
                      cal.operation_point,
                      cal.bep_point,
                    ]}
                    scatter={false}
                    isLoading={false}
                    isError={false}
                    recommendedRange={cal.recommended_range}
                  />
                </div>
              ) : (
                <div
                  aria-busy={calcing}
                  className="flex h-64 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border/70 px-6 text-center text-sm text-muted-foreground"
                >
                  {calcing ? (
                    <>
                      <Loader2 className="h-6 w-6 animate-spin" />
                      Calculating the curve…
                    </>
                  ) : (
                    <>
                      <Calculator className="h-6 w-6" />
                      Fill in speed, flow, head and media, then press Calculate to see the curve.
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          <CalcBanner
            stale={stale}
            done={hasResults}
            pending={calcing}
            onRun={recalculate}
          />

          <SubHead>Calculated from the factory curve</SubHead>
          <NumberField control={c} name="pump_efficiency" label="Efficiency" auto unitName="pump_efficiency_unit" unitOptions={units("unit_efficiency")} />
          <NumberField control={c} name="shut_off_head" label="Shut-off head" auto unitName="shut_off_head_unit" unitOptions={headUnits} />
          <NumberField control={c} name="npshr" label="NPSHr" auto unitName="npshr_unit" unitOptions={units("unit_npshr", ["m"])} />
          <NumberField control={c} name="hyd_power" label="Hydraulic power" auto unitName="hyd_power_unit" unitOptions={units("unit_power")} />
          <NumberField control={c} name="power_required_cal" label="Power required" auto unitName="power_required_cal_unit" unitOptions={units("unit_power")} />
          <NumberField control={c} name="power_bep_flow" label="Power at BEP" auto unitName="power_bep_flow_unit" unitOptions={units("unit_power")} />
          <NumberField control={c} name="bep_flow" label="BEP flow" auto unitName="bep_flow_unit" unitOptions={flowUnits} />
          <NumberField control={c} name="bep_head" label="BEP head" auto unitName="bep_head_unit" unitOptions={headUnits} />
          <NumberField control={c} name="min_flow" label="Min flow" auto unitName="min_flow_unit" unitOptions={flowUnits} />
          <NumberField control={c} name="min_head" label="Min head" auto unitName="min_head_unit" unitOptions={headUnits} />
          <NumberField control={c} name="max_flow" label="Max flow" auto unitName="max_flow_unit" unitOptions={flowUnits} />
          <NumberField control={c} name="max_head" label="Max head" auto unitName="max_head_unit" unitOptions={headUnits} />
          <NumberField control={c} name="power_min_flow" label="Power at min flow" auto unitName="power_min_flow_unit" unitOptions={units("unit_power")} />
          <NumberField control={c} name="power_max_flow" label="Power at max flow" auto unitName="power_max_flow_unit" unitOptions={units("unit_power")} />
        </FormSection>
      </Card>

      {/* 5 · Materials */}
      <Card id="pe-materials" flash={flash === "pe-materials"}>
        <FormSection first number={5} title="Materials" description="Pick a set to fill everything at once, then adjust single parts if needed.">
          <Chosen
            form={form}
            name="mat_code_name"
            label="Material set"
            title={v.mat_code_name}
            sub={[v.pump_mat_code, v.pump_type_mat].filter(Boolean).join(" · ")}
            empty="No set picked — fill the parts below by hand"
            picker={
              <CataloguePicker
                title="Find material set"
                description="Material sets from Material Data."
                items={(matQuery.data ?? []) as PumpMatLOVResponse[]}
                getKey={(d) => d.mat_lov_id ?? d.mat_code_name ?? ""}
                getTitle={(d) => d.mat_code_name || ""}
                getSub={(d) => [d.pump_mat_code, d.pump_type_mat].filter(Boolean).join(" · ")}
                getSpecs={(d) => [
                  [d.casing_mat, "casing"],
                  [d.impeller_mat, "impeller"],
                ]}
                selected={v.mat_code_name}
                addHref="/pump/material_lov_edit"
                addLabel="Add a material set"
                searchPlaceholder="Search code or material…"
                getChanges={(d) => changesOf(materialValues(d))}
                onPick={(d, o) => applyPick(materialValues(d), o, { what: "Material set", name: d.mat_code_name, section: "pe-materials" })}
              />
            }
          />
          <TextField control={c} name="casing_mat" label="Casing" optional />
          <TextField control={c} name="impeller_mat" label="Impeller" optional />
          <TextField control={c} name="casing_cover_mat" label="Casing cover" optional />
          <TextField control={c} name="liner_mat" label="Liner" optional />
          <TextField control={c} name="pump_base_mat" label="Base" optional />
          <TextField control={c} name="pump_head_mat" label="Pump head" optional />
          <TextField control={c} name="pump_head_cover_mat" label="Pump head cover" optional />
          <TextField control={c} name="stage_casing_diffuser_mat" label="Stage casing / diffuser" optional />
        </FormSection>
      </Card>

      {/* 6 · Motor & coupling */}
      <Card id="pe-motor" flash={flash === "pe-motor"}>
        <FormSection
          first
          number={6}
          title="Motor & coupling"
          control={c}
          fields={["motor_speed", "motor_rated", "motor_factor", "motor_efficiency", "motor_rated_current", "voltage"]}
        >
          <Chosen
            form={form}
            name="motor_code_name"
            label="Motor"
            title={v.motor_code_name}
            sub={[
              v.motor_rated && `${v.motor_rated} ${v.motor_rated_unit ?? ""}`.trim(),
              v.motor_speed && `${v.motor_speed} ${v.motor_speed_unit ?? ""}`.trim(),
              v.motor_ie,
            ].filter(Boolean).join(" · ")}
            empty="No motor picked — fill the details below by hand"
            picker={
              <CataloguePicker
                title="Find motor"
                description="Motors from Motor Data."
                items={(motorQuery.data ?? []) as MotorDetailLOVResponse[]}
                getKey={(d) => d.motor_lov_id ?? d.motor_code_name ?? ""}
                getTitle={(d) => d.motor_code_name || d.motor_model || ""}
                getSub={(d) => d.motor_brand ?? ""}
                getSpecs={(d) => [
                  [d.motor_rated, d.motor_rated_unit || "kW"],
                  [d.motor_speed, d.motor_speed_unit || "rpm"],
                  [d.motor_ie],
                ]}
                selected={v.motor_code_name}
                addHref="/pump/motor_lov_edit"
                addLabel="Add a motor"
                searchPlaceholder="Search name, brand, kW…"
                filter={{ label: "Brand", get: (d) => d.motor_brand }}
                getChanges={(d) => changesOf(motorValues(d))}
                onPick={(d, o) => applyPick(motorValues(d), o, { what: "Motor", name: d.motor_code_name, section: "pe-motor" })}
              />
            }
          />
          <TextField control={c} name="motor_brand" label="Brand" optional />
          <TextField control={c} name="motor_model" label="Model" optional />
          <TextField control={c} name="motor_serial_no" label="Serial no." optional />
          <NumberField control={c} name="motor_rated" label="Rated power" optional unitName="motor_rated_unit" unitOptions={units("unit_power")} />
          <NumberField control={c} name="motor_speed" label="Speed" optional unitName="motor_speed_unit" unitOptions={units("unit_speed", ["rpm"])} />
          <NumberField control={c} name="voltage" label="Voltage" optional unitName="voltage_unit" unitOptions={units("unit_voltage", ["V", "kV"])} />
          <NumberField control={c} name="motor_rated_current" label="Rated current" optional unitName="motor_rated_current_unit" unitOptions={units("unit_current", ["A"])} />
          <NumberField control={c} name="motor_efficiency" label="Efficiency" optional unitName="motor_efficiency_unit" unitOptions={units("unit_efficiency")} />
          <NumberField control={c} name="motor_factor" label="Power factor" optional />
          <TextField control={c} name="motor_ie" label="IE class" optional />
          <TextField control={c} name="motor_standard" label="Standard" optional />
          <TextField control={c} name="motor_drive" label="Drive" optional />
          <TextField control={c} name="motor_phase" label="Phase" optional />
          <TextField control={c} name="motor_connection" label="Connection" optional />
          <TextField control={c} name="suggest_motor" label="Suggested motor" optional />
          <SubHead>Coupling</SubHead>
          {choice("coup_type", "Coupling type", "coup_type", { optional: true })}
        </FormSection>
      </Card>

      {/* 7 · Mechanical seal */}
      <Card id="pe-seal" flash={flash === "pe-seal"}>
        <FormSection first number={7} title="Mechanical seal" control={c} fields={["mech_size", "mech_main_pre", "mech_main_temp"]}>
          <Chosen
            form={form}
            name="shaft_seal_code_name"
            label="Shaft seal"
            title={v.shaft_seal_code_name}
            sub={[v.shaft_seal_brand, v.shaft_seal_design, v.shaft_seal_material].filter(Boolean).join(" · ")}
            empty="No seal picked — fill the details below by hand"
            picker={
              <CataloguePicker
                title="Find shaft seal"
                description="Seals from Shaft Seal Data."
                items={(sealQuery.data ?? []) as PumpShaftSealLOVResponse[]}
                getKey={(d) => d.shaft_seal_lov_id ?? d.shaft_seal_code_name ?? ""}
                getTitle={(d) => d.shaft_seal_code_name || d.shaft_seal_model || ""}
                getSub={(d) => d.shaft_seal_brand ?? ""}
                getSpecs={(d) => [
                  [d.shaft_seal_design],
                  [d.shaft_seal_material],
                  [d.mechanical_seal_api_plan],
                ]}
                selected={v.shaft_seal_code_name}
                addHref="/pump/shaft_seal_lov_edit"
                addLabel="Add a shaft seal"
                searchPlaceholder="Search code, brand, material…"
                filter={{ label: "Brand", get: (d) => d.shaft_seal_brand }}
                getChanges={(d) => changesOf(sealValues(d))}
                onPick={(d, o) => applyPick(sealValues(d), o, { what: "Shaft seal", name: d.shaft_seal_code_name, section: "pe-seal" })}
              />
            }
          />
          <TextField control={c} name="shaft_seal_brand" label="Brand" optional />
          <TextField control={c} name="shaft_seal_model" label="Model" optional />
          <TextField control={c} name="shaft_seal_design" label="Design" optional />
          <TextField control={c} name="shaft_seal_material" label="Material" optional />
          <TextField control={c} name="mechanical_seal_api_plan" label="API plan" optional />
          <TextField control={c} name="seal_cham" label="Seal chamber" optional />
          <NumberField control={c} name="mech_size" label="Size" optional unitName="mech_size_unit" unitOptions={sizeUnits} />
          <NumberField control={c} name="mech_main_pre" label="Main pressure" optional unitName="mech_main_pre_unit" unitOptions={units("unit_pressure")} />
          <NumberField control={c} name="mech_main_temp" label="Seal temperature" unit="°C" optional />
        </FormSection>
      </Card>

      {/* 8 · Flanges & piping */}
      <Card id="pe-flanges" flash={flash === "pe-flanges"}>
        <FormSection
          first
          number={8}
          title="Flanges & piping"
          description="Pipe ID and the fittings feed the velocity calculation."
          control={c}
          fields={["suction_pipe_id", "suction_pipe_length", "suction_head", "discharge_pipe_id", "discharge_pipe_length_h", "discharge_pipe_length_v"]}
        >
          {choice("flang_con_std", "Flange standard", "pump_flang_con_std", { optional: true })}
          <SubHead>Suction</SubHead>
          {choice("pump_suction_size", "Flange size", "pump_flange_size", { optional: true })}
          {choice("pump_suction_rating", "Rating", "pump_flange_rating", { optional: true })}
          {choice("suction_pipe_size", "Pipe size", "pipe_size", { optional: true })}
          {choice("suction_pipe_sch", "Pipe SCH", "pump_flange_pipe_sch", { optional: true })}
          <NumberField control={c} name="suction_pipe_id" label="Pipe ID" optional unitName="suction_pipe_id_unit" unitOptions={sizeUnits} />
          <NumberField control={c} name="suction_pipe_length" label="Pipe length" optional unitName="suction_pipe_length_unit" unitOptions={lenUnits} />
          <NumberField control={c} name="suction_head" label="Suction head" optional unitName="suction_head_unit" unitOptions={headUnits} />
          <NumberField control={c} name="suction_elbow" label="Elbows" optional />
          <NumberField control={c} name="suction_tee" label="Tees" optional />
          <NumberField control={c} name="suction_reducer" label="Reducers" optional />
          <NumberField control={c} name="suction_valve" label="Valves" optional />
          <NumberField control={c} name="suction_y_strainer" label="Y-strainers" optional />
          <TextField control={c} name="suction_other" label="Other fittings" optional />
          <NumberField control={c} name="suction_equi_length" label="Equivalent length" auto unit="m" />
          <NumberField control={c} name="suction_velo" label="Velocity" auto unitName="suction_velo_unit" unitOptions={units("unit_velocity", ["m/s"])} />
          <SubHead>Discharge</SubHead>
          {choice("pump_discharge_size", "Flange size", "pump_flange_size", { optional: true })}
          {choice("pump_discharge_rating", "Rating", "pump_flange_rating", { optional: true })}
          {choice("discharge_pipe_size", "Pipe size", "pipe_size", { optional: true })}
          {choice("discharge_pipe_sch", "Pipe SCH", "pump_flange_pipe_sch", { optional: true })}
          <NumberField control={c} name="discharge_pipe_id" label="Pipe ID" optional unitName="discharge_pipe_id_unit" unitOptions={sizeUnits} />
          <NumberField control={c} name="discharge_pipe_length_h" label="Horizontal length" optional unitName="discharge_pipe_length_h_unit" unitOptions={lenUnits} />
          <NumberField control={c} name="discharge_pipe_length_v" label="Vertical length" optional unitName="discharge_pipe_length_v_unit" unitOptions={lenUnits} />
          <NumberField control={c} name="discharge_head" label="Discharge head" optional unit="m" />
          <NumberField control={c} name="discharge_elbow" label="Elbows" optional />
          <NumberField control={c} name="discharge_tee" label="Tees" optional />
          <NumberField control={c} name="discharge_reducer" label="Reducers" optional />
          <NumberField control={c} name="discharge_valve" label="Valves" optional />
          <NumberField control={c} name="discharge_y_strainer" label="Y-strainers" optional />
          <TextField control={c} name="discharge_other" label="Other fittings" optional />
          <NumberField control={c} name="discharge_equi_length" label="Equivalent length" auto unit="m" />
          <NumberField control={c} name="discharge_velo" label="Velocity" auto unitName="discharge_velo_unit" unitOptions={units("unit_velocity", ["m/s"])} />
        </FormSection>
      </Card>

      {/* 9 · Bearings */}
      <Card id="pe-bearings" flash={flash === "pe-bearings"}>
        <FormSection first number={9} title="Bearings">
          <TextField control={c} name="bearing_de_one" label="Bearing DE 1" optional />
          <TextField control={c} name="bearing_de_two" label="Bearing DE 2" optional />
          <TextField control={c} name="bearing_nde_one" label="Bearing NDE 1" optional />
          <TextField control={c} name="bearing_nde_two" label="Bearing NDE 2" optional />
          {choice("rotation_de", "Rotation (DE)", "rotation_de", { optional: true })}
          {choice("oil_seal", "Oil seal", "oil_seal", { optional: true })}
          {choice("bearing_lubric_type", "Lubrication", "lubric_type", { optional: true })}
          {choice("bearing_lubric_brand", "Lubricant brand", "lubric_brand", { optional: true })}
          {choice("bearing_lubric_no", "Lubricant no.", "lubric_no", { optional: true })}
          <TextField control={c} name="bearing_last_chg_dt" label="Last bearing change" optional type="date" />
        </FormSection>
      </Card>

      {undo && <UndoBar message={undo.message} onUndo={undoPick} onClose={() => setUndo(null)} />}
    </EditPage>
  );
}

/* ------------------------------------------------------------------ building blocks */

function Card({ id, flash, children }: { id: string; flash?: boolean; children: React.ReactNode }) {
  return (
    <div
      id={id}
      className={cn(
        "scroll-mt-28 rounded-xl border border-border/70 bg-card shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-shadow duration-500",
        flash && "border-primary/60 shadow-[0_0_0_4px_hsl(var(--primary)/0.18)]",
      )}
    >
      {children}
    </div>
  );
}

function SubHead({ children }: { children: React.ReactNode }) {
  return (
    <div className="col-span-full mt-1 flex items-center gap-2.5 text-xs font-bold uppercase tracking-wide text-muted-foreground">
      {children}
      <span className="h-px flex-1 bg-border/50" />
    </div>
  );
}

/** Read-only values filled in by a catalogue pick. */
function Facts({ items, note }: { items: [string, string | undefined | null | false][]; note: string }) {
  return (
    <div className="col-span-full rounded-lg bg-muted/40 px-3.5 py-3">
      <div className="mb-2.5 flex items-center gap-1.5 text-xs text-muted-foreground">
        <Lock className="h-3.5 w-3.5" />
        {note}
      </div>
      <dl className="grid grid-cols-2 gap-x-5 gap-y-2.5 lg:grid-cols-4">
        {items.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-0.5 break-words text-sm text-foreground">
              {value ? value : <span className="text-muted-foreground/60">—</span>}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** The current catalogue choice as a card, with the picker button. Shows the field's error. */
function Chosen({
  form,
  name,
  label,
  required,
  title,
  sub,
  empty,
  picker,
}: {
  form: UseFormReturn<PumpForm>;
  name: Key;
  label: string;
  required?: boolean;
  title?: string;
  sub?: string;
  empty: string;
  picker: React.ReactNode;
}) {
  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field, fieldState }) => (
        <FormItem className="col-span-full min-w-0 space-y-1.5">
          <span className="flex items-center gap-1 text-[13px] font-medium leading-[18px] text-foreground">
            {label}
            {required && (
              <span aria-hidden="true" className="text-destructive">
                *
              </span>
            )}
          </span>
          <div
            className={cn(
              "flex items-center gap-3 rounded-lg border bg-card px-3 py-2.5",
              fieldState.error ? "border-destructive" : "border-border/70",
            )}
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <BookOpen className="h-[18px] w-[18px]" />
            </span>
            {/* focus target for the error summary */}
            <input ref={field.ref} readOnly tabIndex={-1} aria-hidden className="sr-only" value={(field.value as string) ?? ""} />
            <div className="min-w-0 flex-1">
              {title ? (
                <>
                  <div className="truncate text-sm font-semibold text-foreground">{title}</div>
                  {sub && <div className="truncate text-xs text-muted-foreground">{sub}</div>}
                </>
              ) : (
                <div className="text-sm text-muted-foreground">{empty}</div>
              )}
            </div>
            {picker}
          </div>
          <FormMessage className="text-xs" />
        </FormItem>
      )}
    />
  );
}

function PhotoField({
  current,
  changed,
  onPick,
  onClear,
}: {
  current: string | null;
  changed: boolean;
  onPick: (f: File) => void;
  onClear: () => void;
}) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [error, setError] = React.useState<string | null>(null);
  return (
    <div className="min-w-0 space-y-1.5">
      <span className="flex items-center gap-1 text-[13px] font-medium leading-[18px] text-foreground">
        Pump photo <span className="text-xs font-normal text-muted-foreground">(optional)</span>
      </span>
      <div className="relative flex h-52 items-center justify-center overflow-hidden rounded-lg border border-border/70 bg-white">
        {current ? (
          <img src={current} alt="Pump photo" className="max-h-full max-w-full object-contain" />
        ) : (
          <div className="flex flex-col items-center gap-1.5 text-sm text-muted-foreground">
            <ImageUp className="h-6 w-6" />
            No photo yet
          </div>
        )}
        <div className="absolute inset-x-2 bottom-2 flex gap-1.5">
          <Button
            type="button"
            variant="outline"
            className="h-9 flex-1 gap-1.5 bg-white/95"
            onClick={() => inputRef.current?.click()}
          >
            <ImageUp className="h-4 w-4" /> {current ? "Replace" : "Upload"}
          </Button>
          {changed && (
            <Button type="button" variant="outline" size="icon" aria-label="Undo photo change" className="h-9 w-9 bg-white/95" onClick={onClear}>
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          if (f.size > 5 * 1024 * 1024) {
            setError("Photo is larger than 5 MB.");
            return;
          }
          setError(null);
          onPick(f);
        }}
      />
      {error ? (
        <p className="text-xs text-destructive">{error}</p>
      ) : (
        <p className="text-xs text-muted-foreground">
          {changed ? "New photo — uploads when you save." : "JPG or PNG, up to 5 MB"}
        </p>
      )}
    </div>
  );
}

function CalcBanner({ stale, done, pending, onRun }: { stale: boolean; done: boolean; pending: boolean; onRun: () => void }) {
  const button = (
    <Button type="button" onClick={onRun} disabled={pending} className="h-10 gap-2 xl:h-9">
      <Calculator className="h-4 w-4" />
      {pending ? "Calculating…" : done ? "Recalculate" : "Calculate"}
    </Button>
  );
  if (stale)
    return (
      <div role="status" className="col-span-full flex flex-wrap items-center gap-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5 text-[13px] text-amber-900">
        <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
        <span className="min-w-[200px] flex-1">The duty point changed since the last calculation — the results below are out of date.</span>
        {button}
      </div>
    );
  return (
    <div className="col-span-full flex flex-wrap items-center gap-3 rounded-lg bg-muted/40 px-3 py-2.5 text-[13px] text-muted-foreground">
      <span className="min-w-[200px] flex-1">
        {done ? "Results match the duty point above." : "Not calculated yet — the numbers below fill in when you calculate."}
      </span>
      {button}
    </div>
  );
}

/** Small bar above the Save bar after a catalogue pick: what changed, with Undo. */
function UndoBar({ message, onUndo, onClose }: { message: string; onUndo: () => void; onClose: () => void }) {
  return (
    <div
      role="status"
      className="fixed bottom-20 left-1/2 z-40 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-3 rounded-xl bg-foreground py-2 pl-4 pr-2 text-sm text-background shadow-[0_10px_30px_rgba(15,23,42,0.25)] animate-in fade-in slide-in-from-bottom-2"
    >
      <Check className="h-4 w-4 shrink-0 text-green-400" />
      <span className="min-w-0 truncate">{message}</span>
      <button
        type="button"
        onClick={onUndo}
        className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-white/15 px-3 font-semibold hover:bg-white/25"
      >
        <Undo2 className="h-4 w-4" /> Undo
      </button>
      <button type="button" aria-label="Dismiss" onClick={onClose} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg opacity-70 hover:opacity-100">
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
