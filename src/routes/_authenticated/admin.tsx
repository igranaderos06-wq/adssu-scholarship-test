import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";

import { AppShell } from "@/components/app-shell";
import { requireAdmin, scholarshipsQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/admin")({
  beforeLoad: ({ context }) => requireAdmin(context.queryClient),
  loader: ({ context }) => context.queryClient.ensureQueryData(scholarshipsQuery),
  head: () => ({
    meta: [
      { title: "Admin — ADSSU Scholarship Match" },
      { name: "description", content: "Scholarship administration overview." },
      { property: "og:title", content: "Admin — ADSSU Scholarship Match" },
      { property: "og:description", content: "Scholarship administration overview." },
    ],
  }),
  component: AdminPage,
});

function AdminPage() {
  const { data: scholarships } = useSuspenseQuery(scholarshipsQuery);
  return (
    <AppShell title="Admin overview" subtitle="Scholarships currently in the system.">
      <div className="card-surface divide-y">
        {scholarships.map((s) => (
          <div key={s.id} className="flex items-center justify-between gap-3 p-4 text-sm">
            <div>
              <p className="font-semibold text-primary-deep">{s.name}</p>
              <p className="text-xs text-muted-foreground">{s.provider}</p>
            </div>
            <div className="text-right text-xs text-muted-foreground">
              <p>{s.slots} slots</p>
              <p>Due {s.deadline}</p>
            </div>
          </div>
        ))}
      </div>
    </AppShell>
  );
}
