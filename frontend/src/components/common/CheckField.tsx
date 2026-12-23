import { Control } from "react-hook-form";
import { ChevronDown } from "lucide-react";
import { FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ComboboxItemProps } from "@/components/common/ComboBox";
import { AutoAwareInput, ReportFieldLabel } from "@/components/common/MeasurementField";
import { controlBox } from "@/components/form/utils";
import { cn } from "@/lib/utils";

/* eslint-disable @typescript-eslint/no-explicit-any */

interface CheckFieldProps {
  control: Control<any>;
  name: string;
  remarkName: string;
  label: string;
  statusItems?: ComboboxItemProps[] | null;
  // Status may be left blank — shows "(optional)" instead of the required star.
  optional?: boolean;
  className?: string;
}

/** Colour of the status text, so Pass / Not Pass stand out while scanning. */
function statusTone(v?: string) {
  const s = (v ?? "").toLowerCase();
  if (!s) return "text-muted-foreground/55";
  if (s.includes("not") || s.includes("fail")) return "text-red-700";
  if (s.includes("pass") || s === "ok" || s.includes("good")) return "text-green-700";
  return "text-foreground";
}

// One visual-check item: label on top, then the status picker and a remark
// box side by side.
export function CheckField({
  control,
  name,
  remarkName,
  label,
  statusItems,
  optional = false,
  className,
}: CheckFieldProps) {
  const options = (statusItems ?? [])
    .map((i) => ({ value: i.value ?? "", label: i.label ?? i.value ?? "" }))
    .filter((o) => o.value);

  return (
    <FormField
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const value = (field.value as string) || "";
        const list = value && !options.some((o) => o.value === value) ? [{ value, label: value }, ...options] : options;
        return (
          <FormItem className={cn("min-w-0 space-y-1.5", className)}>
            <ReportFieldLabel label={label} required={!optional} optional={optional} />
            <div className="flex gap-2">
              {/* Ignore "": Radix Select's hidden native <select> fires onValueChange("")
                when the value is set before its options exist (form filled from
                saved data on load), which wiped the saved value. See MeasurementField. */}
              <Select value={value || undefined} onValueChange={(v) => v && field.onChange(v)}>
                <FormControl>
                  <SelectTrigger
                    ref={field.ref}
                    className={cn(
                      controlBox({ error: !!fieldState.error }),
                      "w-[128px] shrink-0 justify-between gap-1 px-3 py-0 text-sm font-medium focus:ring-0 focus:ring-offset-0 [&>svg:last-child]:hidden",
                      statusTone(value),
                    )}
                  >
                    <SelectValue placeholder="Status" />
                    <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground opacity-60" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {list.length === 0 && <div className="px-2 py-1.5 text-sm text-muted-foreground">No options</div>}
                  {list.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormField
                control={control}
                name={remarkName}
                render={({ field: remarkField }) => (
                  <div className={controlBox({ className: "flex-1" })}>
                    <input
                      {...remarkField}
                      value={remarkField.value ?? ""}
                      aria-label={`${label} remark`}
                      placeholder="Remark"
                      autoComplete="off"
                      className="h-full w-full min-w-0 flex-1 border-0 bg-transparent px-3 text-sm text-foreground outline-none placeholder:text-muted-foreground/55"
                    />
                  </div>
                )}
              />
            </div>
            <FormMessage className="text-xs font-normal" />
          </FormItem>
        );
      }}
    />
  );
}

interface StackedField {
  name: string;
  placeholder: string;
  // System-computed value: AUTO tag, read-only.
  auto?: boolean;
  // Keeps the AUTO tag but leaves the field editable.
  editable?: boolean;
  // May be left blank.
  optional?: boolean;
}

interface StackedTextFieldProps {
  control: Control<any>;
  label: string;
  fields: [StackedField, ...StackedField[]];
  className?: string;
}

const stackedBadge = (f: StackedField) => (f.auto ? "Auto" : f.optional ? "Optional" : undefined);

// A label with 2-3 related text inputs stacked underneath it
// (e.g. Result / Suggest / Remark).
export function StackedTextField({ control, label, fields, className }: StackedTextFieldProps) {
  const [primary, ...rest] = fields;
  return (
    <div className={cn("min-w-0 space-y-1.5", className)}>
      {[primary, ...rest].map((f, i) => (
        <FormField
          key={f.name}
          control={control}
          name={f.name}
          render={({ field, fieldState }) => (
            <FormItem className="space-y-1.5">
              {i === 0 ? (
                <ReportFieldLabel
                  label={label}
                  required={!primary.auto && !primary.optional}
                  auto={primary.auto}
                  optional={primary.optional}
                />
              ) : (
                <ReportFieldLabel label={f.placeholder} className="sr-only" />
              )}
              <AutoAwareInput
                badge={stackedBadge(f)}
                readOnly={!!f.auto && !f.editable}
                placeholder={f.placeholder}
                type="text"
                field={field}
                error={!!fieldState.error}
              />
              <FormMessage className="text-xs font-normal" />
            </FormItem>
          )}
        />
      ))}
    </div>
  );
}
