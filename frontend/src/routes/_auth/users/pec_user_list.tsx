import { createFileRoute } from "@tanstack/react-router";
import { UserProfileTable } from "@/components/UserProfileTable";

// PEC staff accounts (Engineer and Service roles).
const PECUserTable = () => <UserProfileTable role="Member" title="PEC Members" />;

export const Route = createFileRoute("/_auth/users/pec_user_list")({
  component: PECUserTable,
});
