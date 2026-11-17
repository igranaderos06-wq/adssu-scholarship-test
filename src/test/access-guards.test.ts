import { QueryClient } from "@tanstack/react-query";
import { createRouter, isRedirect } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { currentUserQuery, requireAdmin, requireStudent } from "@/lib/queries";
import { routeTree } from "@/routeTree.gen";

function clientAs(isAdmin: boolean | null) {
  const qc = new QueryClient();
  qc.setQueryData(
    currentUserQuery.queryKey,
    isAdmin === null
      ? null
      : { user: { id: "u1", email: "a@b.c" }, profile: null, roles: isAdmin ? ["admin" as const] : [], isAdmin },
  );
  return qc;
}

async function redirectTarget(p: Promise<unknown>) {
  try {
    await p;
    return null;
  } catch (e) {
    if (isRedirect(e)) return e.options.to;
    throw e;
  }
}

describe("admin pages are for administrators only", () => {
  it("sends a student away from admin pages to their dashboard", async () => {
    expect(await redirectTarget(requireAdmin(clientAs(false)))).toBe("/dashboard");
  });

  it("sends a signed-out visitor to sign in", async () => {
    expect(await redirectTarget(requireAdmin(clientAs(null)))).toBe("/auth");
  });

  it("lets an administrator in", async () => {
    expect(await redirectTarget(requireAdmin(clientAs(true)))).toBeNull();
  });

  it("sends an administrator from student pages to the admin overview", async () => {
    expect(await redirectTarget(requireStudent(clientAs(true)))).toBe("/admin");
  });

  it("every /admin page sits under the guarded admin layout", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    const adminRoutes = Object.values(router.routesById).filter((r) => r.fullPath.startsWith("/admin"));
    expect(adminRoutes.length).toBeGreaterThan(3);
    for (const route of adminRoutes) {
      if (route.id === "/_authenticated/admin") continue;
      let parent = route.parentRoute;
      let guarded = false;
      while (parent) {
        if (parent.id === "/_authenticated/admin") guarded = true;
        parent = parent.parentRoute;
      }
      expect(guarded, route.id).toBe(true);
    }
  });
});
