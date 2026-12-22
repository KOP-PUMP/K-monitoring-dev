import { Link } from "@tanstack/react-router";
import { ArrowUpDown } from "lucide-react";
import { DataTable } from "@/components/table/DataTable";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useGetUserProfile } from "@/hook/users/users";
import { ExtendedColumnDef } from "@/types/table";

/** One row of GET /users/profile (backend/users/api.py). */
export interface UserProfileRow {
  user_email: string;
  user_role: string;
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

const sortableColumn = (
  key: keyof UserProfileRow,
  label: string,
): ExtendedColumnDef<UserProfileRow> => ({
  accessorKey: key,
  label,
  header: ({ column }) => (
    <Button
      variant="ghost"
      onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
    >
      {label}
      <ArrowUpDown className="pl-2" />
    </Button>
  ),
  cell: ({ row }) => <div className="pl-4">{row.getValue(key) ?? "-"}</div>,
});

const dateColumn = (
  key: "created_at" | "updated_at",
  label: string,
): ExtendedColumnDef<UserProfileRow> => ({
  ...sortableColumn(key, label),
  cell: ({ row }) => {
    const value = row.getValue(key) as string | null;
    return (
      <div className="pl-4">
        {value ? new Date(value).toLocaleString("en-GB") : "-"}
      </div>
    );
  },
});

/**
 * Users list for one role group, from GET /users/profile.
 * "Member" = PEC staff (Engineer + Service), "Customer" = customer accounts.
 */
export function UserProfileTable({
  role,
  title,
}: {
  role: "Member" | "Customer";
  title: string;
}) {
  const { data: users, isLoading, isError } = useGetUserProfile(role);

  const columns: ExtendedColumnDef<UserProfileRow>[] = [
    sortableColumn("user_name", "Name"),
    sortableColumn("user_email", "Email"),
    sortableColumn("user_role", "Role"),
    role === "Member"
      ? sortableColumn("user_pec_code", "PEC Code")
      : sortableColumn("user_company_code", "Company Code"),
    sortableColumn("user_mobile", "Mobile"),
    sortableColumn("user_tel", "Telephone"),
    dateColumn("created_at", "Created at"),
    sortableColumn("created_by", "Created by"),
    dateColumn("updated_at", "Updated at"),
    sortableColumn("updated_by", "Updated by"),
  ];

  return (
    <div className="flex-1 space-y-4 p-8 pt-6 ">
      <div className="flex items-center justify-between">
        <h2 className="text-3xl font-bold tracking-tight">{title}</h2>
        <div className="flex items-center space-x-2">
          <Link to="/users/create_user">
            <Button>Create User</Button>
          </Link>
        </div>
      </div>
      <Card className="px-6 w-full max-w-full overflow-x-hidden">
        {isLoading ? (
          <div className="py-6 text-sm text-muted-foreground">Loading...</div>
        ) : isError || !Array.isArray(users) ? (
          <div className="py-6 text-sm text-destructive">
            Could not load users.
          </div>
        ) : (
          <DataTable
            data={users}
            columns={columns}
            search={["user_name", "user_email"]}
          />
        )}
      </Card>
    </div>
  );
}
