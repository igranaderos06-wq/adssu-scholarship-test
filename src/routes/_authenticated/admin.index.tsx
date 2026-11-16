import { createFileRoute, Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { ArrowRight, CheckCircle2, Clock3, FileStack, UsersRound, XCircle } from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { summarizeAdminApplications } from "@/lib/admin";
import { adminApplicationStatsQuery, requireAdmin, scholarshipsQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/admin/")({
  beforeLoad: ({ context }) => requireAdmin(context.queryClient),
  loader: ({ context }) => Promise.all([
    context.queryClient.ensureQueryData(adminApplicationStatsQuery),
    context.queryClient.ensureQueryData(scholarshipsQuery),
  ]),
  head: () => ({
    meta: [
      { title: "Admin dashboard — ADSSU Scholarship Match" },
      { name: "description", content: "Applicant totals, pending decisions, outcomes, and applications per scholarship." },
      { property: "og:title", content: "Admin dashboard — ADSSU Scholarship Match" },
      { property: "og:description", content: "Applicant totals, pending decisions, outcomes, and applications per scholarship." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  errorComponent: AdminDashboardError,
  notFoundComponent: () => <p className="p-8 text-center text-sm text-muted-foreground">Dashboard data was not found.</p>,
  component: AdminPage,
});

function AdminDashboardError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <div role="alert" className="mx-auto max-w-md p-10 text-center">
      <p className="font-semibold text-primary-deep">The dashboard could not be loaded.</p>
      <p className="mt-2 text-sm text-muted-foreground">{error instanceof Error ? error.message : "Please try again."}</p>
      <Button className="mt-4" onClick={() => { reset(); void router.invalidate(); }}>Try again</Button>
    </div>
  );
}

const chartConfig = { applications: { label: "Applications", color: "var(--primary)" } } satisfies ChartConfig;

function AdminPage() {
  const { data: applications } = useSuspenseQuery(adminApplicationStatsQuery);
  const { data: scholarships } = useSuspenseQuery(scholarshipsQuery);
  const stats = summarizeAdminApplications(applications, scholarships);

  return (
    <AppShell
      title="Admin dashboard"
      subtitle={`${stats.totalApplications} submitted application${stats.totalApplications === 1 ? "" : "s"} across ${scholarships.length} scholarships.`}
      actions={
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline"><Link to="/admin/scholarships">Manage scholarships</Link></Button>
          <Button asChild><Link to="/admin/applications">Review applications <ArrowRight /></Link></Button>
        </div>
      }
    >
      <section aria-label="Application statistics" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total applicants" value={stats.totalApplicants} detail="Unique students who applied" icon={UsersRound} />
        <StatCard label="Pending reviews" value={stats.pendingReviews} detail="Submitted or under review" icon={Clock3} tone="gold" />
        <StatCard label="Approved" value={stats.approved} detail="Approved applications" icon={CheckCircle2} tone="success" />
        <StatCard label="Rejected" value={stats.rejected} detail="Rejected applications" icon={XCircle} tone="destructive" />
      </section>

      <section className="card-surface mt-5 p-5 sm:p-6" aria-labelledby="applications-chart-title">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 id="applications-chart-title" className="text-lg font-semibold text-primary-deep">Applications per scholarship</h2>
            <p className="mt-1 text-sm text-muted-foreground">Includes every submitted status; excludes student drafts.</p>
          </div>
          <FileStack className="hidden size-5 text-gold sm:block" aria-hidden="true" />
        </div>
        {stats.perScholarship.length === 0 ? (
          <p className="py-16 text-center text-sm text-muted-foreground">Add a scholarship to see application activity.</p>
        ) : (
          <ChartContainer config={chartConfig} className="mt-5 h-[360px] w-full" aria-label="Bar chart of applications per scholarship">
            <BarChart data={stats.perScholarship} layout="vertical" margin={{ top: 8, right: 24, left: 0, bottom: 8 }} accessibilityLayer>
              <CartesianGrid horizontal={false} />
              <XAxis type="number" dataKey="applications" allowDecimals={false} tickLine={false} axisLine={false} />
              <YAxis type="category" dataKey="shortName" width={128} tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Bar dataKey="applications" fill="var(--color-applications)" radius={[0, 6, 6, 0]} maxBarSize={28} />
            </BarChart>
          </ChartContainer>
        )}
        <ul className="sr-only">
          {stats.perScholarship.map((s) => <li key={s.id}>{s.name}: {s.applications} applications</li>)}
        </ul>
      </section>
    </AppShell>
  );
}

function StatCard({
  label,
  value,
  detail,
  icon: Icon,
  tone = "primary",
}: {
  label: string;
  value: number;
  detail: string;
  icon: typeof UsersRound;
  tone?: "primary" | "gold" | "success" | "destructive";
}) {
  const iconClass = {
    primary: "bg-primary-soft text-primary",
    gold: "bg-gold-soft text-gold-foreground",
    success: "bg-success-soft text-success",
    destructive: "bg-destructive-soft text-destructive",
  }[tone];
  return (
    <article className="card-surface p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-muted-foreground">{label}</p>
          <p className="mt-2 font-display text-4xl font-semibold text-primary-deep">{value}</p>
        </div>
        <span className={`grid size-10 place-items-center rounded-xl ${iconClass}`}><Icon className="size-5" /></span>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">{detail}</p>
    </article>
  );
}
