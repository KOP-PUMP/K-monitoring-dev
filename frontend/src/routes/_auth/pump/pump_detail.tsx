import * as React from "react";
import { createFileRoute, Link, useSearch } from "@tanstack/react-router";
import { ArrowLeft, Building2, FileText, Gauge, MapPin, Pencil, Wrench } from "lucide-react";

import { Button } from "@/components/ui/button";
import { HeadFlowGraph } from "@/components/chart/HeadFlowGraph";
import { PumpStatusBadge } from "@/components/table/PumpStatusBadge";
import { FormSkeleton } from "@/components/common/FormLoader";
import { ReportSectionNav } from "@/components/report/ReportSections";
import { useGetPumpDetail } from "@/hook/pump/pump";
import { useGetCalPumpData } from "@/hook/factory_curve/factory_curve";
import { useGetEngineerReportCheck } from "@/hook/engineer/engineer";
import { cn } from "@/lib/utils";
import pumpImage from "/pump_img/36 125X100-400 C34 XXD.png";

/* eslint-disable @typescript-eslint/no-explicit-any */

type Pump = Record<string, any>;

/* ------------------------------------------------------------------ value helpers */

/** Empty, or the "-" placeholder some records use. */
const isEmpty = (v: unknown) => v === null || v === undefined || ["", "-", "—"].includes(String(v).trim());

/** Nicer unit text: m3/h → m³/h, kg/m3 → kg/m³. */
const unitText = (u?: string | null) => (u ? u.replace(/m3/g, "m³").replace(/m2/g, "m²") : "");

/** Thousands separators for plain numbers (1450 → 1,450); anything else unchanged. */
function num(v: unknown) {
  const s = String(v ?? "").trim();
  if (!/^-?\d+(\.\d+)?$/.test(s)) return s;
  const [i, d] = s.split(".");
  return Number(i).toLocaleString("en-US") + (d ? `.${d}` : "");
}

function dateText(v?: string | null) {
  if (!v) return "";
  const d = new Date(v);
  return Number.isNaN(d.getTime())
    ? v
    : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function timeAgo(v: string) {
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return v;
  const days = Math.round((Date.now() - d.getTime()) / 86_400_000);
  const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  if (Math.abs(days) < 1) return "today";
  if (Math.abs(days) < 30) return rtf.format(-days, "day");
  if (Math.abs(days) < 365) return rtf.format(-Math.round(days / 30), "month");
  return rtf.format(-Math.round(days / 365), "year");
}

/* ------------------------------------------------------------------ field definitions */

type Field = {
  label: string;
  /** Value from the pump record (string), or computed. */
  value: (p: Pump) => React.ReactNode | string | null | undefined;
  span?: 1 | 2;
};

/** Value with its unit, e.g. "1,450 rpm". */
const withUnit =
  (key: string, unitKey?: string, fixedUnit?: string) =>
  (p: Pump) =>
    isEmpty(p[key]) ? null : `${num(p[key])} ${fixedUnit ?? unitText(unitKey ? p[unitKey] : "")}`.trim();
const text = (key: string) => (p: Pump) => (isEmpty(p[key]) ? null : String(p[key]));
const twoLines = (a: string, b: string, extra?: (p: Pump) => string | null) => (p: Pump) =>
  isEmpty(p[a]) && isEmpty(p[b]) ? null : (
    <>
      {p[a] || p[b]}
      {!isEmpty(p[a]) && !isEmpty(p[b]) && <span className="block text-[13px] text-muted-foreground">{p[b]}{extra?.(p) ? ` · ${extra(p)}` : ""}</span>}
    </>
  );

const SECTIONS: { id: string; title: string; nav: string; fields: Field[] }[] = [
  {
    id: "pd-general",
    title: "General",
    nav: "General",
    fields: [
      { label: "Code name", value: text("pump_code_name") },
      { label: "Brand", value: text("pump_brand") },
      { label: "Model", value: text("pump_model") },
      { label: "Model size", value: text("pump_model_size") },
      { label: "Design", value: text("pump_design") },
      { label: "Type", value: text("pump_type_name") },
      {
        label: "Standard",
        value: (p) => [p.pump_standard, p.pump_standard_no].filter((x) => !isEmpty(x)).join(" ") || null,
      },
      { label: "Stages", value: text("pump_stage") },
      { label: "Base plate", value: text("base_plate") },
      { label: "Flange standard", value: text("pump_flange_con_std") },
      { label: "Tag no.", value: text("tag_no") },
      { label: "Serial no.", value: text("serial_no") },
      { label: "Location", value: text("location") },
      { label: "Company", value: twoLines("company_name_en", "company_name_th", (p) => p.company_code || null), span: 2 },
      { label: "Address", value: twoLines("address_en", "address_th"), span: 2 },
      { label: "Customer PO", value: text("doc_customer") },
      { label: "Document no.", value: text("doc_no") },
      { label: "Document date", value: (p) => (isEmpty(p.doc_date) ? null : dateText(p.doc_date)) },
    ],
  },
  { id: "pd-performance", title: "Performance", nav: "Performance", fields: [] },
  {
    id: "pd-application",
    title: "Application",
    nav: "Application",
    fields: [
      { label: "Media", value: text("media_name") },
      { label: "Operating temperature", value: withUnit("operating_temperature", undefined, "°C") },
      { label: "Density", value: withUnit("media_density", "media_density_unit") },
      { label: "Viscosity", value: withUnit("media_viscosity", "media_viscosity_unit") },
      { label: "Vapor pressure", value: withUnit("vapor_pressure", "vapor_pressure_unit") },
      { label: "Concentration", value: withUnit("media_concentration_percentage", undefined, "%") },
      { label: "Solid type", value: text("solid_type") },
      { label: "Solid diameter", value: text("solid_diameter") },
      { label: "Solid percentage", value: withUnit("solid_percentage", undefined, "%") },
      { label: "Tank design", value: text("tank_design") },
      { label: "Tank position", value: text("tank_position") },
      { label: "Tank pressure", value: text("tank_pressure") },
      { label: "Suction head", value: withUnit("suction_head", "suction_head_unit") },
    ],
  },
  {
    id: "pd-motor",
    title: "Motor",
    nav: "Motor",
    fields: [
      { label: "Suggested motor", value: text("suggest_motor") },
      { label: "Brand", value: text("motor_brand") },
      { label: "Model", value: text("motor_model") },
      { label: "Serial no.", value: text("motor_serial_no") },
      { label: "Rated power", value: withUnit("motor_rated", "motor_rated_unit") },
      { label: "Speed", value: withUnit("motor_speed", "motor_speed_unit") },
      { label: "Rated current", value: withUnit("motor_rated_current", "motor_rated_current_unit") },
      { label: "Voltage", value: withUnit("voltage", "voltage_unit") },
      { label: "Efficiency", value: withUnit("motor_efficiency", "motor_efficiency_unit") },
      { label: "Power factor", value: text("motor_factor") },
      { label: "IE class", value: text("motor_ie") },
      { label: "Standard", value: text("motor_standard") },
      { label: "Drive", value: text("motor_drive") },
      { label: "Phase", value: text("motor_phase") },
      { label: "Connection", value: text("motor_connection") },
    ],
  },
  {
    id: "pd-materials",
    title: "Materials & impeller",
    nav: "Materials",
    fields: [
      { label: "Impeller type", value: text("pump_impeller_type") },
      {
        label: "Impeller Ø",
        value: (p) =>
          isEmpty(p.design_impeller_dia)
            ? null
            : `${num(p.design_impeller_dia)} mm${isEmpty(p.pump_impeller_max_size) ? "" : `  (max ${num(p.pump_impeller_max_size)} mm)`}`,
      },
      { label: "Impeller", value: text("impeller_mat") },
      { label: "Casing", value: text("casing_mat") },
      { label: "Casing cover", value: text("casing_cover_mat") },
      { label: "Liner", value: text("liner_mat") },
      { label: "Base", value: text("pump_base_mat") },
      { label: "Pump head", value: text("pump_head_mat") },
      { label: "Pump head cover", value: text("pump_head_cover_mat") },
      { label: "Stage casing / diffuser", value: text("stage_casing_diffuser_mat") },
    ],
  },
  {
    id: "pd-seal",
    title: "Mechanical seal",
    nav: "Seal",
    fields: [
      { label: "API plan", value: text("mechanical_seal_api_plan") },
      { label: "Brand", value: text("shaft_seal_brand") },
      { label: "Model", value: text("shaft_seal_model") },
      { label: "Design", value: text("shaft_seal_design") },
      { label: "Material", value: text("shaft_seal_material") },
      { label: "Seal chamber", value: text("seal_cham") },
      { label: "Size", value: withUnit("mech_size", "mech_size_unit") },
      { label: "Main temperature", value: withUnit("mech_main_temp", undefined, "°C") },
      { label: "Main pressure", value: withUnit("mech_main_pre", "mech_main_pre_unit") },
    ],
  },
  {
    id: "pd-flanges",
    title: "Flanges & piping",
    nav: "Flanges",
    fields: [
      { label: "Suction size", value: text("pump_suction_size") },
      { label: "Suction rating", value: text("pump_suction_rating") },
      { label: "Discharge size", value: text("pump_discharge_size") },
      { label: "Discharge rating", value: text("pump_discharge_rating") },
      { label: "Suction pipe size", value: text("suction_pipe_size") },
      { label: "Suction pipe SCH", value: text("suction_pipe_sch") },
      { label: "Suction pipe ID", value: withUnit("suction_pipe_id", "suction_pipe_id_unit") },
      { label: "Discharge pipe size", value: text("discharge_pipe_size") },
      { label: "Discharge pipe SCH", value: text("discharge_pipe_sch") },
      { label: "Discharge pipe ID", value: withUnit("discharge_pipe_id", "discharge_pipe_id_unit") },
    ],
  },
  {
    id: "pd-bearings",
    title: "Coupling & bearings",
    nav: "Coupling & bearings",
    fields: [
      { label: "Coupling", value: text("coup_type") },
      { label: "Oil seal", value: text("oil_seal") },
      { label: "Lubrication", value: text("bearing_lubric_type") },
      { label: "Lubricant brand", value: text("bearing_lubric_brand") },
      { label: "Lubricant no.", value: text("bearing_lubric_no") },
      { label: "Bearing DE 1", value: text("bearing_de_one") },
      { label: "Bearing DE 2", value: text("bearing_de_two") },
      { label: "Bearing NDE 1", value: text("bearing_nde_one") },
      { label: "Bearing NDE 2", value: text("bearing_nde_two") },
      { label: "Rotation (DE)", value: text("rotation_de") },
      { label: "Last bearing change", value: (p) => (isEmpty(p.bearing_last_chg_dt) ? null : dateText(p.bearing_last_chg_dt)) },
    ],
  },
];

/* ------------------------------------------------------------------ building blocks */

const DL_GRID = "grid gap-x-7 grid-cols-[repeat(auto-fill,minmax(max(14rem,calc((100%_-_3.5rem)/3)),1fr))]";

function DetailList({ items, className }: { items: { label: string; value: React.ReactNode; span?: number }[]; className?: string }) {
  return (
    <dl className={cn(DL_GRID, className)}>
      {items.map((it) => (
        <div
          key={it.label}
          className={cn("min-w-0 border-b border-border/40 py-2.5", it.span === 2 && "sm:col-span-2")}
        >
          <dt className="text-xs font-semibold text-muted-foreground">{it.label}</dt>
          <dd className="mt-0.5 break-words text-sm text-foreground">
            {isEmpty(it.value) ? <span className="text-muted-foreground/60">—</span> : it.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function SectionCard({
  id,
  number,
  title,
  hidden,
  showEmpty,
  onToggle,
  children,
}: {
  id: string;
  number: number;
  title: string;
  hidden?: number;
  showEmpty?: boolean;
  onToggle?: () => void;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-h`}
      className="scroll-mt-28 rounded-xl border border-border/70 bg-card px-5 pb-4 pt-5 text-foreground shadow-[0_1px_2px_rgba(15,23,42,0.04)] md:px-6"
    >
      <div className="mb-1 flex flex-wrap items-center gap-2.5">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
          {number}
        </span>
        <h3 id={`${id}-h`} className="text-base font-semibold">
          {title}
        </h3>
        {!!hidden && onToggle && (
          <span className="ml-auto text-xs text-muted-foreground">
            {showEmpty ? "Showing empty fields" : `${hidden} empty ${hidden === 1 ? "field" : "fields"} hidden`} ·{" "}
            <button type="button" onClick={onToggle} className="font-semibold text-primary hover:underline">
              {showEmpty ? "Hide" : "Show"}
            </button>
          </span>
        )}
      </div>
      {children}
    </section>
  );
}

function FieldsSection({ section, pump, number }: { section: (typeof SECTIONS)[number]; pump: Pump; number: number }) {
  const [showEmpty, setShowEmpty] = React.useState(false);
  const items = section.fields.map((f) => ({ label: f.label, value: f.value(pump) ?? null, span: f.span }));
  const hidden = items.filter((i) => isEmpty(i.value)).length;
  const shown = showEmpty ? items : items.filter((i) => !isEmpty(i.value));
  return (
    <SectionCard
      id={section.id}
      number={number}
      title={section.title}
      hidden={hidden}
      showEmpty={showEmpty}
      onToggle={() => setShowEmpty((v) => !v)}
    >
      {shown.length ? (
        <DetailList items={shown} />
      ) : (
        <p className="py-3 text-sm text-muted-foreground">No details recorded yet.</p>
      )}
    </SectionCard>
  );
}

/* ------------------------------------------------------------------ page */

function PumpDetailPage() {
  const { id } = useSearch({ from: "/_auth/pump/pump_detail" });
  const pumpQuery = useGetPumpDetail(id);
  const pump = pumpQuery.data as Pump | undefined;
  const reportsQuery = useGetEngineerReportCheck(id);

  // Factory curve / operating point, calculated from the pump record (same call as before).
  const { mutate, isPending, isError } = useGetCalPumpData();
  const [cal, setCal] = React.useState<any>();
  const [calError, setCalError] = React.useState<string | null>(null);
  React.useEffect(() => {
    if (!pump) {
      setCal(undefined);
      setCalError(null);
      return;
    }
    mutate(
      {
        pump_lov_id: pump.pump_lov_id,
        design_impeller_dia: pump.design_impeller_dia,
        pump_model: pump.pump_model,
        pump_model_size: pump.pump_model_size,
        pump_speed: pump.pump_speed,
        pump_speed_unit: pump.pump_speed_unit,
        design_flow: pump.design_flow,
        design_flow_unit: pump.design_flow_unit,
        design_head: pump.design_head,
        design_head_unit: pump.design_head_unit,
        media_name: pump.media_name,
        media_density: pump.media_density,
        media_density_unit: pump.media_density_unit,
      },
      {
        onSuccess: (data) => {
          setCal(data?.error ? undefined : data);
          setCalError(data?.error ?? null);
        },
        onError: () => {
          setCal(undefined);
          setCalError("Couldn’t calculate the curve for this pump.");
        },
      },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pump]);

  // Reports for this pump → last check date and count
  const reports: any[] = React.useMemo(() => {
    const d = reportsQuery.data as any;
    return Array.isArray(d) ? d : Array.isArray(d?.data) ? d.data : [];
  }, [reportsQuery.data]);
  const lastCheck = React.useMemo(
    () =>
      reports
        .map((r) => r.updated_at || r.created_at)
        .filter(Boolean)
        .sort()
        .at(-1) as string | undefined,
    [reports],
  );

  if (pumpQuery.isLoading) {
    return (
      <div className="flex-1 px-0 pt-2 md:px-2 xl:px-6">
        <FormSkeleton sections={3} rows={4} />
      </div>
    );
  }
  if (pumpQuery.isError || !pump) {
    return (
      <div className="flex-1 space-y-3 px-0 pt-6 md:px-2 xl:px-6">
        <Link to="/pump/total_pump" className="inline-flex items-center gap-1.5 text-[13px] text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Total Pumps
        </Link>
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          Couldn’t load this pump.{" "}
          <button type="button" className="font-semibold underline" onClick={() => pumpQuery.refetch()}>
            Retry
          </button>
        </div>
      </div>
    );
  }

  const op = cal?.operation_point;
  const bep = cal?.bep_point;
  const rr = cal?.recommended_range;
  const effAtDuty = op?.eff ?? (isEmpty(pump.pump_efficiency) ? null : Number(pump.pump_efficiency));
  const flowUnit = unitText(pump.design_flow_unit) || "m³/h";
  const headUnit = unitText(pump.design_head_unit) || "m";

  const specs = [
    { label: "Speed", value: num(pump.pump_speed), unit: unitText(pump.pump_speed_unit) || "rpm" },
    { label: "Design flow", value: num(pump.design_flow), unit: flowUnit },
    { label: "Design head", value: num(pump.design_head), unit: headUnit },
    { label: "Impeller Ø", value: num(pump.design_impeller_dia), unit: "mm" },
    { label: pump.motor_ie ? `Motor · ${pump.motor_ie}` : "Motor", value: num(pump.motor_rated), unit: unitText(pump.motor_rated_unit) || "kW" },
    { label: "Efficiency", value: effAtDuty == null ? "" : String(Math.round(effAtDuty * 10) / 10), unit: "%" },
  ];

  const perf = [
    { label: "Speed", value: withUnit("pump_speed", "pump_speed_unit")(pump) },
    {
      label: "Operation point",
      value: op
        ? `${num(Math.round(op.point_flow * 10) / 10)} ${flowUnit} @ ${Math.round(op.point_head * 100) / 100} ${headUnit} · ${op.eff} %`
        : isEmpty(pump.design_flow)
          ? null
          : `${num(pump.design_flow)} ${flowUnit} @ ${num(pump.design_head)} ${headUnit}`,
    },
    {
      label: "BEP",
      value: bep
        ? `${num(Math.round(bep.point_flow * 10) / 10)} ${flowUnit} @ ${Math.round(bep.point_head * 100) / 100} ${headUnit} · ${bep.eff} %`
        : isEmpty(pump.bep_flow)
          ? null
          : `${num(pump.bep_flow)} ${unitText(pump.bep_flow_unit)} @ ${num(pump.bep_head)} ${unitText(pump.bep_head_unit)}`,
    },
    { label: "Recommended range", value: rr ? `${Math.round(rr.flow_min)} – ${Math.round(rr.flow_max)} ${flowUnit}` : null },
    { label: "Shut-off head", value: withUnit("shut_off_head", "shut_off_head_unit")(pump) },
    { label: "Min head", value: withUnit("min_head", "min_head_unit")(pump) },
    { label: "Max flow", value: withUnit("max_flow", "max_flow_unit")(pump) },
    { label: "NPSHr", value: withUnit("npshr", "npshr_unit")(pump) },
    { label: "Pump efficiency", value: withUnit("pump_efficiency", "pump_efficiency_unit")(pump) },
    { label: "Hydraulic power", value: withUnit("hyd_power", "hyd_power_unit")(pump) },
    { label: "Power required", value: withUnit("power_required_cal", "power_required_cal_unit")(pump) },
    { label: "Power at min flow", value: withUnit("power_min_flow", "power_min_flow_unit")(pump) },
    { label: "Power at max flow", value: withUnit("power_max_flow", "power_max_flow_unit")(pump) },
    { label: "Power at BEP", value: withUnit("power_bep_flow", "power_bep_flow_unit")(pump) },
    { label: "Suction velocity", value: withUnit("suction_velo", "suction_velo_unit")(pump) },
    { label: "Discharge velocity", value: withUnit("discharge_velo", "discharge_velo_unit")(pump) },
    { label: "Max temperature", value: withUnit("max_temp", undefined, "°C")(pump) },
  ].filter((p) => !isEmpty(p.value));

  const title = pump.pump_code_name || pump.pump_model || "Pump";

  return (
    <div className="flex-1 space-y-4 px-0 pb-10 pt-2 text-foreground md:px-2 xl:px-6">
      {/* Header */}
      <div className="space-y-2">
        <Link
          to="/pump/total_pump"
          className="inline-flex items-center gap-1.5 text-[13px] text-muted-foreground/80 hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Total Pumps
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-2xl font-bold tracking-tight xl:text-3xl">{title}</h2>
              <PumpStatusBadge status={pump.pump_status} />
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
              {pump.tag_no && (
                <span>
                  Tag <b className="font-semibold text-foreground">{pump.tag_no}</b>
                </span>
              )}
              {pump.company_name_en && (
                <span className="inline-flex items-center gap-1.5">
                  <Building2 className="h-3.5 w-3.5" />
                  {pump.company_name_en}
                </span>
              )}
              {pump.location && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5" />
                  {pump.location}
                </span>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" className="h-11 gap-2 bg-card xl:h-9">
              <Link to="/pump/pump_detail_edit" search={{ id: id ?? "" }}>
                <Pencil className="h-4 w-4" /> Edit
              </Link>
            </Button>
            <Button asChild variant="outline" className="h-11 gap-2 bg-card xl:h-9">
              <Link to="/analytic/report" search={{ id: id ?? "" }}>
                <FileText className="h-4 w-4" /> Reports
              </Link>
            </Button>
            <Button asChild className="h-11 gap-2 xl:h-9">
              <Link to="/analytic/report" search={{ id: id ?? "", start: true }}>
                <Wrench className="h-4 w-4" /> Start maintenance
              </Link>
            </Button>
          </div>
        </div>
      </div>

      {/* Summary */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-[minmax(0,320px)_minmax(0,1fr)_minmax(0,1.5fr)]">
        <div className="flex h-56 items-center justify-center overflow-hidden rounded-xl border border-border/70 bg-white xl:h-auto xl:min-h-56">
          <img
            src={pump.pump_image || pumpImage}
            alt={`Photo of ${title}`}
            className="max-h-full max-w-full object-contain"
          />
        </div>
        <div className="flex flex-col rounded-xl border border-border/70 bg-card p-5 text-foreground shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[13px] font-semibold text-muted-foreground">Current status</div>
              <div className="mt-2.5 [&>span]:h-8 [&>span]:px-3.5 [&>span]:text-sm">
                <PumpStatusBadge status={pump.pump_status} />
              </div>
            </div>
            <Gauge className="h-5 w-5 text-muted-foreground" />
          </div>
          <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[13px]">
            <dt className="text-muted-foreground">Last check</dt>
            <dd>
              {reportsQuery.isLoading
                ? "…"
                : lastCheck
                  ? `${dateText(lastCheck)} (${timeAgo(lastCheck)})`
                  : "No maintenance check yet"}
            </dd>
            <dt className="text-muted-foreground">Reports</dt>
            <dd>{reportsQuery.isLoading ? "…" : reports.length}</dd>
          </dl>
          {!reportsQuery.isLoading && reports.length === 0 && (
            <Link
              to="/analytic/report"
              search={{ id: id ?? "", start: true }}
              className="mt-auto inline-flex items-center gap-1.5 pt-4 text-[13px] font-semibold text-primary hover:underline"
            >
              <Wrench className="h-3.5 w-3.5" /> Start the first check
            </Link>
          )}
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:col-span-2 xl:col-span-1">
          {specs.map((s) => (
            <div key={s.label} className="rounded-xl border border-border/70 bg-card px-4 py-3.5 text-foreground">
              <div className="text-xs font-semibold text-muted-foreground">{s.label}</div>
              <div className="mt-1.5 flex items-baseline gap-1.5">
                <span className="text-[22px] font-bold tabular-nums">{s.value || "—"}</span>
                {s.value && <span className="text-[13px] text-muted-foreground">{s.unit}</span>}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Sections */}
      <ReportSectionNav sections={SECTIONS.map((s) => ({ id: s.id, label: s.nav }))} />

      <div className="space-y-4">
        <FieldsSection section={SECTIONS[0]} pump={pump} number={1} />

        <SectionCard id="pd-performance" number={2} title="Performance">
          <div className="mt-2 grid items-start gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
            <div className="min-w-0">
              {calError ? (
                <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">{calError}</p>
              ) : (
                <HeadFlowGraph
                  format={cal?.curve_format}
                  chartData={
                    cal && [
                      ...cal.desire_imp_curve_data,
                      ...cal.efficiency_curve_data,
                      cal.min_flow_point,
                      cal.max_flow_point,
                      cal.operation_point,
                      cal.bep_point,
                    ]
                  }
                  scatter={false}
                  isLoading={isPending}
                  isError={isError}
                  recommendedRange={rr}
                />
              )}
            </div>
            <DetailList items={perf.slice(0, 4)} className="xl:!grid-cols-1" />
          </div>
          {perf.length > 4 && <DetailList items={perf.slice(4)} className="mt-2" />}
        </SectionCard>

        {SECTIONS.slice(2, 4).map((s, i) => (
          <FieldsSection key={s.id} section={s} pump={pump} number={i + 3} />
        ))}
        <div className="grid gap-4 lg:grid-cols-2">
          {SECTIONS.slice(4).map((s, i) => (
            <FieldsSection key={s.id} section={s} pump={pump} number={i + 5} />
          ))}
        </div>
      </div>
    </div>
  );
}

export const Route = createFileRoute("/_auth/pump/pump_detail")({
  component: PumpDetailPage,
  validateSearch: (search: { id: string }) => {
    return { id: search.id || null };
  },
});
