import * as React from "react";
import { createFileRoute, useSearch } from "@tanstack/react-router";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { EditPage } from "@/components/form/EditPage";
import { FormSection } from "@/components/form/FormSection";
import { TextField } from "@/components/form/fields";
import { lastUpdated } from "@/components/form/utils";
import { AddingUnitLOVSchema } from "@/validators/pump";
import { useCreateLOV, useGetLOVById, useUpdateLOV } from "@/hook/pump/pump";

type UnitForm = z.infer<typeof AddingUnitLOVSchema>;

const LABELS: Record<string, string> = {
  unit_name: "Unit group",
  unit_value: "Unit",
  additional_1: "Additional 1",
  additional_2: "Additional 2",
  additional_3: "Additional 3",
};
const EMPTY: UnitForm = { unit_name: "", unit_value: "", additional_1: "", additional_2: "", additional_3: "" };

function UnitEdit() {
  const { id } = useSearch({ from: "/_auth/pump/unit_edit" });
  const userEmail = React.useMemo(() => {
    const raw = window.localStorage.getItem("user");
    return raw ? JSON.parse(raw)?.user?.user_email : undefined;
  }, []);

  const form = useForm<UnitForm>({
    resolver: zodResolver(AddingUnitLOVSchema),
    defaultValues: EMPTY,
  });

  const recordQuery = useGetLOVById(id);
  const record = id ? recordQuery.data : undefined;

  React.useEffect(() => {
    if (!id || !record) return;
    form.reset({
      unit_name: record.product_name ?? "",
      unit_value: record.data_value ?? "",
      additional_1: record.data_value2 ?? "",
      additional_2: record.data_value3 ?? "",
      additional_3: record.data_value4 ?? "",
    });
  }, [id, record, form]);

  const createMutation = useCreateLOV();
  const updateMutation = useUpdateLOV();
  const c = form.control;

  const onSave = (values: UnitForm) => {
    const now = new Date().toISOString();
    const data = {
      type_name: "pump_unit",
      product_name: values.unit_name,
      data_value: values.unit_value,
      data_value2: values.additional_1 ?? "",
      data_value3: values.additional_2 ?? "",
      data_value4: values.additional_3 ?? "",
      updated_at: now,
      updated_by: userEmail,
    };
    return id
      ? updateMutation.mutateAsync({ id, data })
      : createMutation.mutateAsync({ ...data, created_at: now, created_by: userEmail });
  };

  return (
    <EditPage
      form={form}
      isNew={!id}
      title={id ? "Edit unit" : "Add unit"}
      subtitle={record ? `Units · ${record.product_name ?? ""} · ${record.data_value ?? ""}` : undefined}
      listPath="/pump/unit_list"
      listLabel="Units"
      loaders={[{ label: "Unit data", query: recordQuery }]}
      labels={LABELS}
      saving={createMutation.isPending || updateMutation.isPending}
      saveLabel={id ? "Save unit" : "Add unit"}
      meta={lastUpdated(record?.updated_by, record?.updated_at)}
      onSave={onSave}
    >
      <FormSection
        first
        number={1}
        title="Unit"
        control={c}
        fields={["unit_name", "unit_value"]}
        required={["unit_name", "unit_value"]}
      >
        <TextField
          control={c}
          name="unit_name"
          label="Unit group"
          required
          placeholder="e.g. unit_flow or unit_viscosity"
          help="Groups the units shown together in one dropdown"
        />
        <TextField control={c} name="unit_value" label="Unit" required placeholder="e.g. m3/h or Pa" />
      </FormSection>
      <FormSection
        number={2}
        title="Additional values"
        control={c}
        fields={["additional_1", "additional_2", "additional_3"]}
      >
        <TextField control={c} name="additional_1" label="Additional 1" optional />
        <TextField control={c} name="additional_2" label="Additional 2" optional />
        <TextField control={c} name="additional_3" label="Additional 3" optional />
      </FormSection>
    </EditPage>
  );
}

export const Route = createFileRoute("/_auth/pump/unit_edit")({
  component: UnitEdit,
  validateSearch: (search: { id: string }) => {
    return { id: search.id || null };
  },
});
