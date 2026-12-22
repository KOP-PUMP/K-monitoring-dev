import * as React from "react";
import { createFileRoute, useSearch } from "@tanstack/react-router";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { EditPage } from "@/components/form/EditPage";
import { FormSection } from "@/components/form/FormSection";
import { TextField } from "@/components/form/fields";
import { lastUpdated } from "@/components/form/utils";
import { AddingPumpLOVSchema } from "@/validators/pump";
import { useCreateLOV, useGetLOVById, useUpdateLOV } from "@/hook/pump/pump";

type LOVForm = z.infer<typeof AddingPumpLOVSchema>;

const LABELS: Record<string, string> = {
  data_type: "Type",
  data_name: "Group name",
  data_value: "Value",
  additional_1: "Additional 1",
  additional_2: "Additional 2",
  additional_3: "Additional 3",
};
const EMPTY: LOVForm = {
  data_type: "",
  data_name: "",
  data_value: "",
  additional_1: "",
  additional_2: "",
  additional_3: "",
};

export function LOVEdit() {
  const { id } = useSearch({ from: "/_auth/pump/lov_edit" });
  const userEmail = React.useMemo(() => {
    const raw = window.localStorage.getItem("user");
    return raw ? JSON.parse(raw)?.user?.user_email : undefined;
  }, []);

  const form = useForm<LOVForm>({
    resolver: zodResolver(AddingPumpLOVSchema),
    defaultValues: EMPTY,
  });

  const recordQuery = useGetLOVById(id);
  const record = id ? recordQuery.data : undefined;

  React.useEffect(() => {
    if (!id || !record) return;
    form.reset({
      data_type: record.type_name ?? "",
      data_name: record.product_name ?? "",
      data_value: record.data_value ?? "",
      additional_1: record.data_value2 ?? "",
      additional_2: record.data_value3 ?? "",
      additional_3: record.data_value4 ?? "",
    });
  }, [id, record, form]);

  const createMutation = useCreateLOV();
  const updateMutation = useUpdateLOV();
  const c = form.control;

  const onSave = (values: LOVForm) => {
    const now = new Date().toISOString();
    const data = {
      type_name: values.data_type,
      product_name: values.data_name,
      data_value: values.data_value,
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
      title={id ? "Edit list value" : "Add list value"}
      subtitle={record ? `List of Values · ${record.product_name ?? ""} · ${record.data_value ?? ""}` : undefined}
      listPath="/pump/lov_list"
      listLabel="List of Values"
      loaders={[{ label: "List value", query: recordQuery }]}
      labels={LABELS}
      saving={createMutation.isPending || updateMutation.isPending}
      saveLabel={id ? "Save value" : "Add value"}
      meta={lastUpdated(record?.updated_by, record?.updated_at)}
      onSave={onSave}
    >
      <FormSection
        first
        number={1}
        title="List value"
        description="One option in a dropdown: the group decides which dropdown it appears in."
        control={c}
        fields={["data_type", "data_name", "data_value"]}
        required={["data_type", "data_name", "data_value"]}
      >
        <TextField control={c} name="data_type" label="Type" required placeholder="e.g. pump_data or report_data" />
        <TextField control={c} name="data_name" label="Group name" required placeholder="e.g. pump_status or impeller_type" />
        <TextField control={c} name="data_value" label="Value" required placeholder="e.g. Good condition or Semi-open" />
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

export const Route = createFileRoute("/_auth/pump/lov_edit")({
  component: LOVEdit,
  validateSearch: (search: { id: string }) => {
    return { id: search.id || null };
  },
});
