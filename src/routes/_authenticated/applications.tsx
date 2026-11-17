import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { FileText } from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  APPLICATION_STATUS_BADGE,
  APPLICATION_STATUS_HINT,
  APPLICATION_STATUS_LABEL,
  isEditable,
} from "@/lib/applications";
import { formatDate } from "@/lib/constants";
import { myApplicationsQuery, requireStudent } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/applications")({
  beforeLoad: ({ context }) => requireStudent(context.queryClient),
  loader: ({ context }) => context.queryClient.ensureQueryData(myApplicationsQuery),
  head: () => ({
    meta: [
      { title: "My applications — ADSSU Scholarship Match" },
      { name: "description", content: "Track the status of your scholarship applications with a full timeline." },
      { property: "og:title", content: "My applications — ADSSU Scholarship Match" },
      { property: "og:description", content: "Track the status of your scholarship applications with a full timeline." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ApplicationsPage,
});

function ApplicationsPage() {
  const { data: apps } = useSuspenseQuery(myApplicationsQuery);

  return (
    <AppShell title="My applications" subtitle="See where each application stands.">
      {apps.length === 0 ? (
        <div className="card-surface p-8 text-center">
          <FileText className="mx-auto size-8 text-muted-foreground" />
          <p className="mt-3 text-sm text-muted-foreground">You haven't started any applications yet.</p>
          <Button asChild className="mt-4"><Link to="/scholarships">Find scholarships</Link></Button>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {apps.map((a) => {
            const history = [...(a.application_status_history ?? [])].sort((x, y) => x.created_at.localeCompare(y.created_at));
            return (
              <article key={a.id} className="card-surface flex flex-col p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="break-words text-lg font-semibold text-primary-deep">{a.scholarships?.name ?? "Scholarship"}</h2>
                    <p className="text-xs text-muted-foreground">
                      {a.scholarships?.provider} · Deadline {a.scholarships ? formatDate(a.scholarships.deadline) : "—"}
                    </p>
                  </div>
                  <Badge variant={APPLICATION_STATUS_BADGE[a.status]} className="shrink-0">{APPLICATION_STATUS_LABEL[a.status]}</Badge>
                </div>
                <p className="mt-3 text-sm text-muted-foreground">{APPLICATION_STATUS_HINT[a.status]}</p>
                {a.admin_remarks && (
                  <p className="mt-3 rounded-xl bg-warning-soft p-3 text-sm text-warning-foreground">
                    <strong>Remarks:</strong> {a.admin_remarks}
                  </p>
                )}
                <ol className="mt-4 space-y-3 border-l-2 border-border pl-4">
                  {history.map((h) => (
                    <li key={h.id} className="relative">
                      <span className="absolute -left-[23px] top-1 size-3 rounded-full border-2 border-card bg-primary" />
                      <p className="text-sm font-semibold">{APPLICATION_STATUS_LABEL[h.status]}</p>
                      <p className="text-xs text-muted-foreground">{formatDate(h.created_at, true)}</p>
                      {h.note && <p className="mt-1 text-xs">{h.note}</p>}
                    </li>
                  ))}
                </ol>
                <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t pt-3 [margin-top:1rem]">
                  <span className="text-xs text-muted-foreground">{a.application_documents?.length ?? 0} document(s) uploaded</span>
                  {a.scholarships && (
                    <Button asChild size="sm" variant={isEditable(a.status) ? "default" : "outline"}>
                      {isEditable(a.status) ? (
                        <Link to="/scholarships/$id/apply" params={{ id: a.scholarships.id }}>
                          {a.status === "needs_revision" ? "Update application" : "Continue application"}
                        </Link>
                      ) : (
                        <Link to="/scholarships/$id" params={{ id: a.scholarships.id }}>View scholarship</Link>
                      )}
                    </Button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
