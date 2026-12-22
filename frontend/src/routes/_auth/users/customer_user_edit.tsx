import { createFileRoute } from "@tanstack/react-router";
import { UserEditPage } from "@/components/UserEditPage";

function Page() {
  const { id } = Route.useSearch();
  return <UserEditPage key={id} id={id} kind="Customer" />;
}

export const Route = createFileRoute("/_auth/users/customer_user_edit")({
  validateSearch: (search: Record<string, unknown>) => ({ id: String(search.id ?? "") }),
  component: Page,
});
