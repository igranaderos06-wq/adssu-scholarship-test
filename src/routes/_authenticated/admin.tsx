import { createFileRoute, Outlet } from "@tanstack/react-router";

import { requireAdmin } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/admin")({
  beforeLoad: ({ context }) => requireAdmin(context.queryClient),
  component: AdminLayout,
});

function AdminLayout() {
  return <Outlet />;
}
