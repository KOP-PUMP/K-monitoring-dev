import * as React from "react";
import { createFileRoute, useSearch } from "@tanstack/react-router";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { FormField, FormItem, FormLabel, FormControl, useFormField } from "@/components/ui/form";
import { EditPage } from "@/components/form/EditPage";
import { FormSection } from "@/components/form/FormSection";
import { NumberField, TextField } from "@/components/form/fields";
import { controlBox, lastUpdated } from "@/components/form/utils";
import { PumpDetailLOVSchema } from "@/validators/pump";
import {
  useGetPumpDetailLOV,
  useUpdatePumpDetailLOV,
  useCreatePumpDetailLOV,
} from "@/hook/pump/pump";
import { useGetPECAllFactoryCurve } from "@/hook/factory_curve/factory_curve";
import { PECFactoryCurveDataResponse } from "@/types/factory_curve/factory_curve_data";
import { PumpDetailLOVResponse } from "@/types/pump/pumps";
import { cn } from "@/lib/utils";

type PumpDetailForm = z.infer<typeof PumpDetailLOVSchema>;

// PEC model names look like "KISOS  80X50-200  2900RPM" (irregular spacing, trailing speed).
// Drop only the trailing "<speed>RPM" and tidy the spacing; never split on single spaces,
// because models such as "KDIN 150-20 REV-1" have more than two parts.
const stripPECSpeed = (name: string) =>
  name
    .replace(/\s*\d+\s*RPM\s*$/i, "")
    .replace(/\s+/g, " ")
    .trim();

/** Field labels in page order (used by the error summary). */
const LABELS: Record<string, string> = {
  pump_code_name: "Code name",
  pump_brand: "Brand",
  pump_model: "Model",
  pump_model_size: "Model size",
  pump_design: "Design",
  pump_type_name: "Pump type",
  pump_standard: "Standard",
  pump_standard_no: "Standard number",
  pump_impeller_type: "Impeller type",
  pump_stage: "Stages",
  pump_seal_chamber: "Seal chamber",
  pump_oil_seal: "Oil seal",
  pump_flange_con_std: "Flange standard",
  pump_max_temp: "Max temperature",
  pump_suction_size_id: "Suction ID",
  pump_suction_size: "Suction size",
  pump_suction_rating: "Suction rating",
  pump_discharge_size_id: "Discharge ID",
  pump_discharge_size: "Discharge size",
  pump_discharge_rating: "Discharge rating",
};
const KEYS = Object.keys(LABELS);
const EMPTY = Object.fromEntries(KEYS.map((k) => [k, ""])) as PumpDetailForm;
const MODEL = ["pump_code_name", "pump_brand", "pump_model", "pump_model_size"];
const DESIGN = KEYS.slice(4, 14);
const CONNECTIONS = KEYS.slice(14);

function PumpDetailLOVEdit() {
  const { id } = useSearch({ from: "/_auth/pump/pump_detail_lov_edit" });
  const userEmail = React.useMemo(() => {
    const raw = window.localStorage.getItem("user");
    return raw ? JSON.parse(raw)?.user?.user_email : undefined;
  }, []);

  const form = useForm<PumpDetailForm>({
    resolver: zodResolver(PumpDetailLOVSchema),
    defaultValues: EMPTY,
  });

  const curveQuery = useGetPECAllFactoryCurve();
  const recordQuery = useGetPumpDetailLOV(id);
  const record = id ? recordQuery.data?.[0] : undefined;

  React.useEffect(() => {
    if (!id || !record) return;
    form.reset(
      Object.fromEntries(
        KEYS.map((k) => [k, (record as unknown as Record<string, unknown>)[k] ?? ""]),
      ) as PumpDetailForm,
    );
  }, [id, record, form]);

  /** Picking a factory-curve model fills the model fields. */
  const pickModel = (raw: string) => {
    const model = stripPECSpeed(raw);
    const parts = model.split(" ");
    const opts = { shouldDirty: true, shouldValidate: true };
    form.setValue("pump_code_name", model, opts);
    form.setValue("pump_brand", parts[0] || "", opts);
    // pump_model is the text used to search the factory curve, so keep the whole name.
    form.setValue("pump_model", model, opts);
    form.setValue("pump_model_size", parts.slice(1).join(" "), opts);
  };

  const createMutation = useCreatePumpDetailLOV();
  const updateMutation = useUpdatePumpDetailLOV();
  const c = form.control;

  const onSave = (values: PumpDetailForm) => {
    const now = new Date().toISOString();
    const data = {
      ...(Object.fromEntries(
        KEYS.map((k) => [k, String((values as Record<string, unknown>)[k] ?? "")]),
      ) as unknown as PumpDetailLOVResponse),
      pump_impeller_max_size: (record as { pump_impeller_max_size?: string } | undefined)?.pump_impeller_max_size ?? "",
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
      title={id ? "Edit pump data" : "Add pump data"}
      subtitle={record?.pump_code_name ? `Pump Data · ${record.pump_code_name}` : undefined}
      listPath="/pump/pump_detail_lov_list"
      listLabel="Pump Data"
      loaders={[
        { label: "Pump data", query: recordQuery },
        { label: "Factory curve list", query: curveQuery },
      ]}
      labels={LABELS}
      saving={createMutation.isPending || updateMutation.isPending}
      saveLabel={id ? "Save pump data" : "Add pump data"}
      meta={lastUpdated(record?.updated_by, record?.updated_at)}
      onSave={onSave}
    >
      <FormSection
        first
        number={1}
        title="Pump model"
        description="Pick the model from the factory curves so the curve can be found later."
        control={c}
        fields={MODEL}
        required={["pump_code_name"]}
      >
        <FormField
          control={c}
          name="pump_code_name"
          render={({ field, fieldState }) => (
            <FormItem className="min-w-0 space-y-1.5 md:col-span-2 xl:col-span-1">
              <FormLabel className="flex items-center gap-1 text-[13px] font-medium leading-[18px] text-foreground">
                Code name<span aria-hidden="true" className="text-destructive">*</span>
              </FormLabel>
              <div className="flex gap-2">
                <div className={controlBox({ error: !!fieldState.error, readOnly: true })}>
                  <FormControl>
                    <input
                      {...field}
                      value={(field.value as string) ?? ""}
                      readOnly
                      placeholder="Use Find to pick a model"
                      className="h-full w-full min-w-0 flex-1 border-0 bg-transparent px-3 text-sm text-foreground outline-none placeholder:text-muted-foreground/55"
                    />
                  </FormControl>
                </div>
                <ModelPicker
                  curves={curveQuery.data ?? []}
                  selected={(field.value as string) ?? ""}
                  onPick={pickModel}
                />
              </div>
              <CodeNameMessage />
            </FormItem>
          )}
        />
        <TextField control={c} name="pump_brand" label="Brand" optional placeholder="e.g. KOP" />
        <TextField control={c} name="pump_model" label="Model" optional placeholder="e.g. KDIN 125x100-400" help="Used to find the factory curve" />
        <TextField control={c} name="pump_model_size" label="Model size" optional placeholder="e.g. 125x100-400" />
      </FormSection>

      <FormSection number={2} title="Design" control={c} fields={DESIGN}>
        <TextField control={c} name="pump_design" label="Design" optional placeholder="e.g. Horizontal End Suction" />
        <TextField control={c} name="pump_type_name" label="Pump type" optional placeholder="e.g. Centrifugal" />
        <TextField control={c} name="pump_standard" label="Standard" optional placeholder="e.g. ISO 2858" />
        <TextField control={c} name="pump_standard_no" label="Standard number" optional />
        <TextField control={c} name="pump_impeller_type" label="Impeller type" optional placeholder="e.g. Closed" />
        <TextField control={c} name="pump_stage" label="Stages" optional placeholder="e.g. 1" />
        <TextField control={c} name="pump_seal_chamber" label="Seal chamber" optional />
        <TextField control={c} name="pump_oil_seal" label="Oil seal" optional />
        <TextField control={c} name="pump_flange_con_std" label="Flange standard" optional placeholder="e.g. EN 1092-2" />
        <NumberField control={c} name="pump_max_temp" label="Max temperature" optional unit="°C" placeholder="e.g. 120" />
      </FormSection>

      <FormSection
        number={3}
        title="Connections"
        description="Suction and discharge flanges."
        control={c}
        fields={CONNECTIONS}
      >
        <NumberField control={c} name="pump_suction_size_id" label="Suction ID" optional unit="mm" placeholder="e.g. 100" />
        <TextField control={c} name="pump_suction_size" label="Suction size" optional placeholder={'e.g. DN100 (4")'} />
        <TextField control={c} name="pump_suction_rating" label="Suction rating" optional placeholder="e.g. PN16 or 150#" />
        <NumberField control={c} name="pump_discharge_size_id" label="Discharge ID" optional unit="mm" placeholder="e.g. 80" />
        <TextField control={c} name="pump_discharge_size" label="Discharge size" optional placeholder={'e.g. DN80 (3")'} />
        <TextField control={c} name="pump_discharge_rating" label="Discharge rating" optional placeholder="e.g. PN16 or 150#" />
      </FormSection>
    </EditPage>
  );
}

function CodeNameMessage() {
  const { error, formMessageId } = useFormField();
  if (!error?.message) return null;
  return (
    <p id={formMessageId} className="text-xs text-destructive">
      {String(error.message)}
    </p>
  );
}

/** Side sheet to search the PEC factory-curve models and pick one. */
function ModelPicker({
  curves,
  selected,
  onPick,
}: {
  curves: PECFactoryCurveDataResponse[];
  selected: string;
  onPick: (model: string) => void;
}) {
  const [query, setQuery] = React.useState("");

  // One entry per model (speed variants collapsed), filtered as you type.
  const models = React.useMemo(() => {
    const seen = new Set<string>();
    const list: PECFactoryCurveDataResponse[] = [];
    for (const item of curves) {
      const model = stripPECSpeed(item.model ?? "");
      if (!model || seen.has(model) || model.split(" ").length < 2) continue;
      seen.add(model);
      list.push({ ...item, model });
    }
    const q = query.trim().toLowerCase();
    return q ? list.filter((m) => m.model.toLowerCase().includes(q)) : list;
  }, [curves, query]);

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button type="button" variant="outline" className="h-10 shrink-0 gap-1.5 bg-card xl:h-9">
          <Search className="h-4 w-4" /> Find
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="flex w-full flex-col sm:max-w-md" style={{ zIndex: 1000 }}>
        <SheetHeader>
          <SheetTitle>Find pump model</SheetTitle>
          <SheetDescription>Models from the factory curves. Pick one to fill the model fields.</SheetDescription>
        </SheetHeader>
        <div className="relative py-4">
          <Search className="pointer-events-none absolute left-2.5 top-[26px] h-4 w-4 text-muted-foreground" />
          <Input
            autoFocus
            type="search"
            aria-label="Search pump model"
            placeholder="Search model, e.g. KDIN 125"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-10 pl-8"
          />
        </div>
        <p className="pb-2 text-xs text-muted-foreground">{models.length} models</p>
        <div role="listbox" aria-label="Pump models" className="-mx-1 flex-1 space-y-1.5 overflow-y-auto px-1">
          {models.length === 0 && (
            <p className="py-8 text-center text-sm text-muted-foreground">No models match “{query}”.</p>
          )}
          {models.map((m) => {
            const active = stripPECSpeed(selected) === m.model;
            return (
              <SheetClose asChild key={m.model}>
                <button
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => onPick(m.model)}
                  className={cn(
                    "w-full rounded-lg border px-3 py-2.5 text-left transition-colors",
                    active
                      ? "border-primary bg-primary/10"
                      : "border-border/70 bg-card hover:border-primary/40 hover:bg-muted/40",
                  )}
                >
                  <div className="text-sm font-semibold text-foreground">{m.model}</div>
                  <div className="mt-0.5 text-xs text-muted-foreground">
                    {[m.brand, m.equipment, m.curve_format].filter(Boolean).join(" · ")}
                  </div>
                </button>
              </SheetClose>
            );
          })}
        </div>
        <SheetFooter className="pt-3">
          <SheetClose asChild>
            <Button type="button" variant="outline">
              Close
            </Button>
          </SheetClose>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

export const Route = createFileRoute("/_auth/pump/pump_detail_lov_edit")({
  component: PumpDetailLOVEdit,
  validateSearch: (search: { id: string }) => {
    return { id: search.id || null };
  },
});

