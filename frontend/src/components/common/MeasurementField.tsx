import { ReactNode } from "react";
import { Control } from "react-hook-form";
import { ChevronDown, Lock } from "lucide-react";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ComboboxItemProps } from "@/components/common/ComboBox";
import { controlBox, fieldGridClass } from "@/components/form/utils";
import { cn } from "@/lib/utils";

/* eslint-disable @typescript-eslint/no-explicit-any */

interface MeasurementFieldProps {
  control: Control<any>;
  name: string;
  label: string;
  unitName?: string;
  unitItems?: ComboboxItemProps[] | null;
  placeholder?: string;
  type?: string;
  // Marks a value that's pre-filled from the backend's calculated result
  // (calc_*) rather than typed in by the engineer. Shown with an AUTO tag and
  // made read-only.
  auto?: boolean;
  // Keeps the AUTO tag on an auto field but lets the engineer overwrite
  // the pre-filled value instead of making it read-only.
  editable?: boolean;
  // Marks a value the engineer may leave blank.
  optional?: boolean;
  className?: string;
}

const isNumeric = (type?: string) => type === "number" || type === "float";

/** Label row shared by the report fields: name, required star, AUTO / optional tag. */
export function ReportFieldLabel({
  label,
  required,
  auto,
  optional,
  className,
}: {
  label: string;
  required?: boolean;
  auto?: boolean;
  optional?: boolean;
  className?: string;
}) {
  return (
    <FormLabel className={cn("flex items-center gap-1 text-[13px] font-medium leading-[18px] text-foreground", className)}>
      {label}
      {required && (
        <span className="text-destructive" aria-hidden="true">
          *
        </span>
      )}
      {optional && <span className="text-xs font-normal text-muted-foreground">(optional)</span>}
      {auto && (
        <span className="rounded-sm bg-primary/10 px-1.5 py-px text-[11px] font-semibold text-primary">AUTO</span>
      )}
    </FormLabel>
  );
}

/**
 * Input inside the shared field box. Read-only computed values are shown as
 * wrapping text so long results are readable in full.
 */
export function AutoAwareInput({
  badge,
  readOnly = false,
  placeholder,
  type,
  field,
  unit,
  error,
}: {
  badge?: string;
  readOnly?: boolean;
  placeholder: string;
  type: string;
  field: { value: any; onChange: (...args: any[]) => void; onBlur: () => void; name: string; ref: any };
  /** Unit control rendered inside the same box, at the right. */
  unit?: ReactNode;
  error?: boolean;
}) {
  const numeric = isNumeric(type);
  if (readOnly) {
    return (
      <div className={controlBox({ readOnly: true, className: "h-auto min-h-10 items-stretch xl:h-auto xl:min-h-9" })}>
        <FormControl>
          <div
            role="textbox"
            aria-readonly="true"
            tabIndex={0}
            className={cn(
              "flex flex-1 cursor-default select-text items-center whitespace-pre-wrap break-words px-3 py-2 text-sm text-muted-foreground outline-none",
              numeric && "justify-end text-right tabular-nums",
              !field.value && "text-muted-foreground/55",
            )}
          >
            {field.value || placeholder}
          </div>
        </FormControl>
        {unit}
        <Lock aria-label="Calculated" className="mx-2.5 h-3.5 w-3.5 shrink-0 self-center text-muted-foreground" />
      </div>
    );
  }
  return (
    <div className={controlBox({ error, readOnly: badge === "Auto" })}>
      <FormControl>
        <input
          {...field}
          value={field.value ?? ""}
          type="text"
          inputMode={numeric ? "decimal" : undefined}
          autoComplete="off"
          placeholder={placeholder}
          className={cn(
            "h-full w-full min-w-0 flex-1 border-0 bg-transparent px-3 text-sm text-foreground outline-none placeholder:text-muted-foreground/55",
            numeric && "text-right tabular-nums",
          )}
        />
      </FormControl>
      {unit}
    </div>
  );
}

/** Unit picker that sits inside the field box. */
function UnitPicker({
  value,
  onChange,
  items,
  label,
  disabled,
}: {
  value?: string;
  onChange: (v: string) => void;
  items: ComboboxItemProps[];
  label: string;
  disabled?: boolean;
}) {
  const options = items
    .map((i) => ({ value: i.value ?? "", label: i.label ?? i.value ?? "" }))
    .filter((o) => o.value);
  const list = value && !options.some((o) => o.value === value) ? [{ value, label: value }, ...options] : options;
  return (
    // Ignore "": Radix Select keeps a hidden native <select> and, when the
    // value is set before its <option> exists (a unit that isn't in the unit
    // list, e.g. m/s for velocity), fires onValueChange("") and the saved unit
    // was wiped from the form. A person can't pick "" here, so it's safe.
    <Select value={value || undefined} onValueChange={(v) => v && onChange(v)} disabled={disabled}>
      <SelectTrigger
        aria-label={`${label} unit`}
        className="h-auto min-h-full w-auto min-w-[72px] max-w-[45%] shrink-0 gap-1 self-stretch rounded-none border-0 border-l border-border/70 bg-muted/30 px-2.5 py-0 text-[13px] text-foreground shadow-none focus:ring-0 [&>svg:last-child]:hidden"
      >
        <SelectValue placeholder="Unit" />
        <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-60" />
      </SelectTrigger>
      <SelectContent>
        {list.length === 0 && <div className="px-2 py-1.5 text-sm text-muted-foreground">No units</div>}
        {list.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

// A single measurement: label on top (with required star, AUTO or optional
// tag) and the value with its unit inside one box.
export function MeasurementField({
  control,
  name,
  label,
  unitName,
  unitItems,
  placeholder,
  type = "number",
  auto = false,
  editable = false,
  optional = false,
  className,
}: MeasurementFieldProps) {
  const badge = auto ? "Auto" : optional ? "Optional" : undefined;
  const readOnly = auto && !editable;

  const render = (unitNode?: ReactNode) => (
    <FormField
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <FormItem className={cn("min-w-0 space-y-1.5", className)}>
          <ReportFieldLabel label={label} required={!auto && !optional} auto={auto} optional={optional} />
          <AutoAwareInput
            badge={badge}
            readOnly={readOnly}
            placeholder={placeholder ?? (isNumeric(type) ? "" : label)}
            type={type}
            field={field}
            unit={unitNode}
            error={!!fieldState.error}
          />
          <FormMessage className="text-xs font-normal" />
        </FormItem>
      )}
    />
  );

  if (!unitName) return render();

  return (
    <FormField
      control={control}
      name={unitName}
      render={({ field: unitField }) =>
        render(
          <UnitPicker
            value={unitField.value}
            onChange={unitField.onChange}
            items={unitItems ?? []}
            label={label}
            disabled={readOnly}
          />,
        )
      }
    />
  );
}

// Responsive grid for report fields: 1 → 2 → 3 columns.
export function MeasurementGrid({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={cn(fieldGridClass, className)}>{children}</div>;
}
