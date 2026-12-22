import * as React from "react";
import { FieldValues, UseFormReturn } from "react-hook-form";
import { AlertCircle, Check, Loader2, Save } from "lucide-react";
import { useBlocker } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

type Labels = Record<string, string>;

function errorNames(errors: Record<string, unknown>, labels: Labels) {
  // Keep the order fields appear on the page (the order of `labels`).
  const known = Object.keys(labels).filter((k) => errors[k]);
  const other = Object.keys(errors).filter((k) => !(k in labels));
  return [...known, ...other];
}

/**
 * After a failed submit: "N fields need attention" with a link to each field.
 * Clicking a link moves focus to that field.
 */
export function ErrorSummary<T extends FieldValues>({
  form,
  labels,
  className,
}: {
  form: UseFormReturn<T>;
  labels: Labels;
  className?: string;
}) {
  const { errors, submitCount } = form.formState;
  const ref = React.useRef<HTMLDivElement>(null);
  const names = errorNames(errors as Record<string, unknown>, labels);

  // Bring the summary into view after each failed submit.
  React.useEffect(() => {
    if (submitCount > 0 && names.length) ref.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submitCount]);

  if (submitCount === 0 || names.length === 0) return null;
  return (
    <div
      ref={ref}
      role="alert"
      className={cn(
        "flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3.5 text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200",
        className,
      )}
    >
      <AlertCircle className="mt-0.5 h-[18px] w-[18px] shrink-0 text-red-600" />
      <div className="text-sm">
        <div className="font-semibold">
          {names.length} {names.length === 1 ? "field needs" : "fields need"} attention before saving
        </div>
        <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[13px]">
          {names.map((n) => {
            const msg = (errors as Record<string, { message?: string }>)[n]?.message;
            return (
              <li key={n}>
                <button
                  type="button"
                  onClick={() => form.setFocus(n as any)} // eslint-disable-line @typescript-eslint/no-explicit-any
                  className="text-left font-medium underline underline-offset-2 hover:text-red-950"
                >
                  {labels[n] ?? n}
                  {msg ? ` — ${msg.toLowerCase()}` : ""}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

/**
 * Save / Cancel bar fixed to the bottom of the screen (right of the sidebar on wide screens).
 * Render it inside the <form> so Save submits. Leave room for it with `pb-24` on the page.
 */
export function SaveBar<T extends FieldValues>({
  form,
  saving,
  saveLabel = "Save",
  onCancel,
  allowCleanSave = false,
}: {
  form: UseFormReturn<T>;
  saving?: boolean;
  saveLabel?: string;
  onCancel?: () => void;
  /** Enable Save even with no changes (e.g. a new record). */
  allowCleanSave?: boolean;
}) {
  const { isDirty, errors, submitCount } = form.formState;
  const errorCount = Object.keys(errors).length;

  // Line the bar up with the page's <main> (the sidebar width varies with the window).
  const barRef = React.useRef<HTMLDivElement>(null);
  const [box, setBox] = React.useState<React.CSSProperties>({});
  React.useLayoutEffect(() => {
    const main = barRef.current?.closest("main");
    if (!main) return;
    const update = () => {
      const r = main.getBoundingClientRect();
      setBox({ left: r.left, width: r.width, right: "auto" });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(main);
    window.addEventListener("resize", update);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", update);
    };
  }, []);

  let status: React.ReactNode;
  if (saving) status = <span className="text-muted-foreground">Saving…</span>;
  else if (submitCount > 0 && errorCount > 0)
    status = (
      <span className="inline-flex min-w-0 items-center gap-2 text-destructive">
        <AlertCircle className="h-4 w-4 shrink-0" />
        <span className="hidden truncate sm:inline">
          {errorCount} {errorCount === 1 ? "field needs" : "fields need"} attention
        </span>
      </span>
    );
  else if (isDirty)
    status = (
      <span className="inline-flex min-w-0 items-center gap-2 text-amber-800">
        <span className="h-2 w-2 shrink-0 rounded-full bg-amber-500" />
        <span className="hidden truncate sm:inline">Unsaved changes</span>
      </span>
    );
  else
    status = (
      <span className="inline-flex min-w-0 items-center gap-2 text-green-700">
        <Check className="h-4 w-4 shrink-0" />
        <span className="hidden truncate sm:inline">{allowCleanSave ? "Ready" : "All changes saved"}</span>
      </span>
    );

  return (
    <div
      ref={barRef}
      style={box}
      className="fixed bottom-0 left-0 right-0 z-30 border-t border-border/70 bg-card/95 text-foreground shadow-[0_-4px_16px_rgba(15,23,42,0.06)] backdrop-blur"
    >
      <div className="flex items-center gap-3 px-4 py-3 text-[13px] md:px-6" aria-live="polite">
        <div className="min-w-0 shrink-0 sm:flex-1">{status}</div>
        {onCancel && (
          <Button type="button" variant="outline" className="h-11 flex-1 bg-card px-5 sm:flex-none xl:h-9" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button
          type="submit"
          className="h-11 flex-1 px-5 sm:flex-none xl:h-9"
          disabled={saving || (!isDirty && !allowCleanSave)}
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {saving ? "Saving…" : saveLabel}
        </Button>
      </div>
    </div>
  );
}

/**
 * Asks before leaving a page with unsaved changes — in-app navigation (dialog)
 * and closing / reloading the tab (browser prompt).
 */
export function LeaveGuard({ when, section }: { when: boolean; section?: string }) {
  const { status, proceed, reset } = useBlocker({ condition: when });

  React.useEffect(() => {
    if (!when) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [when]);

  return (
    <Dialog open={status === "blocked"} onOpenChange={(open) => !open && reset()}>
      <DialogContent className="max-w-[calc(100vw-2rem)] sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Leave without saving?</DialogTitle>
          <DialogDescription>
            You have unsaved changes{section ? <> in <b>{section}</b></> : null}. They’ll be lost if
            you leave.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={reset}>
            Stay
          </Button>
          <Button variant="destructive" onClick={proceed}>
            Leave
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
