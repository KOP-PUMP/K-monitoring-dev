import * as React from "react";
import { AlertTriangle, ArrowLeft, ArrowRight, Check, ExternalLink, Info, Plus, Search, Sparkles, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

/** One field a pick would change. */
export type PickerChange = { key: string; label: string; from: string; to: string };

/** A small hint on a row. "best" adds a Recommended tag. */
export type PickerBadge = { label: string; tone: "good" | "warn" | "best" };

/** One number on a row, e.g. ["18.5", "kW"]. Empty values are skipped. */
export type PickerSpec = [value: string | number | null | undefined, unit?: string];

export type CataloguePickerProps<T> = {
  title: string;
  description: string;
  items: T[];
  getKey: (d: T) => string;
  getTitle: (d: T) => string;
  /** Short muted text, e.g. brand. */
  getSub?: (d: T) => string;
  /** The numbers you choose by, shown bold on each row. */
  getSpecs?: (d: T) => PickerSpec[];
  /** Key or title of the current choice: pinned to the top and marked "Current". */
  selected?: string;
  /** What picking `d` would change. When given, picking shows these first and asks to apply. */
  getChanges?: (d: T) => PickerChange[];
  /** keepEmpty: leave the user's own value where the catalogue entry has none. */
  onPick: (d: T, opts: { keepEmpty: boolean }) => void;
  /** Where to add a missing entry. Opens in a new tab so the form keeps its changes. */
  addHref?: string;
  addLabel?: string;
  searchPlaceholder?: string;
  /** Short hint above the list, e.g. how much power this pump needs. */
  note?: React.ReactNode;
  /** Optional hint per row. Advice only: every entry can still be picked. */
  getBadge?: (d: T) => PickerBadge | undefined;
  /** Optional soft warning shown on the check screen. */
  getWarning?: (d: T) => string | undefined;
  /** Quick filter buttons built from one field, e.g. brand. Values are shown as written. */
  filter?: { label: string; get: (d: T) => string | null | undefined };
};

/** Text with the search match highlighted. */
function Highlight({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (!q) return <>{text}</>;
  const i = text.toLowerCase().indexOf(q.toLowerCase());
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <mark className="rounded-sm bg-amber-200 px-px text-inherit">{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  );
}

/**
 * Button that opens a side panel to search a catalogue list and pick one entry.
 * Current choice pinned on top, key numbers on each row, ↑ ↓ Enter to pick.
 */
export function CataloguePicker<T>({
  title,
  description,
  items,
  getKey,
  getTitle,
  getSub,
  getSpecs,
  selected,
  getChanges,
  onPick,
  addHref,
  addLabel = "Add a new entry",
  searchPlaceholder = "Search…",
  note,
  getBadge,
  getWarning,
  filter,
}: CataloguePickerProps<T>) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [focus, setFocus] = React.useState(0);
  const [pending, setPending] = React.useState<T | null>(null);
  const [keepEmpty, setKeepEmpty] = React.useState(true);
  const [chosen, setChosen] = React.useState<string[]>([]);
  const filterValue = React.useCallback(
    (d: T) => (filter ? String(filter.get(d) ?? "").trim() || "Not set" : ""),
    [filter],
  );
  const listRef = React.useRef<HTMLDivElement>(null);
  const listId = React.useId();

  const isCurrent = React.useCallback(
    (d: T) => !!selected && (getKey(d) === selected || getTitle(d) === selected),
    [selected, getKey, getTitle],
  );

  const searched = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    const rows = items.filter((d) => getTitle(d));
    const text = (d: T) =>
      [getTitle(d), getSub?.(d), ...(getSpecs?.(d) ?? []).map(([v, u]) => `${v ?? ""} ${u ?? ""}`)].join(" ").toLowerCase();
    const found = q ? rows.filter((d) => text(d).includes(q)) : rows;
    // Current choice first.
    return [...found.filter(isCurrent), ...found.filter((d) => !isCurrent(d))];
  }, [items, query, getTitle, getSub, getSpecs, isCurrent]);

  /** Filter buttons with counts (counts follow the search). */
  const filterOptions = React.useMemo(() => {
    if (!filter) return [];
    const counts = new Map<string, number>();
    for (const d of searched) counts.set(filterValue(d), (counts.get(filterValue(d)) ?? 0) + 1);
    // Keep chosen values visible even when the search hides them.
    for (const c of chosen) if (!counts.has(c)) counts.set(c, 0);
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [filter, searched, filterValue, chosen]);

  const list = React.useMemo(
    () => (chosen.length ? searched.filter((d) => chosen.includes(filterValue(d))) : searched),
    [searched, chosen, filterValue],
  );

  // Reset the keyboard focus when the list changes.
  React.useEffect(() => setFocus(0), [query, open, chosen]);
  React.useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${focus}"]`)?.scrollIntoView({ block: "nearest" });
  }, [focus]);

  const apply = (d: T) => {
    onPick(d, { keepEmpty });
    setOpen(false);
  };
  // With getChanges: show what changes first. Picking the current entry again just closes.
  const pick = (d: T) => {
    if (getChanges && !isCurrent(d)) setPending(d);
    else if (isCurrent(d)) setOpen(false);
    else apply(d);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!list.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setFocus((i) => Math.min(i + 1, list.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setFocus((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      pick(list[focus]);
    }
  };

  const addLink = addHref ? (
    <a
      href={addHref}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
    >
      {addLabel}
      <ExternalLink className="h-3 w-3" />
    </a>
  ) : null;

  return (
    <Sheet
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) {
          setQuery("");
          setPending(null);
          setChosen([]);
        }
      }}
    >
      <SheetTrigger asChild>
        <Button type="button" variant="outline" className="h-10 shrink-0 gap-1.5 bg-card xl:h-9">
          <Search className="h-4 w-4" /> {selected ? "Change" : "Find"}
        </Button>
      </SheetTrigger>
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 bg-card p-0 text-foreground sm:max-w-[480px]"
        style={{ zIndex: 1000 }}
      >
        <SheetHeader className="flex-row items-start gap-3 space-y-0 px-5 pb-3 pt-5 text-left">
          <div className="min-w-0 flex-1">
            <SheetTitle className="text-lg">{pending ? "Use this one?" : title}</SheetTitle>
            <SheetDescription className="mt-0.5 text-[13px]">
              {pending ? "Check what changes in the form before applying." : description}
            </SheetDescription>
          </div>
          <SheetClose asChild>
            <Button type="button" variant="outline" size="icon" aria-label="Close" className="h-9 w-9 shrink-0">
              <X className="h-4 w-4" />
            </Button>
          </SheetClose>
        </SheetHeader>

        {pending ? (
          <ConfirmView
            item={pending}
            title={getTitle(pending)}
            sub={getSub?.(pending)}
            specs={(getSpecs?.(pending) ?? []).filter(([v]) => !["", "-", "—"].includes(String(v ?? "").trim()))}
            changes={getChanges ? getChanges(pending) : []}
            warning={getWarning?.(pending)}
            badge={getBadge?.(pending)}
            keepEmpty={keepEmpty}
            setKeepEmpty={setKeepEmpty}
            onBack={() => setPending(null)}
            onApply={() => apply(pending)}
          />
        ) : (
        <>
        <div className="px-5 pb-2">
          <div className="flex h-10 items-center gap-2 rounded-lg border border-border/70 bg-card pl-3 pr-1.5 focus-within:border-primary focus-within:ring-[3px] focus-within:ring-primary/20">
            <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
            <input
              autoFocus
              type="search"
              role="combobox"
              aria-expanded="true"
              aria-controls={listId}
              aria-activedescendant={list.length ? `${listId}-${focus}` : undefined}
              aria-label={title}
              placeholder={searchPlaceholder}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={onKeyDown}
              className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground/60 [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setQuery("")}
                className="flex h-7 w-7 items-center justify-center rounded-md bg-muted/60 text-muted-foreground hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {filter && filterOptions.length > 0 && (
          <div role="group" aria-label={`Filter by ${filter.label}`} className="flex flex-wrap items-center gap-1.5 px-5 pb-2">
            <span className="mr-0.5 text-xs font-medium text-muted-foreground">{filter.label}</span>
            <FilterChip active={chosen.length === 0} onClick={() => setChosen([])}>
              All <span className="tabular-nums opacity-70">({searched.length})</span>
            </FilterChip>
            {filterOptions.map(([value, n]) => {
              const active = chosen.includes(value);
              return (
                <FilterChip
                  key={value}
                  active={active}
                  onClick={() => setChosen((c) => (active ? c.filter((x) => x !== value) : [...c, value]))}
                >
                  {value} <span className="tabular-nums opacity-70">({n})</span>
                </FilterChip>
              );
            })}
          </div>
        )}
        {note && (
          <div className="mx-5 mb-2 flex items-start gap-2 rounded-lg bg-muted/50 px-3 py-2 text-[12.5px] text-foreground/90">
            <Info className="mt-px h-3.5 w-3.5 shrink-0 text-primary" />
            <div className="min-w-0">{note}</div>
          </div>
        )}
        <div className="flex items-center justify-between px-5 pb-2 pt-1 text-xs text-muted-foreground">
          <span>
            {query || chosen.length
              ? `${list.length} of ${items.length}${query ? ` match “${query.trim()}”` : " shown"}`
              : `${items.length} in the list`}
          </span>
          <span className="hidden items-center gap-1 sm:inline-flex">
            <Kbd>↑</Kbd>
            <Kbd>↓</Kbd> move · <Kbd>↵</Kbd> pick
          </span>
        </div>

        <div
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label={title}
          className="flex-1 space-y-2 overflow-y-auto px-5 pb-4 pt-1"
        >
          {list.length === 0 && (
            <div className="rounded-xl border border-dashed border-border/80 px-4 py-8 text-center text-sm text-muted-foreground">
              {!items.length ? "The list is empty." : query ? <>Nothing matches “{query.trim()}”.</> : "Nothing matches this filter."}
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                {query && (
                  <Button type="button" variant="outline" size="sm" onClick={() => setQuery("")}>
                    Clear search
                  </Button>
                )}
                {chosen.length > 0 && (
                  <Button type="button" variant="outline" size="sm" onClick={() => setChosen([])}>
                    Clear filter
                  </Button>
                )}
                {addHref && (
                  <Button asChild size="sm" className="gap-1.5">
                    <a href={addHref} target="_blank" rel="noreferrer">
                      <Plus className="h-3.5 w-3.5" /> {addLabel}
                    </a>
                  </Button>
                )}
              </div>
            </div>
          )}
          {list.map((d, i) => {
            const current = isCurrent(d);
            const specs = (getSpecs?.(d) ?? []).filter(([v]) => !["", "-", "—"].includes(String(v ?? "").trim()));
            const sub = getSub?.(d);
            return (
              <button
                key={getKey(d)}
                id={`${listId}-${i}`}
                data-index={i}
                type="button"
                role="option"
                aria-selected={current}
                onClick={() => pick(d)}
                onMouseMove={() => setFocus(i)}
                className={cn(
                  "block w-full rounded-xl border px-3.5 py-3 text-left transition-colors",
                  current ? "border-primary/50 bg-primary/[0.06]" : "border-border/70 bg-card hover:bg-muted/40",
                  i === focus && "border-primary ring-[3px] ring-primary/20",
                )}
              >
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-foreground">
                    <Highlight text={getTitle(d)} query={query} />
                  </span>
                  {current && (
                    <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-semibold text-primary">Current</span>
                  )}
                  {getBadge && <RowBadge badge={getBadge(d)} />}
                </span>
                {(sub || specs.length > 0) && (
                  <span className="mt-1.5 flex flex-wrap items-baseline gap-x-3.5 gap-y-1">
                    {sub && (
                      <span className="text-xs text-muted-foreground">
                        <Highlight text={sub} query={query} />
                      </span>
                    )}
                    {specs.map(([v, u], k) => (
                      <span key={k} className="inline-flex items-baseline gap-0.5">
                        <b className="text-[13px] font-semibold tabular-nums text-foreground">{v}</b>
                        {u && <span className="text-[11.5px] text-muted-foreground">{u}</span>}
                      </span>
                    ))}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3 border-t border-border/60 px-5 py-3">
          <span className="min-w-0 flex-1 text-xs text-muted-foreground">
            {addLink && <>Not in the list? {addLink}</>}
          </span>
          <SheetClose asChild>
            <Button type="button" variant="outline">
              Close
            </Button>
          </SheetClose>
        </div>
        </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="inline-block min-w-[18px] rounded border border-b-2 border-border/80 bg-card px-1 text-center font-mono text-[11px] text-foreground/80">
      {children}
    </kbd>
  );
}

function ConfirmView<T>({
  title,
  sub,
  specs,
  changes,
  warning,
  badge,
  keepEmpty,
  setKeepEmpty,
  onBack,
  onApply,
}: {
  item: T;
  warning?: string;
  badge?: PickerBadge;
  title: string;
  sub?: string;
  specs: PickerSpec[];
  changes: PickerChange[];
  keepEmpty: boolean;
  setKeepEmpty: (v: boolean) => void;
  onBack: () => void;
  onApply: () => void;
}) {
  const blanks = changes.filter((c) => !c.to && c.from);
  const shown = changes.filter((c) => c.to || c.from);
  const count = keepEmpty ? shown.length - blanks.length : shown.length;
  const applyRef = React.useRef<HTMLButtonElement>(null);
  React.useEffect(() => applyRef.current?.focus(), []);

  return (
    <>
      <div className="px-5 pb-3">
        <div className="rounded-xl border border-primary bg-primary/[0.06] px-3.5 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-foreground">{title}</span>
            <RowBadge badge={badge} />
          </div>
          {(sub || specs.length > 0) && (
            <div className="mt-1.5 flex flex-wrap items-baseline gap-x-3.5 gap-y-1">
              {sub && <span className="text-xs text-muted-foreground">{sub}</span>}
              {specs.map(([v, u], k) => (
                <span key={k} className="inline-flex items-baseline gap-0.5">
                  <b className="text-[13px] font-semibold tabular-nums text-foreground">{v}</b>
                  {u && <span className="text-[11.5px] text-muted-foreground">{u}</span>}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {warning && (
        <div role="note" className="mx-5 mb-3 flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-[12.5px] text-amber-900">
          <AlertTriangle className="mt-px h-4 w-4 shrink-0 text-amber-600" />
          <span>{warning}</span>
        </div>
      )}
      <div className="flex-1 overflow-y-auto px-5 pb-4">
        <div className="mb-1 text-xs font-bold uppercase tracking-wide text-muted-foreground">
          {count === 0 ? "Nothing changes" : `${count} ${count === 1 ? "field changes" : "fields change"}`}
        </div>
        {shown.length === 0 && (
          <p className="py-4 text-sm text-muted-foreground">The form already has these values.</p>
        )}
        <dl className="text-[13px]">
          {shown.map((c) => {
            const keeps = keepEmpty && !c.to && !!c.from;
            return (
              <div key={c.key} className="grid grid-cols-[130px_1fr] gap-3 border-b border-border/40 py-2">
                <dt className="text-muted-foreground">{c.label}</dt>
                <dd className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
                  {keeps ? (
                    <>
                      <span className="font-semibold text-amber-700">keeps {c.from}</span>
                      <span className="text-[11.5px] text-muted-foreground">· catalogue has none</span>
                    </>
                  ) : (
                    <>
                      {c.from ? (
                        <span className="break-all text-muted-foreground line-through">{c.from}</span>
                      ) : (
                        <span className="text-muted-foreground/60">empty</span>
                      )}
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground/70" />
                      {c.to ? (
                        <span className="break-all font-semibold text-foreground">{c.to}</span>
                      ) : (
                        <span className="font-semibold text-destructive">cleared</span>
                      )}
                    </>
                  )}
                </dd>
              </div>
            );
          })}
        </dl>
        {blanks.length > 0 && (
          <label className="mt-3 flex cursor-pointer items-start gap-2 text-[13px] text-foreground">
            <input
              type="checkbox"
              checked={keepEmpty}
              onChange={(e) => setKeepEmpty(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[hsl(var(--primary))]"
            />
            <span>
              Keep my values where the catalogue is empty{" "}
              <span className="text-muted-foreground">
                ({blanks.length} {blanks.length === 1 ? "field" : "fields"})
              </span>
            </span>
          </label>
        )}
      </div>

      <div className="flex items-center gap-3 border-t border-border/60 px-5 py-3">
        <Button type="button" variant="outline" className="gap-1.5" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" /> Back to list
        </Button>
        <span className="flex-1" />
        <Button ref={applyRef} type="button" className="gap-1.5" onClick={onApply}>
          <Check className="h-4 w-4" /> Apply
        </Button>
      </div>
    </>
  );
}

function RowBadge({ badge }: { badge?: PickerBadge }) {
  if (!badge) return null;
  const tone = {
    good: "bg-green-100 text-green-800",
    warn: "bg-amber-100 text-amber-800",
    best: "bg-green-600 text-white",
  }[badge.tone];
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold", tone)}>
      {badge.tone === "best" && <Sparkles className="h-3 w-3" />}
      {badge.tone === "good" && <Check className="h-3 w-3" />}
      {badge.label}
    </span>
  );
}

function FilterChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex h-8 items-center gap-1 rounded-full border px-3 text-[13px] transition-colors",
        active
          ? "border-primary bg-primary/10 font-semibold text-primary"
          : "border-border/70 bg-card text-foreground hover:border-primary/40",
      )}
    >
      {children}
    </button>
  );
}
