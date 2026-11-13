import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";

import { AppShell } from "@/components/app-shell";
import { EligibilityBadge } from "@/components/eligibility-card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { evaluateEligibility } from "@/lib/eligibility";
import { profileCompletion } from "@/lib/profile";
import { currentUserQuery, requireStudent, scholarshipsQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/dashboard")({
  beforeLoad: ({ context }) => requireStudent(context.queryClient),
  loader: ({ context }) => context.queryClient.ensureQueryData(scholarshipsQuery),
  head: () => ({
    meta: [
      { title: "Dashboard — ADSSU Scholarship Match" },
      { name: "description", content: "Your scholarship matches and profile progress." },
      { property: "og:title", content: "Dashboard — ADSSU Scholarship Match" },
      { property: "og:description", content: "Your scholarship matches and profile progress." },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const { data: me } = useSuspenseQuery(currentUserQuery);
  const { data: scholarships } = useSuspenseQuery(scholarshipsQuery);
  const profile = me?.profile ?? null;
  const completion = profileCompletion(profile);
  const results = scholarships.map((s) => ({
    s,
    r: evaluateEligibility(profile ? { ...profile, gwa: profile.gwa == null ? null : Number(profile.gwa) } : null, { ...s, min_gwa: s.min_gwa == null ? null : Number(s.min_gwa) }),
  }));
  const eligible = results.filter((x) => x.r.status === "eligible").length;
  const almost = results.filter((x) => x.r.status === "almost").length;
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = results.filter((x) => x.s.deadline >= today).slice(0, 4);

  return (
    <AppShell title={`Hi, ${profile?.full_name?.split(" ")[0] || "there"}!`} subtitle="Here's your scholarship overview.">
      <div className="grid gap-4 md:grid-cols-3">
        <div className="card-surface p-5">
          <p className="text-sm font-medium text-muted-foreground">Profile completion</p>
          <p className="mt-1 font-display text-3xl font-semibold text-primary-deep">{completion.percent}%</p>
          <Progress value={completion.percent} className="mt-3 h-2" />
          {completion.missing.length > 0 && <p className="mt-2 text-xs text-muted-foreground">Missing: {completion.missing.join(", ")}</p>}
          <Button asChild size="sm" variant="outline" className="mt-4"><Link to="/profile">Edit profile</Link></Button>
        </div>
        <div className="card-surface p-5">
          <p className="text-sm font-medium text-muted-foreground">Eligible scholarships</p>
          <p className="mt-1 font-display text-3xl font-semibold text-success">{eligible}</p>
          <p className="mt-2 text-xs text-muted-foreground">{almost} more where you're almost eligible</p>
          <Button asChild size="sm" className="mt-4"><Link to="/scholarships">See matches</Link></Button>
        </div>
        <div className="card-surface p-5">
          <p className="text-sm font-medium text-muted-foreground">Upcoming deadlines</p>
          <ul className="mt-3 space-y-2.5">
            {upcoming.map(({ s, r }) => (
              <li key={s.id} className="flex items-center justify-between gap-2 text-sm">
                <span className="min-w-0">
                  <span className="block truncate font-medium">{s.name}</span>
                  <span className="text-xs text-muted-foreground">{new Date(s.deadline).toLocaleDateString("en-PH", { month: "short", day: "numeric" })}</span>
                </span>
                <EligibilityBadge status={r.status} />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </AppShell>
  );
}
