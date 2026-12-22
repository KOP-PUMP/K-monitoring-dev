import { cn } from "@/lib/utils";

export type FieldOption = { value: string; label: string };

/** Box around the input (and its unit). Taller on tablet for touch. */
export function controlBox(opts: { error?: boolean; readOnly?: boolean; className?: string }) {
  return cn(
    "flex h-10 w-full min-w-0 items-center overflow-hidden rounded-lg border border-border/70 bg-card text-foreground shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-[box-shadow,border-color] xl:h-9",
    "focus-within:border-primary focus-within:ring-[3px] focus-within:ring-primary/20",
    opts.error &&
      "border-destructive focus-within:border-destructive focus-within:ring-destructive/15",
    opts.readOnly && "border-border/50 bg-muted/30 shadow-none",
    opts.className,
  );
}

/**
 * Field grid: as many columns as fit with each at least 16.5rem (264px), never more than 3.
 * → 3 on desktop, 2 on tablet, 1 on very narrow screens; number + unit fields never get squeezed.
 */
export const fieldGridClass =
  "grid gap-x-5 gap-y-[18px] grid-cols-[repeat(auto-fill,minmax(max(16.5rem,calc((100%_-_2.5rem)/3)),1fr))]";

/** Turns LOV rows into options. */
export function toOptions(rows: { data_value?: string | null }[] | undefined): FieldOption[] {
  return (rows ?? [])
    .map((r) => r.data_value ?? "")
    .filter(Boolean)
    .map((v) => ({ value: v, label: v }));
}

/** "Last updated by … · date" for the card header. */
export function lastUpdated(by?: string | null, at?: string | null) {
  if (!at) return undefined;
  const d = new Date(at);
  const when = Number.isNaN(d.getTime()) ? at : d.toLocaleString();
  return `Last updated ${by ? `by ${by} ` : ""}· ${when}`;
}
