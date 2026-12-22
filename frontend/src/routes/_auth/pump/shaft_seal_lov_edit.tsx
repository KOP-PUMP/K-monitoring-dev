import * as React from "react";
import { createFileRoute, useSearch } from "@tanstack/react-router";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { EditPage } from "@/components/form/EditPage";
import { FormSection } from "@/components/form/FormSection";
import { TextField } from "@/components/form/fields";
import { lastUpdated } from "@/components/form/utils";
import { ShaftSealLOVSchema } from "@/validators/pump";
import {
  useGetShaftSealDetailLOV,
  useUpdateShaftSealLOV,
  useCreateShaftSealLOV,
} from "@/hook/pump/pump";
import { PumpShaftSealLOVResponse } from "@/types/pump/pumps";

type ShaftSealForm = z.infer<typeof ShaftSealLOVSchema>;

const LABELS: Record<string, string> = {
  shaft_seal_code_name: "Code name",
  shaft_seal_design: "Design",
  shaft_seal_brand: "Brand",
  shaft_seal_model: "Model",
  shaft_seal_material: "Material",
  mechanical_seal_api_plan: "API plan",
};
const EMPTY = Object.fromEntries(Object.keys(LABELS).map((k) => [k, ""])) as ShaftSealForm;

function ShaftSealLOVEdit() {
  const { id } = useSearch({ from: "/_auth/pump/shaft_seal_lov_edit" });
  const userEmail = React.useMemo(() => {
    const raw = window.localStorage.getItem("user");
    return raw ? JSON.parse(raw)?.user?.user_email : undefined;
  }, []);

  const form = useForm<ShaftSealForm>({
    resolver: zodResolver(ShaftSealLOVSchema),
    defaultValues: EMPTY,
  });

  const recordQuery = useGetShaftSealDetailLOV(id);
  const record = (id ? recordQuery.data : undefined) as
    | (PumpShaftSealLOVResponse & { updated_at?: string; updated_by?: string })
    | undefined;

  React.useEffect(() => {
    if (!id || !record) return;
    form.reset(
      Object.fromEntries(
        Object.keys(LABELS).map((k) => [k, (record as Record<string, unknown>)[k] ?? ""]),
      ) as ShaftSealForm,
    );
  }, [id, record, form]);

  const createMutation = useCreateShaftSealLOV();
  const updateMutation = useUpdateShaftSealLOV();
  const c = form.control;

  const onSave = (values: ShaftSealForm) => {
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
      title={id ? "Edit shaft / seal" : "Add shaft / seal"}
      subtitle={
        record?.shaft_seal_code_name ? `Shaft/Seal Data · ${record.shaft_seal_code_name}` : undefined
      }
      listPath="/pump/shaft_seal_lov_list"
      listLabel="Shaft/Seal Data"
      loaders={[{ label: "Shaft/seal data", query: recordQuery }]}
      labels={LABELS}
      saving={createMutation.isPending || updateMutation.isPending}
      saveLabel={id ? "Save shaft / seal" : "Add shaft / seal"}
      meta={lastUpdated(record?.updated_by, record?.updated_at)}
      onSave={onSave}
    >
      <FormSection
        first
        number={1}
        title="Shaft / seal"
        control={c}
        fields={Object.keys(LABELS)}
        required={["shaft_seal_code_name"]}
      >
        <TextField control={c} name="shaft_seal_code_name" label="Code name" required placeholder="e.g. MS-SIC-01" />
        <TextField control={c} name="shaft_seal_design" label="Design" optional placeholder="e.g. Single mechanical seal" />
        <TextField control={c} name="shaft_seal_brand" label="Brand" optional />
        <TextField control={c} name="shaft_seal_model" label="Model" optional />
        <TextField control={c} name="shaft_seal_material" label="Material" optional placeholder="e.g. SiC / SiC / Viton" />
        <TextField control={c} name="mechanical_seal_api_plan" label="API plan" optional placeholder="e.g. Plan 11" />
      </FormSection>
    </EditPage>
  );
}

export const Route = createFileRoute("/_auth/pump/shaft_seal_lov_edit")({
  component: ShaftSealLOVEdit,
  validateSearch: (search: { id: string }) => {
    return { id: search.id || null };
  },
});
