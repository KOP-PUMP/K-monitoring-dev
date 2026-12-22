import { createFileRoute } from "@tanstack/react-router";
import { UserProfileTable } from "@/components/UserProfileTable";

// Customer-role user accounts.
const CustomerUserTable = () => (
  <UserProfileTable role="Customer" title="Customer Users" />
);

export const Route = createFileRoute("/_auth/users/customer_list")({
  component: CustomerUserTable,
});
