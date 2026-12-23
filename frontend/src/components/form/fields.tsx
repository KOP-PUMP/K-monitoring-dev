import { Control, FieldPath, FieldValues } from "react-hook-form";
import { AlertCircle, ChevronDown, Lock } from "lucide-react";

import { cn } from "@/lib/utils";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  useFormField,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { controlBox, FieldOption } from "./utils";


type BaseProps<T extends FieldValues> = {
  control: Control<T>;
  name: FieldPath<T>;
  label: string;
  required?: boolean;
  optional?: boolean;
  /** Short hint under the field. Hidden while the field shows an error. */
  help?: string;
  placeholder?: string;
  disabled?: boolean;
  /** Extra classes for the grid cell, e.g. "md:col-span-2". */
  className?: string;
};

/* ------------------------------------------------------------------ shared parts */

const inputClass =
  "h-full w-full min-w-0 flex-1 border-0 bg-transparent px-3 text-sm text-foreground shadow-none outline-none placeholder:text-muted-foreground/55 focus:ring-0 disabled:cursor-not-allowed disabled:opacity-60";

function FieldLabel({
  label,
  required,
  optional,
  auto,
}: {
  label: string;
  required?: boolean;
  optional?: boolean;
  auto?: boolean;
}) {
  return (
    <FormLabel className="flex items-center gap-1 text-[13px] font-medium leading-[18px] text-foreground">
      {label}
      {required && (
        <span aria-hidden="true" className="text-destructive">
          *
        </span>
      )}
      {optional && <span className="text-xs font-normal text-muted-foreground">(optional)</span>}
      {auto && (
        <span className="rounded-sm bg-primary/10 px-1.5 py-px text-[11px] font-semibold text-primary">
          AUTO
        </span>
      )}
    </FormLabel>
  );
}

/** Error (with icon) or help text under a field, wired to the input's aria-describedby. */
function FieldFooter({ help }: { help?: string }) {
  const { error, formMessageId, formDescriptionId } = useFormField();
  if (error?.message)
    return (
      <p id={formMessageId} className="flex items-start gap-1.5 text-xs text-destructive">
        <AlertCircle className="mt-px h-3.5 w-3.5 shrink-0" />
        {String(error.message)}
      </p>
    );
  if (help)
    return (
      <p id={formDescriptionId} className="text-xs text-muted-foreground/80">
        {help}
      </p>
    );
  return null;
}

/* ------------------------------------------------------------------ TextField */

export function TextField<T extends FieldValues>({
  control,
  name,
  label,
  required,
  optional,
  help,
  placeholder,
  disabled,
  className,
  readOnly,
  type = "text",
  autoComplete,
}: BaseProps<T> & { readOnly?: boolean; type?: "text" | "email" | "password" | "tel" | "date"; autoComplete?: string }) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <FormItem className={cn("min-w-0 space-y-1.5", className)}>
          <FieldLabel label={label} required={required && !readOnly} optional={optional && !readOnly} />
          <div className={controlBox({ error: !!fieldState.error, readOnly })}>
            <FormControl>
              <input
                {...field}
                value={field.value ?? ""}
                type={type}
                autoComplete={autoComplete}
                placeholder={placeholder}
                disabled={disabled}
                readOnly={readOnly}
                className={cn(inputClass, readOnly && "text-foreground/80")}
              />
            </FormControl>
          </div>
          <FieldFooter help={help} />
        </FormItem>
      )}
    />
  );
}

/* ------------------------------------------------------------------ NumberField */

type NumberFieldProps<T extends FieldValues> = BaseProps<T> & {
  /** Fixed unit shown inside the field, e.g. "°C". */
  unit?: string;
  /** Form field that holds a choosable unit. Use with unitOptions. */
  unitName?: FieldPath<T>;
  unitOptions?: FieldOption[];
  /** Calculated value: read-only, marked AUTO. */
  auto?: boolean;
};

function UnitSelect<T extends FieldValues>({
  control,
  name,
  options,
  disabled,
  label,
}: {
  control: Control<T>;
  name: FieldPath<T>;
  options: FieldOption[];
  disabled?: boolean;
  label: string;
}) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const value = (field.value as string) || "";
        // Keep a saved unit visible even if the unit list doesn't have it.
        const list =
          value && !options.some((o) => o.value === value)
            ? [{ value, label: value }, ...options]
            : options;
        // Ignore "" in onValueChange — Radix resets the value on load otherwise (see MeasurementField).
        return (
          <Select value={value || undefined} onValueChange={(v) => v && field.onChange(v)} disabled={disabled}>
            <SelectTrigger
              ref={field.ref}
              aria-label={`${label} unit`}
              aria-invalid={!!fieldState.error}
              className={cn(
                "h-full w-auto min-w-[76px] max-w-[45%] shrink-0 gap-1 rounded-none [&>svg:last-child]:hidden border-0 border-l border-border/70 bg-muted/30 px-2.5 py-0 text-[13px] text-foreground shadow-none focus:ring-0",
                fieldState.error && "text-destructive",
              )}
            >
              <SelectValue placeholder="Unit" />
              <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-60" />
            </SelectTrigger>
            <SelectContent>
              {list.length === 0 && (
                <div className="px-2 py-1.5 text-sm text-muted-foreground">No units</div>
              )}
              {list.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        );
      }}
    />
  );
}

export function NumberField<T extends FieldValues>({
  control,
  name,
  label,
  required,
  optional,
  help,
  placeholder,
  disabled,
  className,
  unit,
  unitName,
  unitOptions = [],
  auto,
}: NumberFieldProps<T>) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field, fieldState, formState }) => {
        const unitError = unitName
          ? (formState.errors as Record<string, { message?: string } | undefined>)[unitName]
          : undefined;
        return (
          <FormItem className={cn("min-w-0 space-y-1.5", className)}>
            <FieldLabel label={label} required={required} optional={optional} auto={auto} />
            <div className={controlBox({ error: !!fieldState.error || !!unitError, readOnly: auto })}>
              <FormControl>
                <input
                  {...field}
                  value={field.value ?? ""}
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder={placeholder}
                  disabled={disabled}
                  readOnly={auto}
                  className={cn(inputClass, "text-right tabular-nums", auto && "text-muted-foreground")}
                />
              </FormControl>
              {unit && !unitName && (
                <span className="shrink-0 pr-3 text-[13px] text-muted-foreground/80">{unit}</span>
              )}
              {unitName && (
                <UnitSelect
                  control={control}
                  name={unitName}
                  options={unitOptions}
                  disabled={disabled || auto}
                  label={label}
                />
              )}
              {auto && <Lock aria-label="Calculated" className="mr-2.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />}
            </div>
            {!fieldState.error && unitError?.message ? (
              <p className="flex items-start gap-1.5 text-xs text-destructive">
                <AlertCircle className="mt-px h-3.5 w-3.5 shrink-0" />
                {unitError.message}
              </p>
            ) : (
              <FieldFooter help={help} />
            )}
          </FormItem>
        );
      }}
    />
  );
}

/* ------------------------------------------------------------------ SelectField */

type SelectFieldProps<T extends FieldValues> = BaseProps<T> & {
  options: FieldOption[];
  /** Shown in the list when there are no options (e.g. the list failed to load). */
  emptyText?: string;
  /** Called after the user picks a value (not on reset). */
  onPick?: (value: string) => void;
};

export function SelectField<T extends FieldValues>({
  control,
  name,
  label,
  required,
  optional,
  help,
  placeholder = "Select…",
  disabled,
  className,
  options,
  emptyText = "No options",
  onPick,
}: SelectFieldProps<T>) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const value = (field.value as string) || "";
        const list =
          value && !options.some((o) => o.value === value)
            ? [{ value, label: value }, ...options]
            : options;
        return (
          <FormItem className={cn("min-w-0 space-y-1.5", className)}>
            <FieldLabel label={label} required={required} optional={optional} />
            <Select
              value={value || undefined}
              onValueChange={(v) => {
                if (!v) return; // Radix load-time "" reset — see MeasurementField
                field.onChange(v);
                onPick?.(v);
              }}
              disabled={disabled}
            >
              <FormControl>
                <SelectTrigger
                  ref={field.ref}
                  className={cn(
                    controlBox({ error: !!fieldState.error }),
                    "justify-between gap-2 px-3 py-0 text-sm focus:ring-0 focus:ring-offset-0 [&>svg:last-child]:hidden",
                    !value && "text-muted-foreground/55",
                  )}
                >
                  <SelectValue placeholder={placeholder} />
                  <ChevronDown className="ml-auto h-4 w-4 shrink-0 opacity-60" />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                {list.length === 0 && (
                  <div className="px-2 py-1.5 text-sm text-muted-foreground">{emptyText}</div>
                )}
                {list.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldFooter help={help} />
          </FormItem>
        );
      }}
    />
  );
}

