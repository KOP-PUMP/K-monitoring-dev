import * as React from "react";
import { createFileRoute, Link, useNavigate, useSearch } from "@tanstack/react-router";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft } from "lucide-react";

import { Form } from "@/components/ui/form";
import { FormLoader } from "@/components/common/FormLoader";
import { NumberField, TextField } from "@/components/form/fields";
import { FormSection } from "@/components/form/FormSection";
import { ErrorSummary, LeaveGuard, SaveBar } from "@/components/form/FormActions";
import { AddingMediaLOVSchema } from "@/validators/pump";
import {
  useGetMediaLOVData,
  useUpdateMediaLOV,
  useCreateMediaLOV,
  useGetAllUnitLOVData,
} from "@/hook/pump/pump";
import { MediaLOVResponse } from "@/types/pump/pumps";

type MediaForm = z.infer<typeof AddingMediaLOVSchema>;

const EMPTY: MediaForm = {
  media_name: "",
  media_density: "",
  media_density_unit: "",
  media_viscosity: "",
  media_viscosity_unit: "",
  media_concentration_percentage: "",
  operating_temperature: "",
  vapor_pressure: "",
  vapor_pressure_unit: "",
};

/** Field labels, in page order — used by the error summary. */
const LABELS: Record<string, string> = {
  media_name: "Media name",
  media_concentration_percentage: "Concentration",
  media_density: "Density",
  media_density_unit: "Density unit",
  media_viscosity: "Viscosity",
  media_viscosity_unit: "Viscosity unit",
  vapor_pressure: "Vapor pressure",
  vapor_pressure_unit: "Vapor pressure unit",
  operating_temperature: "Operating temperature",
};

function MediaLOVEdit() {
  const navigate = useNavigate();
  const { id } = useSearch({ from: "/_auth/pump/media_lov_edit" });
  const userData = React.useMemo(() => {
    const raw = window.localStorage.getItem("user");
    return raw ? JSON.parse(raw) : null;
  }, []);

  const form = useForm<MediaForm>({
    resolver: zodResolver(AddingMediaLOVSchema),
    defaultValues: EMPTY,
  });

  const unitQuery = useGetAllUnitLOVData();
  const recordQuery = useGetMediaLOVData(id);
  const record = (id ? recordQuery.data : undefined) as MediaLOVResponse | undefined;

  // Load the saved record as the form's starting point (so "unsaved changes" is measured from it).
  React.useEffect(() => {
    if (!id || !record) return;
    form.reset({
      media_name: record.media_name ?? "",
      media_density: record.media_density ?? "",
      media_density_unit: record.media_density_unit ?? "",
      media_viscosity: record.media_viscosity ?? "",
      media_viscosity_unit: record.media_viscosity_unit ?? "",
      media_concentration_percentage: record.media_concentration_percentage ?? "",
      operating_temperature: record.operating_temperature ?? "",
      vapor_pressure: record.vapor_pressure ?? "",
      vapor_pressure_unit: record.vapor_pressure_unit ?? "",
    });
  }, [id, record, form]);

  const unitsFor = React.useCallback(
    (group: string) =>
      (unitQuery.data ?? [])
        .filter((u: { product_name?: string | null }) => u.product_name === group)
        .map((u: { data_value?: string | null }) => u.data_value ?? "")
        .filter(Boolean)
        .map((v: string) => ({ value: v, label: v })),
    [unitQuery.data],
  );

  const createMutation = useCreateMediaLOV();
  const updateMutation = useUpdateMediaLOV();
  const saving = createMutation.isPending || updateMutation.isPending;

  // After creating, leave for the list once the guard has seen the clean form.
  const [leaving, setLeaving] = React.useState(false);
  React.useEffect(() => {
    if (leaving) navigate({ to: "/pump/media_lov_list" });
  }, [leaving, navigate]);

  const onSubmit = async (values: MediaForm) => {
    const now = new Date().toISOString();
    const payload = {
      ...values,
      updated_at: now,
      updated_by: userData?.user?.user_email,
    };
    try {
      if (id) {
        await updateMutation.mutateAsync({ id, data: payload });
        form.reset(values); // saved: this is the new clean state
      } else {
        await createMutation.mutateAsync({
          ...payload,
          created_at: now,
          created_by: userData?.user?.user_email,
        });
        form.reset(values);
        setLeaving(true);
      }
    } catch {
      // The hook already shows an error toast; keep the user's input.
    }
  };

  const c = form.control;

  return (
    <div className="flex-1 space-y-4 px-0 pb-24 pt-2 md:px-2 xl:px-6">
      <div className="space-y-2">
        <Link
          to="/pump/media_lov_list"
          className="inline-flex items-center gap-1.5 text-[13px] text-muted-foreground/80 hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Media Data
        </Link>
        <div>
          <h2 className="text-2xl font-bold tracking-tight xl:text-3xl">
            {id ? "Edit media" : "Add media"}
          </h2>
          {id && record?.media_name && (
            <p className="mt-1 text-sm text-muted-foreground/80">Media Data · {record.media_name}</p>
          )}
        </div>
      </div>

      <FormLoader
        items={[
          { label: "Media data", query: recordQuery },
          { label: "Unit list", query: unitQuery },
        ]}
        sections={2}
        rows={3}
      >
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
            <div className="overflow-hidden rounded-xl border border-border/70 bg-card text-foreground shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-4 text-[13px] text-muted-foreground/80 md:px-6">
                <span>
                  Fields marked <span className="text-destructive">*</span> are required
                </span>
                {record?.updated_at && (
                  <span className="text-xs">
                    Last updated {record.updated_by ? `by ${record.updated_by} ` : ""}·{" "}
                    {new Date(record.updated_at).toLocaleString()}
                  </span>
                )}
              </div>
              <ErrorSummary form={form} labels={LABELS} className="mx-5 mt-4 md:mx-6" />

              <FormSection
                first
                number={1}
                title="General"
                control={c}
                fields={["media_name", "media_concentration_percentage"]}
                required={["media_name"]}
              >
                <TextField
                  control={c}
                  name="media_name"
                  label="Media name"
                  required
                  placeholder="e.g. Water (30C) or Oil (60C)"
                  help="Shown in the pump wizard’s Media dropdown"
                  className="xl:col-span-2"
                />
                <NumberField
                  control={c}
                  name="media_concentration_percentage"
                  label="Concentration"
                  optional
                  unit="%"
                  placeholder="0 – 100"
                />
              </FormSection>

              <FormSection
                number={2}
                title="Physical properties"
                description="Values at the operating temperature."
                control={c}
                fields={[
                  "media_density",
                  "media_density_unit",
                  "media_viscosity",
                  "media_viscosity_unit",
                  "vapor_pressure",
                  "vapor_pressure_unit",
                  "operating_temperature",
                ]}
                required={[
                  "media_density",
                  "media_density_unit",
                  "media_viscosity",
                  "media_viscosity_unit",
                  "vapor_pressure",
                  "vapor_pressure_unit",
                  "operating_temperature",
                ]}
              >
                <NumberField
                  control={c}
                  name="media_density"
                  label="Density"
                  required
                  placeholder="e.g. 998"
                  unitName="media_density_unit"
                  unitOptions={unitsFor("unit_density")}
                />
                <NumberField
                  control={c}
                  name="media_viscosity"
                  label="Viscosity"
                  required
                  placeholder="e.g. 0.8"
                  unitName="media_viscosity_unit"
                  unitOptions={unitsFor("unit_viscosity")}
                />
                <NumberField
                  control={c}
                  name="vapor_pressure"
                  label="Vapor pressure"
                  required
                  placeholder="e.g. 0.03"
                  unitName="vapor_pressure_unit"
                  unitOptions={unitsFor("unit_pressure")}
                />
                <NumberField
                  control={c}
                  name="operating_temperature"
                  label="Operating temperature"
                  required
                  unit="°C"
                  placeholder="e.g. 30"
                />
              </FormSection>
            </div>

            <SaveBar
              form={form}
              saving={saving}
              saveLabel={id ? "Save media" : "Add media"}
              allowCleanSave={!id}
              onCancel={() => navigate({ to: "/pump/media_lov_list" })}
            />
          </form>
        </Form>
      </FormLoader>

      <LeaveGuard when={form.formState.isDirty && !saving && !leaving} />
    </div>
  );
}

export const Route = createFileRoute("/_auth/pump/media_lov_edit")({
  component: MediaLOVEdit,
  validateSearch: (search: { id: string }) => {
    return { id: search.id || null };
  },
});
