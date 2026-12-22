import * as React from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpDown, Ban, MoreHorizontal, Pencil, Plus, Power, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import { DataTable, DataTableFacet } from "@/components/table/DataTable";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useDeleteUser, useGetUserProfile, useSetUserStatus } from "@/hook/users/users";
import { getCurrentUserRole } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { ExtendedColumnDef } from "@/types/table";
import { apiErrorText } from "@/lib/apiError";

/** One row of GET /users/profile (backend/users/api.py). */
export interface UserProfileRow {
  id: string;
  user_username: string;
  user_email: string;
  user_role: string;
  is_active: boolean;
  user_mobile?: string | null;
  user_tel?: string | null;
  user_name?: string | null;
  user_pec_code?: string | null;
  user_company_code?: string | null;
  created_by?: string | null;
  created_at?: string | null;
  updated_by?: string | null;
  updated_at?: string | null;
}

type Row = UserProfileRow & { status: "Active" | "Inactive" };

const sortHeader = (label: string) =>
  function Header({ column }: { column: { toggleSorting: (desc: boolean) => void; getIsSorted: () => false | "asc" | "desc" } }) {
    return (
      <Button variant="ghost" className="-ml-3" onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}>
        {label}
        <ArrowUpDown className="pl-2" />
      </Button>
    );
  };

const textColumn = (key: keyof Row, label: string): ExtendedColumnDef<Row> => ({
  accessorKey: key,
  label,
  header: sortHeader(label),
  cell: ({ row }) => <div>{(row.getValue(key) as string) || "-"}</div>,
});

const dateColumn = (key: "created_at" | "updated_at", label: string): ExtendedColumnDef<Row> => ({
  ...textColumn(key, label),
  cell: ({ row }) => {
    const value = row.getValue(key) as string | null;
    return <div>{value ? new Date(value).toLocaleString("en-GB") : "-"}</div>;
  },
});

const ROLE_TONE: Record<string, string> = {
  Admin: "bg-violet-100 text-violet-700",
  Sales: "bg-sky-100 text-sky-700",
};

export function UserStatusBadge({ active }: { active: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold",
        active ? "bg-green-100 text-green-700" : "bg-slate-100 text-slate-600",
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", active ? "bg-green-600" : "bg-slate-400")} />
      {active ? "Active" : "Inactive"}
    </span>
  );
}

export function UserRoleBadge({ role }: { role: string }) {
  return (
    <span className={cn("rounded-md px-2 py-0.5 text-xs font-semibold", ROLE_TONE[role] ?? "bg-slate-100 text-slate-700")}>
      {role}
    </span>
  );
}

const STATUS_FACET: DataTableFacet = {
  column: "status",
  title: "Status",
  options: [
    { value: "Active", label: "Active" },
    { value: "Inactive", label: "Inactive" },
  ],
};

/**
 * Users list for one role group, from GET /users/profile.
 * "Member" = PEC staff (every role except Customer), "Customer" = customer accounts.
 * Admins get a ⋯ menu per row: Edit, and Deactivate / Activate.
 */
export function UserProfileTable({ role, title }: { role: "Member" | "Customer"; title: string }) {
  const query = useGetUserProfile(role);
  const statusMutation = useSetUserStatus();
  const isAdmin = getCurrentUserRole() === "Admin";
  const editPath = role === "Member" ? "/users/pec_user_edit" : "/users/customer_user_edit";
  const [confirm, setConfirm] = React.useState<Row | null>(null);
  const deleteMutation = useDeleteUser();
  const [toDelete, setToDelete] = React.useState<Row | null>(null);
  const [typed, setTyped] = React.useState("");
  const deleteName = toDelete?.user_username || toDelete?.user_email || "";

  const removeUser = async () => {
    const u = toDelete;
    if (!u) return;
    try {
      await deleteMutation.mutateAsync(u.id);
      toast.success(`${deleteName} deleted`);
      setToDelete(null);
    } catch (error) {
      toast.error(apiErrorText(error, `Couldn't delete ${deleteName}.`));
    }
  };

  const rows: Row[] = React.useMemo(
    () =>
      (Array.isArray(query.data) ? (query.data as UserProfileRow[]) : []).map((u) => ({
        ...u,
        status: u.is_active ? "Active" : "Inactive",
      })),
    [query.data],
  );

  const changeStatus = React.useCallback(
    async (user: Row, is_active: boolean, undo = false) => {
      const who = user.user_username || user.user_email;
      try {
        await statusMutation.mutateAsync({ id: user.id, is_active });
      } catch (error) {
        toast.error(apiErrorText(error, `Couldn't change ${who}'s status.`));
        return;
      }
      if (undo) {
        toast.success(`${who} is ${is_active ? "active" : "inactive"} again`);
        return;
      }
      toast(
        (t) => (
          <span className="flex items-center gap-3 text-sm">
            {who} {is_active ? "activated" : "deactivated"}
            <button
              type="button"
              className="font-semibold text-primary underline-offset-2 hover:underline"
              onClick={() => {
                toast.dismiss(t.id);
                changeStatus(user, !is_active, true);
              }}
            >
              Undo
            </button>
          </span>
        ),
        { icon: "✓", duration: 6000 },
      );
    },
    [statusMutation],
  );

  const columns = React.useMemo(() => {
    const cols: ExtendedColumnDef<Row>[] = [
      {
        accessorKey: "user_name",
        label: "Name",
        header: sortHeader("Name"),
        cell: ({ row }) => (
          <div className="min-w-0">
            <div className={cn("font-semibold", !row.original.is_active && "text-muted-foreground")}>
              {row.original.user_name || row.original.user_username || "-"}
            </div>
            <div className="font-mono text-xs text-muted-foreground">{row.original.user_username}</div>
          </div>
        ),
      },
      textColumn("user_email", "Email"),
      {
        accessorKey: "user_role",
        label: "Role",
        header: sortHeader("Role"),
        cell: ({ row }) => <UserRoleBadge role={row.original.user_role} />,
      },
      role === "Member" ? textColumn("user_pec_code", "PEC code") : textColumn("user_company_code", "Company code"),
      textColumn("user_mobile", "Mobile"),
      textColumn("user_tel", "Telephone"),
      {
        accessorKey: "status",
        label: "Status",
        header: sortHeader("Status"),
        cell: ({ row }) => <UserStatusBadge active={row.original.is_active} />,
      },
      dateColumn("created_at", "Created at"),
      textColumn("created_by", "Created by"),
      dateColumn("updated_at", "Updated at"),
      textColumn("updated_by", "Updated by"),
    ];
    if (isAdmin) {
      cols.push({
        id: "actions",
        label: "Actions",
        enableHiding: false,
        enableSorting: false,
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => {
          const u = row.original;
          const who = u.user_username || u.user_email;
          return (
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Actions for ${who}`}>
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                <DropdownMenuItem asChild>
                  <Link to={editPath} search={{ id: u.id }} className="flex items-center gap-2">
                    <Pencil className="h-4 w-4" /> Edit
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                {u.is_active ? (
                  <DropdownMenuItem className="gap-2 text-destructive focus:text-destructive" onSelect={() => setConfirm(u)}>
                    <Ban className="h-4 w-4" /> Deactivate
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem className="gap-2 text-green-700 focus:text-green-700" onSelect={() => changeStatus(u, true)}>
                    <Power className="h-4 w-4" /> Activate
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="gap-2 text-destructive focus:text-destructive"
                  onSelect={() => {
                    setTyped("");
                    setToDelete(u);
                  }}
                >
                  <Trash2 className="h-4 w-4" /> Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          );
        },
      });
    }
    return cols;
  }, [role, isAdmin, editPath, changeStatus]);

  return (
    <div className="flex-1 space-y-4 p-8 pt-6">
      <div className="flex items-center justify-between">
        <h2 className="text-3xl font-bold tracking-tight">{title}</h2>
        <Link to="/users/create_user">
          <Button className="gap-1.5">
            <Plus className="h-4 w-4" /> Create user
          </Button>
        </Link>
      </div>
      <Card className="w-full max-w-full overflow-x-hidden p-6">
        <DataTable
          data={rows}
          columns={columns}
          search={["user_name", "user_username", "user_email"]}
          searchPlaceholder="Search name, username, email…"
          facets={[STATUS_FACET]}
          itemLabel="users"
          isLoading={query.isLoading}
          error={query.error}
          onRetry={() => query.refetch()}
          emptyTitle="No users yet"
          emptyDescription="Create the first user to get started."
        />
      </Card>

      <AlertDialog open={!!confirm} onOpenChange={(open) => !open && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Deactivate {confirm?.user_username || confirm?.user_email}?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2 text-sm">
                <p className="text-foreground">
                  {[confirm?.user_name, confirm?.user_email].filter(Boolean).join(" · ")}
                </p>
                <ul className="list-disc space-y-1 pl-5">
                  <li>They can’t sign in, and are stopped on their next click.</li>
                  <li>Their reports and history stay as they are.</li>
                  <li>You can activate them again at any time.</li>
                </ul>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <Button
              variant="destructive"
              className="gap-1.5"
              disabled={statusMutation.isPending}
              onClick={async () => {
                const u = confirm;
                setConfirm(null);
                if (u) await changeStatus(u, false);
              }}
            >
              <Ban className="h-4 w-4" /> Deactivate
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!toDelete} onOpenChange={(open) => !open && !deleteMutation.isPending && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {deleteName}?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3 text-sm">
                <p className="text-foreground">
                  {[toDelete?.user_name, toDelete?.user_email].filter(Boolean).join(" · ")}
                </p>
                <ul className="list-disc space-y-1 pl-5">
                  <li>The account and its profile are removed for good. This can’t be undone.</li>
                  <li>Pumps, reports and other records stay. Who created them is kept as text.</li>
                  <li>
                    To only stop them signing in, use <span className="font-semibold text-foreground">Deactivate</span> instead.
                  </li>
                </ul>
                <label className="block space-y-1.5 pt-1">
                  <span className="text-foreground">
                    Type <span className="font-mono font-semibold">{deleteName}</span> to confirm
                  </span>
                  <input
                    value={typed}
                    onChange={(e) => setTyped(e.target.value)}
                    autoComplete="off"
                    className="h-9 w-full rounded-md border border-slate-300 bg-background px-3 text-sm text-foreground shadow-sm outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/25"
                  />
                </label>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMutation.isPending}>Cancel</AlertDialogCancel>
            <Button
              variant="destructive"
              className="gap-1.5"
              disabled={typed.trim() !== deleteName || deleteMutation.isPending}
              onClick={removeUser}
            >
              <Trash2 className="h-4 w-4" /> {deleteMutation.isPending ? "Deleting…" : "Delete user"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
