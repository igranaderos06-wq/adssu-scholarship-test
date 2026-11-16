import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Eye,
  FileText,
  ImageIcon,
  RotateCcw,
  Search,
  XCircle,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/app-shell";
import { EligibilityBadge } from "@/components/eligibility-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { APPLICATION_STATUS_BADGE, APPLICATION_STATUS_LABEL, formatBytes } from "@/lib/applications";
import { CATEGORIES, INCOME_BRACKETS, formatDate, yearLabel } from "@/lib/constants";
import { matchScholarship } from "@/lib/eligibility";
import { adminApplicationQuery, documentUrlsQuery, type ApplicationDocument } from "@/lib/queries";
import {
  REVIEW_REMARKS_MAX,
  availableDecisions,
  documentKind,
  remarksRequired,
  validateDecision,
  type ReviewDecision,
} from "@/lib/review";

export const Route = createFileRoute("/_authenticated/admin/applications/$id")({
  loader: async ({ context, params }) => {
    const app = await context.queryClient.ensureQueryData(adminApplicationQuery(params.id));
    if (!app) throw notFound();
  },
  head: () => ({
    meta: [
      { title: "Application review — ADSSU Scholarship Match" },
      { name: "description", content: "Check a student's details and documents, then approve, reject, or request a revision." },
      { property: "og:title", content: "Application review — ADSSU Scholarship Match" },
      { property: "og:description", content: "Check a student's details and documents, then approve, reject, or request a revision." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  notFoundComponent: () => (
    <div className="mx-auto max-w-md p-10 text-center">
      <p className="text-lg font-semibold text-primary-deep">Application not found</p>
      <Button asChild className="mt-4"><Link to="/admin/applications">Back to applications</Link></Button>
    </div>
  ),
  component: ReviewDetailPage,
});

const DECISION_COPY: Record<ReviewDecision, { label: string; done: string; icon: typeof CheckCircle2; variant: "default" | "outline" | "destructive" | "secondary" }> = {
  under_review: { label: "Start review", done: "Marked as under review.", icon: Search, variant: "secondary" },
  approved: { label: "Approve", done: "Application approved.", icon: CheckCircle2, variant: "default" },
  needs_revision: { label: "Request revision", done: "Revision requested from the student.", icon: RotateCcw, variant: "outline" },
  rejected: { label: "Reject", done: "Application rejected.", icon: XCircle, variant: "destructive" },
};

function ReviewDetailPage() {
  const { id } = Route.useParams();
  const { data: app } = useSuspenseQuery(adminApplicationQuery(id));
  if (!app) return null;

  const scholarship = app.scholarships;
  const profile = app.profile;
  const docs = app.application_documents ?? [];
  const history = [...(app.application_status_history ?? [])].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const eligibility = scholarship ? matchScholarship(profile, scholarship) : null;
  const required = scholarship?.required_documents ?? [];
  const missingDocs = required.filter((r) => !docs.some((d) => d.requirement === r));
  const income = INCOME_BRACKETS.find((b) => b.value === profile?.income_bracket)?.label;
  const categories = CATEGORIES.filter((c) => profile?.[c.profileField as keyof typeof profile]).map((c) => c.label);

  return (
    <AppShell
      title={profile?.full_name || "Student application"}
      subtitle={`${scholarship?.name ?? "Scholarship"} · ${app.submitted_at ? `submitted ${formatDate(app.submitted_at, true)}` : "not submitted"}`}
      actions={
        <div className="flex items-center gap-2">
          <Badge variant={APPLICATION_STATUS_BADGE[app.status]} className="text-sm">{APPLICATION_STATUS_LABEL[app.status]}</Badge>
          <Button asChild variant="ghost" size="sm">
            <Link to="/admin/applications"><ArrowLeft /> All applications</Link>
          </Button>
        </div>
      }
    >
      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          <section className="card-surface p-5">
            <h2 className="font-semibold text-primary-deep">Student details</h2>
            <dl className="mt-3 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
              <Detail label="Student ID" value={profile?.student_id} />
              <Detail label="Email" value={profile?.email} />
              <Detail label="GWA" value={profile?.gwa != null ? Number(profile.gwa).toFixed(2) : null} />
              <Detail label="Year level" value={profile?.year_level ? yearLabel(profile.year_level) : null} />
              <Detail label="College" value={profile?.college} />
              <Detail label="Course" value={profile?.course} />
              <Detail label="Family monthly income" value={income} />
              <Detail label="Residency" value={profile?.residency} />
              <Detail label="Special categories" value={categories.length ? categories.join(", ") : "None"} />
            </dl>
            {app.student_note && (
              <p className="mt-4 rounded-xl bg-muted p-3 text-sm"><strong>Student's note:</strong> {app.student_note}</p>
            )}
          </section>

          {eligibility && (
            <section className="card-surface p-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-semibold text-primary-deep">Eligibility check</h2>
                <EligibilityBadge status={eligibility.status} />
              </div>
              <p className="mt-1 text-xs text-muted-foreground">Based on the student's current profile.</p>
              <ul className="mt-3 space-y-1.5 text-sm">
                {eligibility.rules.map((r) => (
                  <li key={r.key} className="flex items-start gap-2">
                    {r.met ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" /> : <XCircle className="mt-0.5 size-4 shrink-0 text-destructive" />}
                    <span><strong>{r.label}:</strong> {r.detail}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <DocumentsSection applicationId={app.id} docs={docs} missing={missingDocs} />

          <section className="card-surface p-5">
            <h2 className="font-semibold text-primary-deep">Status timeline</h2>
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
          </section>
        </div>

        <aside className="lg:sticky lg:top-6 lg:self-start">
          <DecisionPanel
            applicationId={app.id}
            status={app.status}
            currentRemarks={app.admin_remarks}
            slots={scholarship?.slots ?? 0}
            approvedCount={app.approvedCount}
            missingDocs={missingDocs.length}
          />
        </aside>
      </div>
    </AppShell>
  );
}

function Detail({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-medium">{value || <span className="text-muted-foreground">Not provided</span>}</dd>
    </div>
  );
}

function DocumentsSection({ applicationId, docs, missing }: { applicationId: string; docs: ApplicationDocument[]; missing: string[] }) {
  const paths = useMemo(() => docs.map((d) => d.file_path).sort(), [docs]);
  const { data: urls, isLoading, isError } = useQuery(documentUrlsQuery(applicationId, paths));
  const [open, setOpen] = useState<ApplicationDocument | null>(null);
  const openUrl = open ? urls?.[open.file_path] : undefined;

  return (
    <section className="card-surface p-5">
      <h2 className="font-semibold text-primary-deep">Uploaded documents</h2>
      {missing.length > 0 && (
        <p className="mt-3 flex items-start gap-2 rounded-xl bg-warning-soft p-3 text-sm text-warning-foreground">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" /> Missing: {missing.join(", ")}
        </p>
      )}
      {isError && <p className="mt-3 text-sm text-destructive">Could not load document previews. Refresh to try again.</p>}
      {docs.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">No documents uploaded.</p>
      ) : (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {docs.map((d) => {
            const kind = documentKind(d.mime_type);
            const url = urls?.[d.file_path];
            return (
              <li key={d.id}>
                <button
                  type="button"
                  onClick={() => setOpen(d)}
                  className="group w-full overflow-hidden rounded-xl border bg-card text-left transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div className="grid aspect-[4/3] place-items-center overflow-hidden bg-muted">
                    {kind === "image" && url ? (
                      <img src={url} alt={d.requirement} className="size-full object-cover" loading="lazy" />
                    ) : kind === "image" ? (
                      <ImageIcon className="size-8 text-muted-foreground" />
                    ) : (
                      <div className="flex flex-col items-center gap-1 text-muted-foreground">
                        <FileText className="size-10 text-primary" />
                        <span className="text-xs font-semibold">PDF</span>
                      </div>
                    )}
                    {isLoading && <span className="sr-only">Loading preview</span>}
                  </div>
                  <div className="flex items-center gap-2 p-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{d.requirement}</p>
                      <p className="truncate text-xs text-muted-foreground">{d.file_name} · {formatBytes(d.size_bytes)}</p>
                    </div>
                    <Eye className="size-4 shrink-0 text-muted-foreground group-hover:text-primary" />
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>{open?.requirement}</DialogTitle>
            <DialogDescription>{open?.file_name}{open ? ` · ${formatBytes(open.size_bytes)}` : ""}</DialogDescription>
          </DialogHeader>
          <div className="grid max-h-[70vh] min-h-[50vh] place-items-center overflow-auto rounded-xl bg-muted">
            {!openUrl ? (
              <p className="text-sm text-muted-foreground">{isLoading ? "Loading preview…" : "Preview unavailable."}</p>
            ) : open && documentKind(open.mime_type) === "image" ? (
              <img src={openUrl} alt={open.requirement} className="max-h-[70vh] w-auto object-contain" />
            ) : (
              <iframe src={openUrl} title={open?.requirement ?? "Document"} className="h-[70vh] w-full rounded-xl bg-card" />
            )}
          </div>
          {openUrl && (
            <Button asChild variant="outline" className="justify-self-end">
              <a href={openUrl} target="_blank" rel="noopener noreferrer"><ExternalLink /> Open in new tab</a>
            </Button>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}

function DecisionPanel({
  applicationId,
  status,
  currentRemarks,
  slots,
  approvedCount,
  missingDocs,
}: {
  applicationId: string;
  status: Parameters<typeof availableDecisions>[0];
  currentRemarks: string | null;
  slots: number;
  approvedCount: number;
  missingDocs: number;
}) {
  const queryClient = useQueryClient();
  const [remarks, setRemarks] = useState("");
  const [error, setError] = useState<string | null>(null);
  const decisions = availableDecisions(status);
  const slotsFull = slots > 0 && approvedCount >= slots;

  const mutation = useMutation({
    mutationFn: async (decision: ReviewDecision) => {
      const trimmed = remarks.trim();
      const patch =
        decision === "under_review"
          ? { status: decision }
          : { status: decision, admin_remarks: trimmed || null };
      const { error } = await supabase.from("applications").update(patch).eq("id", applicationId);
      if (error) throw error;
      return decision;
    },
    onSuccess: async (decision) => {
      toast.success(DECISION_COPY[decision].done);
      if (decision !== "under_review") setRemarks("");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-application", applicationId] }),
        queryClient.invalidateQueries({ queryKey: ["admin-applications"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-application-stats"] }),
      ]);
    },
    onError: (e: Error) => setError(e.message || "Could not save this decision."),
  });

  function decide(decision: ReviewDecision) {
    const err = validateDecision(status, decision, remarks);
    setError(err);
    if (err) return;
    mutation.mutate(decision);
  }

  return (
    <section className="card-surface space-y-4 p-5">
      <div>
        <h2 className="font-semibold text-primary-deep">Decision</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          {approvedCount} of {slots} slot{slots === 1 ? "" : "s"} filled for this scholarship.
        </p>
      </div>

      {currentRemarks && (
        <p className="rounded-xl bg-muted p-3 text-sm"><strong>Last remarks:</strong> {currentRemarks}</p>
      )}

      {decisions.length === 0 ? (
        <p className="rounded-xl bg-muted p-3 text-sm text-muted-foreground">
          {status === "needs_revision"
            ? "Waiting for the student to revise and resubmit."
            : status === "approved" || status === "rejected"
              ? "A final decision has been recorded."
              : "This application can't be reviewed yet."}
        </p>
      ) : (
        <>
          {slotsFull && (
            <p className="flex items-start gap-2 rounded-xl bg-warning-soft p-3 text-xs text-warning-foreground">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" /> All slots are already filled.
            </p>
          )}
          {missingDocs > 0 && (
            <p className="flex items-start gap-2 rounded-xl bg-warning-soft p-3 text-xs text-warning-foreground">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" /> {missingDocs} required document(s) missing.
            </p>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="remarks">Remarks for the student</Label>
            <Textarea
              id="remarks"
              rows={4}
              maxLength={REVIEW_REMARKS_MAX}
              value={remarks}
              onChange={(e) => {
                setRemarks(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Required when rejecting or requesting a revision"
              aria-invalid={!!error}
            />
            <p className="text-right text-[11px] text-muted-foreground">{remarks.length}/{REVIEW_REMARKS_MAX}</p>
          </div>
          {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
          <div className="grid gap-2">
            {decisions.map((d) => {
              const c = DECISION_COPY[d];
              return (
                <Button
                  key={d}
                  variant={c.variant}
                  disabled={mutation.isPending}
                  onClick={() => decide(d)}
                  title={remarksRequired(d) ? "Remarks required" : undefined}
                >
                  <c.icon /> {c.label}
                </Button>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
