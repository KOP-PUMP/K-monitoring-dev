import * as React from "react";
import {
  Column,
  ColumnFiltersState,
  FilterFn,
  Row,
  SortingState,
  VisibilityState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Inbox,
  PlusCircle,
  RotateCw,
  Search,
  SlidersHorizontal,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

import { ExtendedColumnDef } from "@/types/table";

/* eslint-disable @typescript-eslint/no-explicit-any */

export type DataTableFacet = {
  /** Column id (accessorKey) to filter on. */
  column: string;
  title: string;
  /** Fixed options. Left out, the distinct values in the data are used. */
  options?: { label: string; value: string }[];
};

type DataTableProps = {
  data: any;
  columns: any;
  /** Keys searched by the search box: one key, a list, or "" for every column. */
  search: any;
  visible?: any;
  pageSize?: number;
  /** Multi-select filter buttons shown next to the search box. */
  facets?: DataTableFacet[];
  /** Columns hidden until the user turns them on from "Columns". */
  hiddenColumns?: string[];
  searchPlaceholder?: string;
  /** Plural noun for the footer, e.g. "pumps". */
  itemLabel?: string;
  isLoading?: boolean;
  error?: unknown;
  onRetry?: () => void;
  /** Click (or Enter) on a row. Clicks on buttons, links and menus inside the row are ignored. */
  onRowClick?: (row: any) => void;
  /** Shown when there is no data at all (not when filters hide everything). */
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: React.ReactNode;
};

const AUDIT_COLUMNS = ["updated_by", "updated_at", "created_by", "created_at"];
const PAGE_SIZES = [5, 10, 20, 50];

const text = (v: unknown) => (v === null || v === undefined ? "" : String(v));

/** Hidden helper column: last change = updated_at, else created_at. Default sort, newest first. */
const LATEST_ID = "__latest";
const stamp = (v: unknown) => {
  const t = v ? new Date(String(v)).getTime() : NaN;
  return Number.isNaN(t) ? 0 : t;
};
const fmtDate = (v: unknown) => {
  if (!v) return "-";
  const d = new Date(String(v));
  return Number.isNaN(d.getTime())
    ? String(v)
    : d.toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
};

const facetFilter: FilterFn<any> = (row, id, value: string[]) =>
  !value?.length || value.includes(text(row.getValue(id)));

function pageList(current: number, count: number): (number | "…")[] {
  if (count <= 7) return Array.from({ length: count }, (_, i) => i);
  const set = new Set([0, count - 1, current - 1, current, current + 1]);
  const pages = [...set].filter((p) => p >= 0 && p < count).sort((a, b) => a - b);
  const out: (number | "…")[] = [];
  pages.forEach((p, i) => {
    if (i > 0 && p - (pages[i - 1] as number) > 1) out.push("…");
    out.push(p);
  });
  return out;
}

function labelOf(column: Column<any, unknown>) {
  return (column.columnDef as ExtendedColumnDef<any>).label ?? column.id;
}

function stickyClass(def: ExtendedColumnDef<any>, cell: "head" | "body") {
  if (def.sticky === "left")
    return cn(
      "sticky left-0 z-[1] shadow-[1px_0_0_hsl(var(--border))]",
      cell === "head" ? "bg-muted" : "bg-background group-hover:bg-muted",
    );
  if (def.sticky === "right")
    return cn(
      "sticky right-0 z-[1] w-12 shadow-[-1px_0_0_hsl(var(--border))]",
      cell === "head" ? "bg-muted" : "bg-background group-hover:bg-muted",
    );
  return "";
}

function SortableHeader({ column }: { column: Column<any, unknown> }) {
  const def = column.columnDef as ExtendedColumnDef<any>;
  const sorted = column.getIsSorted();
  return (
    <button
      type="button"
      onClick={column.getToggleSortingHandler()}
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-sm text-xs font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring",
        sorted ? "text-foreground" : "text-muted-foreground hover:text-foreground",
        def.align === "right" && "flex-row-reverse",
      )}
    >
      {labelOf(column)}
      {sorted === "asc" && <ArrowUp className="h-3.5 w-3.5" />}
      {sorted === "desc" && <ArrowDown className="h-3.5 w-3.5" />}
    </button>
  );
}

function FacetFilter({
  column,
  title,
  options,
}: {
  column: Column<any, unknown>;
  title: string;
  options: { label: string; value: string }[];
}) {
  const selected = new Set((column.getFilterValue() as string[]) ?? []);
  const toggle = (value: string) => {
    const next = new Set(selected);
    if (next.has(value)) next.delete(value);
    else next.add(value);
    column.setFilterValue(next.size ? [...next] : undefined);
  };
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="h-9 border-dashed">
          <PlusCircle className="h-4 w-4" />
          {title}
          {selected.size > 0 && (
            <>
              <span className="mx-1 h-4 w-px bg-border" />
              <span className="rounded bg-secondary px-1.5 py-0.5 text-xs font-medium text-secondary-foreground">
                {selected.size === 1
                  ? (options.find((o) => selected.has(o.value))?.label ?? "1 selected")
                  : `${selected.size} selected`}
              </span>
            </>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-h-80 w-60 overflow-y-auto">
        <DropdownMenuLabel>{title}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {options.length === 0 && (
          <div className="px-2 py-1.5 text-sm text-muted-foreground">No values</div>
        )}
        {options.map((o) => (
          <DropdownMenuCheckboxItem
            key={o.value}
            checked={selected.has(o.value)}
            onSelect={(e) => e.preventDefault()}
            onCheckedChange={() => toggle(o.value)}
          >
            <span className="truncate">{o.label}</span>
          </DropdownMenuCheckboxItem>
        ))}
        {selected.size > 0 && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="justify-center"
              onSelect={() => column.setFilterValue(undefined)}
            >
              Clear filter
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function isInteractive(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    !!target.closest(
      "button, a, input, select, textarea, label, [role=menuitem], [role=menuitemcheckbox], [role=checkbox], [role=dialog]",
    )
  );
}

export function DataTable({
  data,
  columns,
  search,
  visible,
  pageSize = 5,
  facets = [],
  hiddenColumns = [],
  searchPlaceholder,
  itemLabel = "results",
  isLoading = false,
  error,
  onRetry,
  onRowClick,
  emptyTitle = "No data yet",
  emptyDescription,
  emptyAction,
}: DataTableProps) {
  const rows = React.useMemo(() => (Array.isArray(data) ? data : []), [data]);
  const hasKey = React.useCallback(
    (k: string) => rows.some((r: any) => r && r[k] !== null && r[k] !== undefined && r[k] !== ""),
    [rows],
  );
  const hasDates = hasKey("updated_at") || hasKey("created_at");
  // Newest change first until the user picks another sort.
  const [sorting, setSorting] = React.useState<SortingState>([{ id: LATEST_ID, desc: true }]);
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([]);
  const [globalFilter, setGlobalFilter] = React.useState("");
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>(
    () =>
      Object.fromEntries(
        [...(visible == "" ? [] : AUDIT_COLUMNS), ...hiddenColumns, LATEST_ID].map((c) => [c, false]),
      ),
  );

  const facetIds = React.useMemo(() => facets.map((f) => f.column), [facets]);
  const tableColumns = React.useMemo(() => {
    const cols = (columns as ExtendedColumnDef<any>[]).map((c) => {
      const id = (c as any).accessorKey ?? c.id;
      return facetIds.includes(id) ? { ...c, filterFn: facetFilter } : c;
    });
    if (!hasDates) return cols;
    // Created / Updated: added when the data has them and the page didn't define its own.
    // Hidden by default (AUDIT_COLUMNS); switch on from "Columns".
    const have = new Set(cols.map((c) => (c as any).accessorKey ?? c.id));
    const dateCol = (key: string, label: string): ExtendedColumnDef<any> => ({
      id: key,
      accessorFn: (r: any) => stamp(r?.[key]),
      label,
      cell: ({ row }) => <span className="whitespace-nowrap">{fmtDate((row.original as any)?.[key])}</span>,
    });
    const extra: ExtendedColumnDef<any>[] = [];
    if (hasKey("created_at") && !have.has("created_at")) extra.push(dateCol("created_at", "Created"));
    if (hasKey("updated_at") && !have.has("updated_at")) extra.push(dateCol("updated_at", "Updated"));
    extra.push({
      id: LATEST_ID,
      accessorFn: (r: any) => Math.max(stamp(r?.updated_at), stamp(r?.created_at)),
      enableHiding: false,
      header: () => null,
      cell: () => null,
    } as ExtendedColumnDef<any>);
    // keep a right-sticky actions column last
    const actionsAt = cols.findIndex((c) => c.sticky === "right");
    return actionsAt >= 0 ? [...cols.slice(0, actionsAt), ...extra, ...cols.slice(actionsAt)] : [...cols, ...extra];
  }, [columns, facetIds, hasDates, hasKey]);
  const sortState = React.useMemo(
    () => (hasDates ? sorting : sorting.filter((s) => s.id !== LATEST_ID)),
    [sorting, hasDates],
  );

  const searchKeys: string[] = React.useMemo(() => {
    if (Array.isArray(search)) return search.filter(Boolean);
    return search ? [search] : [];
  }, [search]);

  const globalFilterFn = React.useCallback<FilterFn<any>>(
    (row: Row<any>, _id, value: string) => {
      const q = text(value).trim().toLowerCase();
      if (!q) return true;
      const values = searchKeys.length
        ? searchKeys.map((k) => row.original?.[k])
        : Object.values(row.original ?? {});
      return values.some((v) => text(v).toLowerCase().includes(q));
    },
    [searchKeys],
  );

  const table = useReactTable({
    data: rows,
    columns: tableColumns,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onGlobalFilterChange: setGlobalFilter,
    globalFilterFn,
    getColumnCanGlobalFilter: () => true,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    onColumnVisibilityChange: setColumnVisibility,
    autoResetPageIndex: true,
    state: { sorting: sortState, columnFilters, columnVisibility, globalFilter },
    initialState: { pagination: { pageSize } },
  });

  const placeholder = React.useMemo(() => {
    if (searchPlaceholder) return searchPlaceholder;
    const labels = searchKeys
      .map((k) => {
        const col = table.getAllLeafColumns().find((c) => c.id === k);
        return col ? labelOf(col) : null;
      })
      .filter(Boolean) as string[];
    return labels.length ? `Search ${labels.join(", ").toLowerCase()}…` : "Search…";
  }, [searchPlaceholder, searchKeys, table]);

  const facetOptions = (f: DataTableFacet) =>
    f.options ??
    [...new Set(rows.map((r: any) => text(r?.[f.column])).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b))
      .map((v) => ({ label: v, value: v }));

  const filtering = globalFilter.trim() !== "" || columnFilters.length > 0;
  const resetFilters = () => {
    setGlobalFilter("");
    setColumnFilters([]);
  };

  const visibleColumns = table.getVisibleLeafColumns().length || 1;
  const { pageIndex, pageSize: size } = table.getState().pagination;
  const total = table.getFilteredRowModel().rows.length;
  const pageCount = table.getPageCount();
  const from = total ? pageIndex * size + 1 : 0;
  const to = Math.min(total, (pageIndex + 1) * size);
  const pageSizes = [...new Set([...PAGE_SIZES, pageSize])].sort((a, b) => a - b);

  let body: React.ReactNode;
  if (isLoading) {
    body = Array.from({ length: Math.min(size, 5) }, (_, i) => (
      <TableRow key={`sk-${i}`} className="hover:bg-transparent">
        {table.getVisibleLeafColumns().map((c, j) => (
          <TableCell key={c.id} className="px-3 py-3">
            <div
              className="h-3 animate-pulse rounded-full bg-muted"
              style={{ width: `${40 + ((i * 7 + j * 13) % 50)}%` }}
            />
          </TableCell>
        ))}
      </TableRow>
    ));
  } else if (error) {
    body = (
      <TableRow className="hover:bg-transparent">
        <TableCell colSpan={visibleColumns} className="p-4">
          <div
            role="alert"
            className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-red-800"
          >
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
            <div className="flex-1">
              <div className="font-semibold">Couldn’t load {itemLabel}</div>
              <div className="mt-0.5 text-sm">
                The server didn’t respond. Check your connection and try again.
              </div>
            </div>
            {onRetry && (
              <Button
                variant="outline"
                size="sm"
                onClick={onRetry}
                className="border-red-200 bg-white text-red-800 hover:bg-red-100"
              >
                <RotateCw className="h-4 w-4" /> Retry
              </Button>
            )}
          </div>
        </TableCell>
      </TableRow>
    );
  } else if (table.getRowModel().rows.length) {
    body = table.getRowModel().rows.map((row) => (
      <TableRow
        key={row.id}
        className={cn("group hover:bg-muted", onRowClick && "cursor-pointer")}
        tabIndex={onRowClick ? 0 : undefined}
        onClick={
          onRowClick
            ? (e) => {
                if (!isInteractive(e.target)) onRowClick(row.original);
              }
            : undefined
        }
        onKeyDown={
          onRowClick
            ? (e) => {
                if (e.key === "Enter" && e.target === e.currentTarget) onRowClick(row.original);
              }
            : undefined
        }
      >
        {row.getVisibleCells().map((cell) => {
          const def = cell.column.columnDef as ExtendedColumnDef<any>;
          return (
            <TableCell
              key={cell.id}
              className={cn(
                "px-3 py-2.5",
                def.align === "right" && "text-right tabular-nums",
                def.sticky === "right" && "px-1.5",
                stickyClass(def, "body"),
              )}
            >
              {flexRender(cell.column.columnDef.cell, cell.getContext())}
            </TableCell>
          );
        })}
      </TableRow>
    ));
  } else {
    body = (
      <TableRow className="hover:bg-transparent">
        <TableCell colSpan={visibleColumns} className="px-4 py-10 text-center">
          <div className="flex flex-col items-center gap-2">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-muted text-primary">
              <Inbox className="h-5 w-5" />
            </span>
            <div className="font-semibold">
              {filtering ? `No ${itemLabel} match these filters` : emptyTitle}
            </div>
            {(filtering || emptyDescription) && (
              <div className="text-sm text-muted-foreground">
                {filtering ? "Try another search, or clear the filters." : emptyDescription}
              </div>
            )}
            <div className="mt-1 flex gap-2">
              {filtering && (
                <Button variant="outline" size="sm" onClick={resetFilters}>
                  Clear filters
                </Button>
              )}
              {emptyAction}
            </div>
          </div>
        </TableCell>
      </TableRow>
    );
  }

  return (
    <div className="w-full min-w-0">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2 pb-4">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            type="search"
            aria-label={placeholder}
            placeholder={placeholder}
            value={globalFilter}
            onChange={(e) => setGlobalFilter(e.target.value)}
            className="h-9 pl-8"
          />
        </div>
        {facets.map((f) => {
          const column = table.getColumn(f.column);
          return column ? (
            <FacetFilter key={f.column} column={column} title={f.title} options={facetOptions(f)} />
          ) : null;
        })}
        {filtering && (
          <Button variant="ghost" size="sm" className="h-9 text-muted-foreground" onClick={resetFilters}>
            Reset
          </Button>
        )}
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="ml-auto h-9">
              <SlidersHorizontal className="h-4 w-4" /> Columns <ChevronDown className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="max-h-80 overflow-y-auto">
            {table
              .getAllColumns()
              .filter((column) => column.getCanHide())
              .map((column) => (
                <DropdownMenuCheckboxItem
                  key={column.id}
                  checked={column.getIsVisible()}
                  onSelect={(e) => e.preventDefault()}
                  onCheckedChange={(value) => column.toggleVisibility(!!value)}
                >
                  {labelOf(column)}
                </DropdownMenuCheckboxItem>
              ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-lg border">
        <Table className="border-separate border-spacing-0 [&_td]:border-b [&_th]:border-b [&_tr:last-child_td]:border-b-0 [&_tr]:border-0">
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id} className="hover:bg-transparent">
                {headerGroup.headers.map((header) => {
                  const def = header.column.columnDef as ExtendedColumnDef<any>;
                  const sortable = header.column.getCanSort() && !!def.label;
                  const sorted = header.column.getIsSorted();
                  return (
                    <TableHead
                      key={header.id}
                      aria-sort={
                        sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : undefined
                      }
                      className={cn(
                        "h-10 whitespace-nowrap bg-muted px-3 text-xs font-semibold",
                        def.align === "right" && "text-right",
                        stickyClass(def, "head"),
                      )}
                    >
                      {header.isPlaceholder ? null : sortable ? (
                        <SortableHeader column={header.column} />
                      ) : def.sticky === "right" ? (
                        <span className="sr-only">{def.label ?? "Actions"}</span>
                      ) : (
                        flexRender(header.column.columnDef.header, header.getContext())
                      )}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>{body}</TableBody>
        </Table>
      </div>

      {/* Footer */}
      <div className="flex flex-wrap items-center justify-between gap-4 pt-4">
        <span className="text-sm text-muted-foreground">
          {isLoading ? (
            <span role="status">Loading {itemLabel}…</span>
          ) : (
            <>
              Showing{" "}
              <b className="font-semibold text-foreground">
                {from}–{to}
              </b>{" "}
              of <b className="font-semibold text-foreground">{total}</b> {itemLabel}
            </>
          )}
        </span>
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            Rows per page
            <select
              value={size}
              onChange={(e) => table.setPageSize(Number(e.target.value))}
              className="h-8 rounded-md border bg-background px-2 text-sm text-foreground"
            >
              {pageSizes.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <nav aria-label="Pagination" className="flex items-center gap-1.5">
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8"
              aria-label="Previous page"
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage()}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            {pageList(pageIndex, Math.max(pageCount, 1)).map((p, i) =>
              p === "…" ? (
                <span key={`gap-${i}`} className="px-1 text-sm text-muted-foreground">
                  …
                </span>
              ) : (
                <Button
                  key={p}
                  variant={p === pageIndex ? "default" : "outline"}
                  size="sm"
                  className="h-8 min-w-8 px-2"
                  aria-current={p === pageIndex ? "page" : undefined}
                  onClick={() => table.setPageIndex(p)}
                >
                  {p + 1}
                </Button>
              ),
            )}
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8"
              aria-label="Next page"
              onClick={() => table.nextPage()}
              disabled={!table.getCanNextPage()}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </nav>
        </div>
      </div>
    </div>
  );
}
