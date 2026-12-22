import * as React from "react";
import { FieldValues, UseFormReturn } from "react-hook-form";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

import { Form } from "@/components/ui/form";
import { FormLoader, FormLoadItem } from "@/components/common/FormLoader";
import { ErrorSummary, LeaveGuard, SaveBar } from "./FormActions";
import { cn } from "@/lib/utils";

/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * Page frame for add / edit forms: back link, title, loading skeleton,
 * white card with the error summary, the Save bar and the unsaved-changes guard.
 *
 * `onSave` does the API call and should throw if it fails. On success the form
 * is marked clean; a new record then goes back to `listPath`.
 */
export type SaveDestination = { to: string; search?: Record<string, string> };

export function EditPage<T extends FieldValues>({
  form,
  isNew,
  title,
  subtitle,
  listPath,
  listLabel,
  loaders = [],
  labels,
  saving,
  saveLabel,
  meta,
  onSave,
  children,
  readOnly = false,
  headerActions,
  listSearch,
  afterSaveTo,
  nav,
  plain = false,
}: {
  form: UseFormReturn<T>;
  isNew: boolean;
  title: string;
  subtitle?: string;
  listPath: string;
  listLabel: string;
  loaders?: FormLoadItem[];
  /** Field labels in page order, for the error summary. */
  labels: Record<string, string>;
  saving: boolean;
  saveLabel: string;
  /** Small text at the top right of the card, e.g. "Last updated by …". */
  meta?: React.ReactNode;
  onSave: (values: T) => Promise<unknown>;
  children: React.ReactNode;
  /** View-only page: no Save bar, no unsaved-changes guard. */
  readOnly?: boolean;
  /** Buttons shown at the right of the title. */
  headerActions?: React.ReactNode;
  /** Search params for the back link / Cancel, e.g. { id }. */
  listSearch?: Record<string, string>;
  /** Where to go after a successful save (default: back to the list for a new record, stay otherwise). */
  afterSaveTo?: (result: unknown) => SaveDestination | undefined;
  /** Shown above the form, e.g. a sticky section bar. */
  nav?: React.ReactNode;
  /** Children bring their own cards (one per section) instead of sharing one card. */
  plain?: boolean;
}) {
  const navigate = useNavigate();
  const [leaving, setLeaving] = React.useState<SaveDestination | null>(null);
  const backTo: SaveDestination = { to: listPath, search: listSearch };

  React.useEffect(() => {
    if (leaving) navigate({ to: leaving.to as any, search: leaving.search as any });
  }, [leaving, navigate]);

  const submit = async (values: T) => {
    try {
      const result = await onSave(values);
      form.reset(values); // the saved values are the new clean state
      const dest = afterSaveTo ? afterSaveTo(result) : isNew ? backTo : undefined;
      if (dest) setLeaving(dest);
    } catch {
      // The mutation hook shows the error toast; keep what the user typed.
    }
  };

  return (
    <div className={cn("flex-1 space-y-4 px-0 pt-2 md:px-2 xl:px-6", readOnly ? "pb-8" : "pb-24")}>
      <div className="space-y-2">
        <Link
          to={listPath as any}
          search={listSearch as any}
          className="inline-flex items-center gap-1.5 text-[13px] text-muted-foreground/80 hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to {listLabel}
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold tracking-tight xl:text-3xl">{title}</h2>
            {subtitle && <p className="mt-1 text-sm text-muted-foreground/80">{subtitle}</p>}
          </div>
          {headerActions}
        </div>
      </div>

      <FormLoader items={loaders} sections={1} rows={4}>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(submit)} noValidate>
            {nav}
            {plain ? (
              <div className="space-y-4">
                <ErrorSummary form={form} labels={labels} />
                {children}
              </div>
            ) : (
            <div className="overflow-hidden rounded-xl border border-border/70 bg-card text-foreground shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              {(!readOnly || meta) && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-4 text-[13px] text-muted-foreground/80 md:px-6">
                  {!readOnly ? (
                    <span>
                      Fields marked <span className="text-destructive">*</span> are required
                    </span>
                  ) : (
                    <span />
                  )}
                  {meta && <span className="text-xs">{meta}</span>}
                </div>
              )}
              <ErrorSummary form={form} labels={labels} className="mx-5 mt-4 md:mx-6" />
              {children}
            </div>
            )}

            {!readOnly && (
            <SaveBar
              form={form}
              saving={saving}
              saveLabel={saveLabel}
              allowCleanSave={isNew}
              onCancel={() => navigate({ to: listPath as any, search: listSearch as any })}
            />
            )}
          </form>
        </Form>
      </FormLoader>

      <LeaveGuard when={!readOnly && form.formState.isDirty && !saving && !leaving} />
    </div>
  );
}
