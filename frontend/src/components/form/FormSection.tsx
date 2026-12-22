import * as React from "react";
import { Control, FieldValues, useFormState, useWatch } from "react-hook-form";
import { AlertCircle, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { fieldGridClass } from "./utils";

/**
 * A titled block of fields in a responsive grid (1 → 2 → 3 columns).
 * Pass `fields` (and `required`) to show "Complete" or "N fields need attention" in the header.
 */
export function FormSection<T extends FieldValues>({
  title,
  description,
  number,
  control,
  fields = [],
  required = [],
  children,
  className,
  first,
}: {
  title: string;
  description?: string;
  number?: number;
  control?: Control<T>;
  fields?: string[];
  required?: string[];
  children: React.ReactNode;
  className?: string;
  /** First section in a card: no top divider. */
  first?: boolean;
}) {
  const headingId = React.useId();
  return (
    <section
      aria-labelledby={headingId}
      className={cn("px-5 pb-6 pt-5 text-foreground md:px-6", !first && "border-t border-border/40", className)}
    >
      <div className="mb-[18px] flex items-start gap-2.5">
        {number !== undefined && (
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
            {number}
          </span>
        )}
        <div className="min-w-0">
          <h3 id={headingId} className="text-base font-semibold leading-6 text-foreground">
            {title}
          </h3>
          {description && <p className="mt-0.5 text-[13px] text-muted-foreground/80">{description}</p>}
        </div>
        {control && fields.length > 0 && (
          <SectionStatus control={control} fields={fields} required={required} />
        )}
      </div>
      <div className={fieldGridClass}>{children}</div>
    </section>
  );
}

function SectionStatus<T extends FieldValues>({
  control,
  fields,
  required,
}: {
  control: Control<T>;
  fields: string[];
  required: string[];
}) {
  const { errors } = useFormState({ control });
  const values = useWatch({ control, name: required as any }) as unknown[]; // eslint-disable-line @typescript-eslint/no-explicit-any
  const errorCount = fields.filter((f) => (errors as Record<string, unknown>)[f]).length;
  const complete =
    errorCount === 0 &&
    required.length > 0 &&
    (values ?? []).every((v) => v !== undefined && v !== null && String(v).trim() !== "");

  if (errorCount > 0)
    return (
      <span className="ml-auto inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-destructive">
        <AlertCircle className="h-3.5 w-3.5" />
        {errorCount} {errorCount === 1 ? "field needs" : "fields need"} attention
      </span>
    );
  if (complete)
    return (
      <span className="ml-auto inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-green-700">
        <Check className="h-3.5 w-3.5" />
        Complete
      </span>
    );
  return null;
}
