import * as React from "react";
import { AlertTriangle, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** The parts of a TanStack Query result FormLoader needs. */
type QueryLike = {
  isLoading: boolean;
  isError: boolean;
  isFetching?: boolean;
  refetch: () => unknown;
};

export type FormLoadItem = {
  /** Shown in the warning, e.g. "Units" or "Pump data". */
  label: string;
  query: QueryLike;
};

/** Placeholder shaped like a FormBox full of label + input rows. */
export function FormSkeleton({
  sections = 2,
  rows = 4,
  className,
}: {
  sections?: number;
  rows?: number;
  className?: string;
}) {
  return (
    <div role="status" aria-live="polite" className={cn("space-y-8 py-4", className)}>
      <span className="sr-only">Loading form…</span>
      {Array.from({ length: sections }, (_, s) => (
        <div key={s} className="space-y-5 p-4">
          <div className="h-6 w-56 animate-pulse rounded-md bg-muted" />
          <div className="grid gap-x-8 gap-y-5 md:grid-cols-2">
            {Array.from({ length: rows }, (_, r) => (
              <div key={r} className="flex items-center gap-4">
                <div
                  className="h-4 shrink-0 animate-pulse rounded bg-muted"
                  style={{ width: `${88 + ((r * 37 + s * 11) % 60)}px` }}
                />
                <div className="h-9 flex-1 animate-pulse rounded-md bg-muted/70" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Shows a skeleton until every query in `items` has finished its first load,
 * then the form. Queries that failed are listed in a warning above the form
 * with a Retry button, so an empty dropdown is never silent.
 */
export function FormLoader({
  items,
  children,
  sections,
  rows,
}: {
  items: FormLoadItem[];
  children: React.ReactNode;
  sections?: number;
  rows?: number;
}) {
  const loading = items.some((i) => i.query.isLoading);
  const failed = items.filter((i) => i.query.isError);
  const retrying = failed.some((i) => i.query.isFetching);

  if (loading) return <FormSkeleton sections={sections} rows={rows} />;

  return (
    <>
      {failed.length > 0 && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-900"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div className="flex-1 text-sm">
            <div className="font-semibold">Some data couldn’t be loaded</div>
            <div className="mt-0.5">
              {failed.map((i) => i.label).join(", ")} failed to load, so related
              fields or dropdowns may be empty. Retry before saving.
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={retrying}
            onClick={() => failed.forEach((i) => i.query.refetch())}
            className="border-amber-300 bg-white text-amber-900 hover:bg-amber-100"
          >
            <RotateCw className={cn("h-4 w-4", retrying && "animate-spin")} />
            {retrying ? "Retrying…" : "Retry"}
          </Button>
        </div>
      )}
      {children}
    </>
  );
}
