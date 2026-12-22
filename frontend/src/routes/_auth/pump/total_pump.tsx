import * as React from "react";
import { PumpPhoto } from "@/components/pump/PumpPhoto";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { DataTable, DataTableFacet } from "@/components/table/DataTable";
import { PumpStatusBadge, pumpStatusTone } from "@/components/table/PumpStatusBadge";
import { useGetPumpDetail, useGetDashboardStats, useDeletePump } from "@/hook/pump/pump";
import {
  GearIcon,
  PersonIcon,
  ClockIcon,
  FileTextIcon,
} from "@radix-ui/react-icons";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { MoreHorizontal } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";

import { ExtendedColumnDef } from "@/types/table";

/** Fields of GET /pump/pump_detail used by this table. */
type PumpRow = {
  pump_id: number | string;
  pump_image?: string | null;
  pump_code_name?: string | null;
  tag_no?: string | null;
  pump_status?: string | null;
  pump_speed?: string | null;
  design_impeller_dia?: string | null;
  pump_type_name?: string | null;
  pump_design?: string | null;
  company_code?: string | null;
  doc_customer?: string | null;
  company_name_en?: string | null;
  company_name_th?: string | null;
  location?: string | null;
  province?: string | null;
  sales_area?: string | null;
};

const STATUS_VALUES = [
  "Good condition",
  "Acceptable for long term operation",
  "Acceptable only for short term operation",
  "Vibration causes damage",
  "New add",
];

const dash = (v?: string | number | null) =>
  v === null || v === undefined || v === "" ? "—" : String(v);

function TwoLine({ main, sub, width = "max-w-[220px]" }: { main?: string | null; sub?: string | null; width?: string }) {
  return (
    <div className={width}>
      <div className="truncate font-semibold" title={main ?? undefined}>
        {dash(main)}
      </div>
      {sub && (
        <div className="truncate text-xs text-muted-foreground" title={sub}>
          {sub}
        </div>
      )}
    </div>
  );
}

function Truncate({ value, width }: { value?: string | null; width: string }) {
  return (
    <div className={`truncate ${width}`} title={value ?? undefined}>
      {dash(value)}
    </div>
  );
}

function TotalPump() {
  const navigate = useNavigate();
  const pumpQuery = useGetPumpDetail("");
  const { data: dashboardStats } = useGetDashboardStats();
  const deleteMutation = useDeletePump();
  const [toDelete, setToDelete] = React.useState<PumpRow | null>(null);

  const openPump = React.useCallback(
    (row: PumpRow) =>
      navigate({ to: "/pump/pump_detail", search: { id: String(row.pump_id) } }),
    [navigate],
  );

  const columns: ExtendedColumnDef<PumpRow>[] = React.useMemo(
    () => [
      {
        accessorKey: "pump_code_name",
        label: "Pump",
        sticky: "left",
        enableHiding: false,
        cell: ({ row }) => (
          <TwoLine
            main={row.original.pump_code_name}
            sub={row.original.tag_no ? `Tag ${row.original.tag_no}` : null}
            width="max-w-[206px]"
          />
        ),
      },
      {
        id: "pump_image",
        label: "Image",
        enableSorting: false,
        cell: ({ row }) => (
          <PumpPhoto
            size="thumb"
            src={row.original.pump_image}
            alt={`Photo of ${row.original.pump_code_name ?? "pump"}`}
            className="h-12 w-16 rounded-md border border-border/60"
          />
        ),
      },
      {
        accessorKey: "pump_status",
        label: "Status",
        cell: ({ row }) => <PumpStatusBadge status={row.original.pump_status} />,
      },
      {
        accessorKey: "pump_speed",
        label: "Speed (rpm)",
        align: "right",
        sortingFn: "alphanumeric",
        cell: ({ row }) => {
          const n = Number(row.original.pump_speed);
          return row.original.pump_speed && !Number.isNaN(n) ? n.toLocaleString() : dash(row.original.pump_speed);
        },
      },
      {
        accessorKey: "design_impeller_dia",
        label: "Impeller Ø (mm)",
        align: "right",
        sortingFn: "alphanumeric",
        cell: ({ row }) => dash(row.original.design_impeller_dia),
      },
      {
        accessorKey: "pump_type_name",
        label: "Pump type",
        cell: ({ row }) => (
          <span className="text-muted-foreground">{dash(row.original.pump_type_name)}</span>
        ),
      },
      {
        accessorKey: "pump_design",
        label: "Design",
        cell: ({ row }) => <Truncate value={row.original.pump_design} width="max-w-[180px]" />,
      },
      {
        accessorKey: "company_name_en",
        label: "Company",
        cell: ({ row }) => (
          <TwoLine main={row.original.company_name_en} sub={row.original.company_name_th} />
        ),
      },
      {
        accessorKey: "company_code",
        label: "Company code",
        cell: ({ row }) => dash(row.original.company_code),
      },
      {
        accessorKey: "doc_customer",
        label: "Customer note",
        cell: ({ row }) => <Truncate value={row.original.doc_customer} width="max-w-[180px]" />,
      },
      {
        accessorKey: "location",
        label: "Location",
        cell: ({ row }) => (
          <span className="text-muted-foreground">
            <Truncate value={row.original.location} width="max-w-[140px]" />
          </span>
        ),
      },
      {
        accessorKey: "province",
        label: "Province",
        cell: ({ row }) => <span className="whitespace-nowrap">{dash(row.original.province)}</span>,
      },
      {
        accessorKey: "sales_area",
        label: "Sale area",
        cell: ({ row }) => <span className="whitespace-nowrap">{dash(row.original.sales_area)}</span>,
      },
      {
        id: "action",
        label: "Actions",
        sticky: "right",
        enableHiding: false,
        enableSorting: false,
        cell: ({ row }) => {
          const p = row.original;
          return (
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  className="h-8 w-8 p-0"
                  aria-label={`Row actions for ${p.pump_code_name ?? "pump"}`}
                >
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-40">
                <DropdownMenuItem onSelect={() => openPump(p)}>View details</DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/analytic/report" search={{ id: String(p.pump_id) }}>
                    Reports
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  onSelect={() => setToDelete(p)}
                >
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          );
        },
      },
    ],
    [openPump],
  );

  const facets: DataTableFacet[] = React.useMemo(
    () => [
      {
        column: "pump_status",
        title: "Status",
        options: STATUS_VALUES.map((v) => ({ value: v, label: pumpStatusTone(v).label })),
      },
      { column: "province", title: "Province" },
      { column: "sales_area", title: "Sale area" },
    ],
    [],
  );

  const confirmDelete = () => {
    if (!toDelete) return;
    deleteMutation.mutate(String(toDelete.pump_id), {
      onSettled: () => setToDelete(null),
    });
  };

  return (
    <div className="w-full space-y-4 p-0 md:p-8 md:pt-6">
      <div className="flex items-center justify-between">
        <h2 className="text-3xl font-bold tracking-tight">Total Pumps</h2>
        <div className="flex items-center space-x-2">
          <Link to="/pump/detail">
            <Button>Add Pump</Button>
          </Link>
        </div>
      </div>
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Pumps</CardTitle>
            <GearIcon />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {dashboardStats?.active_pumps ?? "-"}
            </div>
            <p className="text-xs text-muted-foreground">
              Good condition / Acceptable for long term use
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Customer Count
            </CardTitle>
            <PersonIcon />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {dashboardStats?.customer_count ?? "-"}
            </div>
            <p className="text-xs text-muted-foreground">Customer role users</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Requiring Maintenance
            </CardTitle>
            <ClockIcon />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {dashboardStats?.requiring_maintenance ?? "-"}
            </div>
            <p className="text-xs text-muted-foreground">Vibration causes damage</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Pumps Needing Recheck
            </CardTitle>
            <FileTextIcon />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {dashboardStats?.needing_recheck ?? "-"}
            </div>
            <p className="text-xs text-muted-foreground">
              Acceptable for short term operation / New add
            </p>
          </CardContent>
        </Card>
      </div>

      <Card className="w-full min-w-0 p-5">
        <DataTable
          data={pumpQuery.data}
          columns={columns}
          search={["pump_code_name", "tag_no", "company_name_en", "company_name_th", "company_code"]}
          searchPlaceholder="Search pump, tag or company…"
          facets={facets}
          hiddenColumns={["company_code", "doc_customer"]}
          itemLabel="pumps"
          pageSize={10}
          isLoading={pumpQuery.isLoading}
          error={pumpQuery.error}
          onRetry={() => pumpQuery.refetch()}
          emptyTitle="No pumps yet"
          emptyDescription="Add the first pump to start monitoring."
          emptyAction={
            <Link to="/pump/detail">
              <Button size="sm">Add Pump</Button>
            </Link>
          }
        />
      </Card>

      <Dialog open={!!toDelete} onOpenChange={(open) => !open && setToDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this pump?</DialogTitle>
            <DialogDescription>
              {toDelete?.pump_code_name ?? "This pump"}
              {toDelete?.tag_no ? ` (Tag ${toDelete.tag_no})` : ""} and its data will be removed.
              This can’t be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setToDelete(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={confirmDelete}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? "Deleting…" : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export const Route = createFileRoute("/_auth/pump/total_pump")({
  component: TotalPump,
});
