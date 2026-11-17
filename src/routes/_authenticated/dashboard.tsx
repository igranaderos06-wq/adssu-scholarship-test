import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { EligibilityBadge } from "@/components/eligibility-card";
import { ProfileProgress } from "@/components/profile-progress";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { APPLICATION_STATUS_BADGE, APPLICATION_STATUS_LABEL, type ApplicationStatus } from "@/lib/applications";
import { formatDate, todayISO } from "@/lib/constants";
import { matchScholarship } from "@/lib/eligibility";
import { profileCompletion } from "@/lib/profile";
import { currentUserQuery, myApplicationsQuery, requireStudent, scholarshipsQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/dashboard")({
  beforeLoad: ({ context }) => requireStudent(context.queryClient),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(scholarshipsQuery),
      context.queryClient.ensureQueryData(myApplicationsQuery),
    ]),
  head: () => ({
    meta: [
      { title: "Dashboard — ADSSU Scholarship Match" },
      { name: "description", content: "Your scholarship matches, applications, and profile progress." },
      { property: "og:title", content: "Dashboard — ADSSU Scholarship Match" },
      { property: "og:description", content: "Your scholarship matches, applications, and profile progress." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Dashboard,
});

const SUMMARY_STATUSES: ApplicationStatus[] = ["draft", "submitted", "under_review", "needs_revision", "approved", "rejected"];

function Dashboard() {
  const { data: me } = useSuspenseQuery(currentUserQuery);
  const { data: scholarships } = useSuspenseQuery(scholarshipsQuery);
  const { data: applications } = useSuspenseQuery(myApplicationsQuery);
  const profile = me?.profile ?? null;
  const completion = profileCompletion(profile);
  const results = scholarships.map((s) => ({ s, r: matchScholarship(profile, s) }));
  const eligible = results.filter((x) => x.r.status === "eligible").length;
  const almost = results.filter((x) => x.r.status === "almost").length;
  const today = todayISO();
  const upcoming = results.filter((x) => x.s.deadline >= today).slice(0, 4);
  const counts = SUMMARY_STATUSES.map((status) => ({
    status,
    count: applications.filter((a) => a.status === status).length,
  })).filter((c) => c.count > 0);

  return (
    <AppShell title={`Hi, ${profile?.full_name?.split(" ")[0] || "there"}!`} subtitle="Here's your scholarship overview.">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <ProfileProgress completion={completion} />
        <div className="card-surface p-5">
          <p className="text-sm font-medium text-muted-foreground">Eligible scholarships</p>
          <p className="mt-1 font-display text-3xl font-semibold text-success">{eligible}</p>
          <p className="mt-2 text-xs text-muted-foreground">{almost} more where you're almost eligible</p>
          <Button asChild size="sm" className="mt-4"><Link to="/scholarships">See matches</Link></Button>
        </div>
        <div className="card-surface p-5">
          <p className="text-sm font-medium text-muted-foreground">My applications</p>
          <p className="mt-1 font-display text-3xl font-semibold text-primary-deep">{applications.length}</p>
          {counts.length === 0 ? (
            <p className="mt-2 text-xs text-muted-foreground">You haven't started an application yet.</p>
          ) : (
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {counts.map((c) => (
                <li key={c.status}>
                  <Badge variant={APPLICATION_STATUS_BADGE[c.status]}>{c.count} {APPLICATION_STATUS_LABEL[c.status]}</Badge>
                </li>
              ))}
            </ul>
          )}
          <Button asChild size="sm" variant="outline" className="mt-4">
            <Link to="/applications">View applications <ArrowRight /></Link>
          </Button>
        </div>
        <div className="card-surface p-5">
          <p className="text-sm font-medium text-muted-foreground">Upcoming deadlines</p>
          {upcoming.length === 0 ? (
            <p className="mt-3 text-xs text-muted-foreground">No open scholarship deadlines right now.</p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {upcoming.map(({ s, r }) => (
                <li key={s.id}>
                  <Link to="/scholarships/$id" params={{ id: s.id }} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 text-sm">
                    <span className="min-w-0">
                      <span className="block truncate font-medium hover:underline">{s.name}</span>
                      <span className="text-xs text-muted-foreground">{formatDate(s.deadline)}</span>
                    </span>
                    <EligibilityBadge status={r.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </AppShell>
  );
}
