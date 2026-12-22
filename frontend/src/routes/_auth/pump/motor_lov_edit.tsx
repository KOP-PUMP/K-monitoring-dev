import * as React from "react";
import { createFileRoute, useSearch } from "@tanstack/react-router";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { EditPage } from "@/components/form/EditPage";
import { FormSection } from "@/components/form/FormSection";
import { NumberField, TextField } from "@/components/form/fields";
import { FieldOption, lastUpdated } from "@/components/form/utils";
import { MotorDetailLOVSchema } from "@/validators/pump";
import {
  useGetMotorDetailLOV,
  useUpdateMotorLOV,
  useCreateMotorLOV,
  useGetAllUnitLOVData,
} from "@/hook/pump/pump";
import { MotorDetailLOVResponse } from "@/types/pump/pumps";

type MotorForm = z.infer<typeof MotorDetailLOVSchema>;

/** Field labels in page order (used by the error summary). */
const LABELS: Record<string, string> = {
  motor_code_name: "Code name",
  motor_model: "Model",
  motor_serial_no: "Serial number",
  motor_brand: "Brand",
  motor_drive: "Drive",
  motor_standard: "Standard",
  motor_ie: "IE class",
  motor_rated: "Rated power",
  motor_rated_unit: "Rated power unit",
  motor_speed: "Speed",
  motor_speed_unit: "Speed unit",
  motor_rated_current: "Rated current",
  motor_rated_current_unit: "Rated current unit",
  motor_efficiency: "Efficiency",
  motor_efficiency_unit: "Efficiency unit",
  motor_factor: "Power factor",
  motor_phase: "Phase",
  motor_connection: "Connection",
  coup_type: "Coupling type",
};
const KEYS = Object.keys(LABELS);
const EMPTY = Object.fromEntries(KEYS.map((k) => [k, ""])) as MotorForm;

const GENERAL = ["motor_code_name", "motor_model", "motor_serial_no", "motor_brand", "motor_drive", "motor_standard", "motor_ie"];
const RATINGS = [
  "motor_rated",
  "motor_rated_unit",
  "motor_speed",
  "motor_speed_unit",
  "motor_rated_current",
  "motor_rated_current_unit",
  "motor_efficiency",
  "motor_efficiency_unit",
  "motor_factor",
  "motor_phase",
  "motor_connection",
];

function MotorLOVEdit() {
  const { id } = useSearch({ from: "/_auth/pump/motor_lov_edit" });
  const userEmail = React.useMemo(() => {
    const raw = window.localStorage.getItem("user");
    return raw ? JSON.parse(raw)?.user?.user_email : undefined;
  }, []);

  const form = useForm<MotorForm>({
    resolver: zodResolver(MotorDetailLOVSchema),
    defaultValues: EMPTY,
  });

  const unitQuery = useGetAllUnitLOVData();
  const recordQuery = useGetMotorDetailLOV(id);
  const record = (id ? recordQuery.data : undefined) as MotorDetailLOVResponse | undefined;

  React.useEffect(() => {
    if (!id || !record) return;
    form.reset(
      Object.fromEntries(
        KEYS.map((k) => [k, (record as Record<string, unknown>)[k] ?? ""]),
      ) as MotorForm,
    );
  }, [id, record, form]);

  const unitsFor = React.useCallback(
    (group: string, fallback: string[] = []): FieldOption[] => {
      const list = (unitQuery.data ?? [])
        .filter((u: { product_name?: string | null }) => u.product_name === group)
        .map((u: { data_value?: string | null }) => u.data_value ?? "")
        .filter(Boolean);
      return (list.length ? list : fallback).map((v: string) => ({ value: v, label: v }));
    },
    [unitQuery.data],
  );

  const createMutation = useCreateMotorLOV();
  const updateMutation = useUpdateMotorLOV();
  const c = form.control;

  const onSave = (values: MotorForm) => {
    const now = new Date().toISOString();
    const data = { ...values, updated_at: now, updated_by: userEmail };
    return id
      ? updateMutation.mutateAsync({ id, data })
      : createMutation.mutateAsync({ ...data, created_at: now, created_by: userEmail });
  };

  return (
    <EditPage
      form={form}
      isNew={!id}
      title={id ? "Edit motor" : "Add motor"}
      subtitle={record?.motor_code_name ? `Motor Data · ${record.motor_code_name}` : undefined}
      listPath="/pump/motor_lov_list"
      listLabel="Motor Data"
      loaders={[
        { label: "Motor data", query: recordQuery },
        { label: "Unit list", query: unitQuery },
      ]}
      labels={LABELS}
      saving={createMutation.isPending || updateMutation.isPending}
      saveLabel={id ? "Save motor" : "Add motor"}
      meta={lastUpdated(record?.updated_by, record?.updated_at)}
      onSave={onSave}
    >
      <FormSection first number={1} title="General" control={c} fields={GENERAL} required={["motor_code_name"]}>
        <TextField control={c} name="motor_code_name" label="Code name" required placeholder="e.g. MTR-37KW-4P" />
        <TextField control={c} name="motor_model" label="Model" optional />
        <TextField control={c} name="motor_serial_no" label="Serial number" optional />
        <TextField control={c} name="motor_brand" label="Brand" optional />
        <TextField control={c} name="motor_drive" label="Drive" optional placeholder="e.g. Direct or VFD" />
        <TextField control={c} name="motor_standard" label="Standard" optional placeholder="e.g. IEC" />
        <TextField control={c} name="motor_ie" label="IE class" optional placeholder="e.g. IE3" />
      </FormSection>

      <FormSection
        number={2}
        title="Nameplate ratings"
        description="Values from the motor nameplate."
        control={c}
        fields={RATINGS}
      >
        <NumberField
          control={c}
          name="motor_rated"
          label="Rated power"
          optional
          placeholder="e.g. 37"
          unitName="motor_rated_unit"
          unitOptions={unitsFor("unit_power")}
        />
        <NumberField
          control={c}
          name="motor_speed"
          label="Speed"
          optional
          placeholder="e.g. 1450"
          unitName="motor_speed_unit"
          unitOptions={unitsFor("unit_speed")}
        />
        <NumberField
          control={c}
          name="motor_rated_current"
          label="Rated current"
          optional
          placeholder="e.g. 68"
          unitName="motor_rated_current_unit"
          unitOptions={unitsFor("unit_current", ["A"])}
        />
        <NumberField
          control={c}
          name="motor_efficiency"
          label="Efficiency"
          optional
          placeholder="e.g. 93.6"
          unitName="motor_efficiency_unit"
          unitOptions={unitsFor("unit_efficiency")}
        />
        <NumberField control={c} name="motor_factor" label="Power factor" optional placeholder="e.g. 0.86" />
        <TextField control={c} name="motor_phase" label="Phase" optional placeholder="e.g. 3" />
        <TextField control={c} name="motor_connection" label="Connection" optional placeholder="e.g. Star / Delta" />
      </FormSection>

      <FormSection number={3} title="Coupling" control={c} fields={["coup_type"]}>
        <TextField control={c} name="coup_type" label="Coupling type" optional placeholder="e.g. Flexible jaw" />
      </FormSection>
    </EditPage>
  );
}

export const Route = createFileRoute("/_auth/pump/motor_lov_edit")({
  component: MotorLOVEdit,
  validateSearch: (search: { id: string }) => {
    return { id: search.id || null };
  },
});
