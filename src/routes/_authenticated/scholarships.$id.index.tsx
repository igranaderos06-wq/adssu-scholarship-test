import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { ArrowLeft, Building2, CalendarDays, CheckCircle2, FileText, Lock, Users, XCircle } from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { EligibilityBadge } from "@/components/eligibility-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { APPLICATION_STATUS_BADGE, APPLICATION_STATUS_LABEL, isDeadlinePassed, isEditable } from "@/lib/applications";
import { formatDate, todayISO } from "@/lib/constants";
import { matchScholarship } from "@/lib/eligibility";
import { applicationForScholarshipQuery, currentUserQuery, requireStudent, scholarshipQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/scholarships/$id/")({
  beforeLoad: ({ context }) => requireStudent(context.queryClient),
  loader: ({ context, params }) =>
    Promise.all([
      context.queryClient.ensureQueryData(scholarshipQuery(params.id)),
      context.queryClient.ensureQueryData(applicationForScholarshipQuery(params.id)),
    ]),
  head: () => ({
    meta: [
      { title: "Scholarship details — ADSSU Scholarship Match" },
      { name: "description", content: "Requirements, deadline, slots and your eligibility for this ADSSU scholarship." },
      { property: "og:title", content: "Scholarship details — ADSSU Scholarship Match" },
      { property: "og:description", content: "Requirements, deadline, slots and your eligibility for this ADSSU scholarship." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ScholarshipDetails,
});

function ScholarshipDetails() {
  const { id } = Route.useParams();
  const { data: me } = useSuspenseQuery(currentUserQuery);
  const { data: s } = useSuspenseQuery(scholarshipQuery(id));
  const { data: application } = useSuspenseQuery(applicationForScholarshipQuery(id));

  if (!s) {
    return (
      <AppShell title="Scholarship not found">
        <div className="card-surface p-8 text-center">
          <p className="text-sm text-muted-foreground">This scholarship doesn't exist or is no longer open.</p>
          <Button asChild variant="outline" className="mt-4"><Link to="/scholarships">Back to scholarships</Link></Button>
        </div>
      </AppShell>
    );
  }

  const result = matchScholarship(me?.profile ?? null, s);
  const eligible = result.status === "eligible";
  const closed = isDeadlinePassed(s.deadline, todayISO());

  return (
    <AppShell
      title={s.name}
      subtitle={s.provider}
      actions={
        <Button asChild variant="ghost" size="sm" className="self-start">
          <Link to="/scholarships"><ArrowLeft /> All scholarships</Link>
        </Button>
      }
    >
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <section className="card-surface p-5 sm:p-6">
            <div className="flex flex-wrap items-center gap-2">
              <EligibilityBadge status={result.status} />
              {closed && <Badge variant="muted">Applications closed</Badge>}
            </div>
            <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-foreground">{s.description || "No description provided."}</p>
            <dl className="mt-5 grid gap-3 sm:grid-cols-3">
              <Fact icon={<Building2 className="size-4" />} label="Provider" value={s.provider} />
              <Fact icon={<CalendarDays className="size-4" />} label="Deadline" value={formatDate(s.deadline)} />
              <Fact icon={<Users className="size-4" />} label="Slots" value={`${s.slots} available`} />
            </dl>
          </section>

          <section className="card-surface p-5 sm:p-6">
            <h2 className="text-base font-semibold text-primary-deep">Eligibility requirements</h2>
            <p className="text-xs text-muted-foreground">Checked against your profile.</p>
            <ul className="mt-4 space-y-2.5">
              {result.rules.map((r) => (
                <li key={r.key} className="flex items-start gap-3 rounded-xl border px-3 py-2.5 text-sm">
                  {r.met ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" /> : <XCircle className="mt-0.5 size-4 shrink-0 text-destructive" />}
                  <span>
                    <span className="font-semibold">{r.label}</span>
                    <span className="block text-muted-foreground">{r.detail}</span>
                  </span>
                </li>
              ))}
              {result.rules.length === 0 && <li className="text-sm text-muted-foreground">Open to all ADSSU students.</li>}
            </ul>
          </section>

          <section className="card-surface p-5 sm:p-6">
            <h2 className="text-base font-semibold text-primary-deep">Required documents</h2>
            <p className="text-xs text-muted-foreground">PDF, JPG or PNG, up to 5 MB each.</p>
            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
              {s.required_documents.map((d) => (
                <li key={d} className="flex items-center gap-2 rounded-xl bg-muted px-3 py-2.5 text-sm">
                  <FileText className="size-4 shrink-0 text-primary" /> {d}
                </li>
              ))}
              {s.required_documents.length === 0 && <li className="text-sm text-muted-foreground">No documents required.</li>}
            </ul>
          </section>
        </div>

        <aside className="card-surface h-fit space-y-4 p-5 lg:sticky lg:top-6">
          {application ? (
            <>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Your application</p>
                <Badge variant={APPLICATION_STATUS_BADGE[application.status]} className="mt-2">
                  {APPLICATION_STATUS_LABEL[application.status]}
                </Badge>
              </div>
              {isEditable(application.status) && eligible && !closed ? (
                <Button asChild className="w-full">
                  <Link to="/scholarships/$id/apply" params={{ id: s.id }}>
                    {application.status === "needs_revision" ? "Update application" : "Continue application"}
                  </Link>
                </Button>
              ) : null}
              <Button asChild variant="outline" className="w-full">
                <Link to="/applications">View in My Applications</Link>
              </Button>
            </>
          ) : (
            <>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Ready to apply?</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {closed
                    ? "The deadline for this scholarship has passed."
                    : eligible
                      ? "You meet all the requirements. Prepare your documents and apply."
                      : "You can apply once you meet every requirement."}
                </p>
              </div>
              {eligible && !closed ? (
                <Button asChild className="w-full" size="lg">
                  <Link to="/scholarships/$id/apply" params={{ id: s.id }}>Apply now</Link>
                </Button>
              ) : (
                <Button className="w-full" size="lg" disabled>
                  <Lock /> Apply
                </Button>
              )}
              {!eligible && result.missed.length > 0 && (
                <div className="rounded-xl bg-muted p-3 text-xs">
                  <p className="font-semibold">Why you can't apply yet</p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4 text-muted-foreground">
                    {result.missed.map((m) => <li key={m.key}>{m.detail}</li>)}
                  </ul>
                  <Link to="/profile" className="mt-2 inline-block font-semibold text-primary underline">Update my profile</Link>
                </div>
              )}
            </>
          )}
        </aside>
      </div>
    </AppShell>
  );
}

function Fact({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-xl bg-secondary px-3 py-2.5">
      <dt className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">{icon} {label}</dt>
      <dd className="mt-0.5 text-sm font-semibold text-secondary-foreground">{value}</dd>
    </div>
  );
}
