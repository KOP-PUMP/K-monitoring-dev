import * as React from "react";
import { createFileRoute, useSearch } from "@tanstack/react-router";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { EditPage } from "@/components/form/EditPage";
import { FormSection } from "@/components/form/FormSection";
import { TextField } from "@/components/form/fields";
import { lastUpdated } from "@/components/form/utils";
import { PumpMatLOVSchema } from "@/validators/pump";
import {
  useGetMaterialDetailLOV,
  useUpdateMaterialLOV,
  useCreateMaterialLOV,
} from "@/hook/pump/pump";
import { PumpMatLOVResponse } from "@/types/pump/pumps";

type MaterialForm = z.infer<typeof PumpMatLOVSchema>;

const FIELDS = [
  ["mat_code_name", "Material code name"],
  ["pump_type_mat", "Pump material type"],
  ["pump_mat_code", "Pump material code"],
  ["casing_mat", "Casing"],
  ["casing_cover_mat", "Casing cover"],
  ["impeller_mat", "Impeller"],
  ["liner_mat", "Liner"],
  ["pump_base_mat", "Base"],
  ["pump_head_mat", "Pump head"],
  ["pump_head_cover_mat", "Pump head cover"],
  ["stage_casing_diffuser_mat", "Stage casing / diffuser"],
] as const;

const LABELS = Object.fromEntries(FIELDS) as Record<string, string>;
const EMPTY = Object.fromEntries(FIELDS.map(([k]) => [k, ""])) as MaterialForm;
const PARTS = FIELDS.slice(3);

function MaterialLOVEdit() {
  const { id } = useSearch({ from: "/_auth/pump/material_lov_edit" });
  const userEmail = React.useMemo(() => {
    const raw = window.localStorage.getItem("user");
    return raw ? JSON.parse(raw)?.user?.user_email : undefined;
  }, []);

  const form = useForm<MaterialForm>({
    resolver: zodResolver(PumpMatLOVSchema),
    defaultValues: EMPTY,
  });

  const recordQuery = useGetMaterialDetailLOV(id);
  const record = (id ? recordQuery.data : undefined) as
    | (PumpMatLOVResponse & { updated_at?: string; updated_by?: string })
    | undefined;

  React.useEffect(() => {
    if (!id || !record) return;
    form.reset(
      Object.fromEntries(
        FIELDS.map(([k]) => [k, (record as Record<string, unknown>)[k] ?? ""]),
      ) as MaterialForm,
    );
  }, [id, record, form]);

  const createMutation = useCreateMaterialLOV();
  const updateMutation = useUpdateMaterialLOV();
  const c = form.control;

  const onSave = (values: MaterialForm) => {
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
      title={id ? "Edit material" : "Add material"}
      subtitle={record?.mat_code_name ? `Material Data · ${record.mat_code_name}` : undefined}
      listPath="/pump/material_lov_list"
      listLabel="Material Data"
      loaders={[{ label: "Material data", query: recordQuery }]}
      labels={LABELS}
      saving={createMutation.isPending || updateMutation.isPending}
      saveLabel={id ? "Save material" : "Add material"}
      meta={lastUpdated(record?.updated_by, record?.updated_at)}
      onSave={onSave}
    >
      <FormSection
        first
        number={1}
        title="Material set"
        control={c}
        fields={["mat_code_name", "pump_type_mat", "pump_mat_code"]}
        required={["mat_code_name"]}
      >
        <TextField control={c} name="mat_code_name" label="Material code name" required placeholder="e.g. CI-SS316" />
        <TextField control={c} name="pump_type_mat" label="Pump material type" placeholder="e.g. Cast iron / SS316" />
        <TextField control={c} name="pump_mat_code" label="Pump material code" placeholder="e.g. C1" />
      </FormSection>

      <FormSection
        number={2}
        title="Part materials"
        description="Material of each wetted part. Leave blank if the pump doesn’t have the part."
        control={c}
        fields={PARTS.map(([k]) => k)}
      >
        {PARTS.map(([name, label]) => (
          <TextField key={name} control={c} name={name} label={label} optional />
        ))}
      </FormSection>
    </EditPage>
  );
}

export const Route = createFileRoute("/_auth/pump/material_lov_edit")({
  component: MaterialLOVEdit,
  validateSearch: (search: { id: string }) => {
    return { id: search.id || null };
  },
});
