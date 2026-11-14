import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  FileCheck2,
  FileUp,
  Loader2,
  Lock,
  Save,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import {
  APPLICATION_STATUS_BADGE,
  APPLICATION_STATUS_LABEL,
  formatBytes,
  isDeadlinePassed,
  isEditable,
  safeFileName,
  submitBlockers,
  validateUpload,
} from "@/lib/applications";
import { CATEGORIES, INCOME_BRACKETS, formatDate, todayISO, yearLabel } from "@/lib/constants";
import { matchScholarship } from "@/lib/eligibility";
import {
  applicationForScholarshipQuery,
  currentUserQuery,
  myApplicationsQuery,
  requireStudent,
  scholarshipQuery,
  type ApplicationDocument,
} from "@/lib/queries";

const BUCKET = "application-documents";

export const Route = createFileRoute("/_authenticated/scholarships/$id/apply")({
  beforeLoad: ({ context }) => requireStudent(context.queryClient),
  loader: ({ context, params }) =>
    Promise.all([
      context.queryClient.ensureQueryData(scholarshipQuery(params.id)),
      context.queryClient.ensureQueryData(applicationForScholarshipQuery(params.id)),
    ]),
  head: () => ({
    meta: [
      { title: "Apply for a scholarship — ADSSU Scholarship Match" },
      { name: "description", content: "Confirm your details, upload required documents, and submit your scholarship application." },
      { property: "og:title", content: "Apply for a scholarship — ADSSU Scholarship Match" },
      { property: "og:description", content: "Confirm your details, upload required documents, and submit your scholarship application." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ApplyPage,
});

function ApplyPage() {
  const { id } = Route.useParams();
  const { data: me } = useSuspenseQuery(currentUserQuery);
  const { data: s } = useSuspenseQuery(scholarshipQuery(id));
  const { data: application } = useSuspenseQuery(applicationForScholarshipQuery(id));

  if (!s || !me) {
    return (
      <AppShell title="Scholarship not found">
        <div className="card-surface p-8 text-center">
          <p className="text-sm text-muted-foreground">This scholarship doesn't exist or is no longer open.</p>
          <Button asChild variant="outline" className="mt-4"><Link to="/scholarships">Back to scholarships</Link></Button>
        </div>
      </AppShell>
    );
  }

  const result = matchScholarship(me.profile, s);
  const closed = isDeadlinePassed(s.deadline, todayISO());
  const back = (
    <Button asChild variant="ghost" size="sm" className="self-start">
      <Link to="/scholarships/$id" params={{ id: s.id }}><ArrowLeft /> Scholarship details</Link>
    </Button>
  );

  if (application && !isEditable(application.status)) {
    return (
      <AppShell title={`Apply: ${s.name}`} actions={back}>
        <Notice icon={<FileCheck2 className="size-6 text-primary" />} title="Your application has been sent">
          <p>
            Current status:{" "}
            <Badge variant={APPLICATION_STATUS_BADGE[application.status]}>{APPLICATION_STATUS_LABEL[application.status]}</Badge>
          </p>
          <Button asChild className="mt-4"><Link to="/applications">Track it in My Applications</Link></Button>
        </Notice>
      </AppShell>
    );
  }

  if (result.status !== "eligible" || closed) {
    return (
      <AppShell title={`Apply: ${s.name}`} actions={back}>
        <Notice icon={<Lock className="size-6 text-muted-foreground" />} title={closed ? "Applications are closed" : "You can't apply yet"}>
          {closed ? (
            <p>The deadline was {formatDate(s.deadline)}.</p>
          ) : (
            <>
              <ul className="list-disc space-y-1 pl-5 text-left">
                {result.missed.map((m) => <li key={m.key}>{m.detail}</li>)}
              </ul>
              <Button asChild variant="outline" className="mt-4"><Link to="/profile">Update my profile</Link></Button>
            </>
          )}
        </Notice>
      </AppShell>
    );
  }

  return <ApplicationForm key={application?.id ?? "new"} />;
}

function ApplicationForm() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: me } = useSuspenseQuery(currentUserQuery);
  const { data: s } = useSuspenseQuery(scholarshipQuery(id));
  const { data: application } = useSuspenseQuery(applicationForScholarshipQuery(id));
  const [confirmed, setConfirmed] = useState(false);
  const [note, setNote] = useState(application?.student_note ?? "");
  const [pending, setPending] = useState<Record<string, File>>({});
  const [fileErrors, setFileErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<"draft" | "submitted" | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);

  if (!s || !me) return null;
  const profile = me.profile;
  const uid = me.user.id;
  const docs = (application?.application_documents ?? []) as ApplicationDocument[];
  const docByReq = new Map(docs.map((d) => [d.requirement, d]));
  const uploadedRequirements = [...new Set([...docs.map((d) => d.requirement), ...Object.keys(pending)])];
  const blockers = submitBlockers({
    eligible: true,
    deadline: s.deadline,
    today: todayISO(),
    requiredDocuments: s.required_documents,
    uploadedRequirements,
    confirmed,
  });

  async function refresh() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: applicationForScholarshipQuery(id).queryKey }),
      queryClient.invalidateQueries({ queryKey: myApplicationsQuery.queryKey }),
    ]);
  }

  function pickFile(requirement: string, file: File | undefined) {
    if (!file) return;
    const err = validateUpload(file);
    if (err) {
      setFileErrors((e) => ({ ...e, [requirement]: err }));
      setPending(({ [requirement]: _drop, ...rest }) => rest);
      return;
    }
    setFileErrors(({ [requirement]: _drop, ...rest }) => rest);
    setPending((p) => ({ ...p, [requirement]: file }));
  }

  async function viewDocument(doc: ApplicationDocument) {
    const win = window.open("", "_blank");
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(doc.file_path, 60);
    if (error || !data) {
      win?.close();
      toast.error("Could not open this file.");
      return;
    }
    if (win) win.location.href = data.signedUrl;
  }

  async function removeDocument(doc: ApplicationDocument) {
    setRemoving(doc.id);
    const { error } = await supabase.from("application_documents").delete().eq("id", doc.id);
    if (!error) await supabase.storage.from(BUCKET).remove([doc.file_path]);
    setRemoving(null);
    if (error) {
      toast.error("Could not remove this document.");
      return;
    }
    toast.success("Document removed.");
    await refresh();
  }

  async function save(target: "draft" | "submitted") {
    if (!s || !me) return;
    if (target === "submitted" && blockers.length > 0) {
      toast.error(blockers[0]);
      return;
    }
    const trimmedNote = note.trim().slice(0, 1000) || null;
    setBusy(target);
    try {
      // 1. Make sure the application exists as a draft so documents can be attached.
      let appId = application?.id;
      if (!appId) {
        const { data, error } = await supabase
          .from("applications")
          .insert({ user_id: uid, scholarship_id: s.id, status: "draft", student_note: trimmedNote })
          .select("id")
          .single();
        if (error) throw new Error(error.message);
        appId = data.id;
      }

      // 2. Upload newly chosen files (replacing any earlier file for the same requirement).
      for (const [requirement, file] of Object.entries(pending)) {
        const path = `${uid}/${appId}/${Date.now()}-${safeFileName(file.name)}`;
        const up = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type, upsert: false });
        if (up.error) throw new Error(`Upload failed for "${requirement}". Please try again.`);
        const old = docByReq.get(requirement);
        if (old) await supabase.from("application_documents").delete().eq("id", old.id);
        const { error } = await supabase.from("application_documents").insert({
          application_id: appId,
          user_id: uid,
          requirement,
          file_path: path,
          file_name: file.name.slice(0, 255),
          mime_type: file.type,
          size_bytes: file.size,
        });
        if (error) {
          await supabase.storage.from(BUCKET).remove([path]);
          throw new Error(`Could not save "${requirement}". Please try again.`);
        }
        if (old) await supabase.storage.from(BUCKET).remove([old.file_path]);
        setPending(({ [requirement]: _drop, ...rest }) => rest);
      }

      // 3. Save the note and move to the chosen status.
      const { error } = await supabase
        .from("applications")
        .update({ status: target, student_note: trimmedNote })
        .eq("id", appId);
      if (error) throw new Error(error.message);

      await refresh();
      if (target === "submitted") {
        toast.success("Application submitted! You can track it in My Applications.");
        navigate({ to: "/applications" });
      } else {
        toast.success("Draft saved. You can come back to finish it anytime.");
      }
    } catch (e) {
      await refresh();
      toast.error(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  const bracket = INCOME_BRACKETS.find((b) => b.value === profile?.income_bracket)?.label;
  const categories = CATEGORIES.filter((c) => profile?.[c.profileField as keyof typeof profile] === true).map((c) => c.label);

  return (
    <AppShell
      title={`Apply: ${s.name}`}
      subtitle={`Deadline ${formatDate(s.deadline)} · ${s.slots} slots`}
      actions={
        <Button asChild variant="ghost" size="sm" className="self-start">
          <Link to="/scholarships/$id" params={{ id: s.id }}><ArrowLeft /> Scholarship details</Link>
        </Button>
      }
    >
      {application?.status === "needs_revision" && (
        <div className="mb-5 flex gap-3 rounded-2xl border border-warning/40 bg-warning-soft p-4 text-sm text-warning-foreground">
          <AlertTriangle className="mt-0.5 size-5 shrink-0" />
          <div>
            <p className="font-semibold">The scholarship office asked for changes</p>
            <p className="mt-1">{application.admin_remarks || "Please review your documents and submit again."}</p>
          </div>
        </div>
      )}
      {application?.status === "draft" && (
        <p className="mb-5 text-sm text-muted-foreground">
          You're continuing a saved draft. <Badge variant="muted">Draft</Badge>
        </p>
      )}

      <div className="space-y-5">
        <Step n={1} title="Confirm your details" subtitle="These come from your profile and are used to check eligibility.">
          <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
            <Detail label="Full name" value={profile?.full_name} />
            <Detail label="Student ID" value={profile?.student_id} />
            <Detail label="GWA" value={profile?.gwa == null ? null : Number(profile.gwa).toFixed(2)} />
            <Detail label="Year level" value={profile?.year_level ? yearLabel(profile.year_level) : null} />
            <Detail label="College" value={profile?.college} />
            <Detail label="Course" value={profile?.course} />
            <Detail label="Family monthly income" value={bracket} />
            <Detail label="Residency" value={profile?.residency} />
            <Detail label="Special categories" value={categories.length ? categories.join(", ") : "None"} />
          </dl>
          <div className="mt-4 flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
            <label className="flex cursor-pointer items-start gap-3 text-sm">
              <Checkbox checked={confirmed} onCheckedChange={(v) => setConfirmed(v === true)} className="mt-0.5" />
              <span>I confirm that these details are true and correct.</span>
            </label>
            <Link to="/profile" className="text-sm font-semibold text-primary underline">Edit profile</Link>
          </div>
        </Step>

        <Step n={2} title="Upload required documents" subtitle="PDF, JPG or PNG only, up to 5 MB each.">
          <ul className="space-y-3">
            {s.required_documents.map((req, i) => {
              const existing = docByReq.get(req);
              const chosen = pending[req];
              const error = fileErrors[req];
              const inputId = `doc-${i}`;
              return (
                <li key={req} className="rounded-xl border p-3 sm:p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 text-sm font-semibold">
                        {existing || chosen ? <CheckCircle2 className="size-4 shrink-0 text-success" /> : <FileUp className="size-4 shrink-0 text-muted-foreground" />}
                        {req}
                      </p>
                      {chosen ? (
                        <p className="mt-1 flex items-center gap-2 truncate pl-6 text-xs text-muted-foreground">
                          <span className="truncate">{chosen.name} · {formatBytes(chosen.size)}</span>
                          <Badge variant="gold">Ready to upload</Badge>
                        </p>
                      ) : existing ? (
                        <p className="mt-1 truncate pl-6 text-xs text-muted-foreground">
                          {existing.file_name} · {formatBytes(existing.size_bytes)}
                        </p>
                      ) : (
                        <p className="mt-1 pl-6 text-xs text-muted-foreground">No file yet</p>
                      )}
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-2 pl-6 sm:pl-0">
                      {existing && !chosen && (
                        <>
                          <Button type="button" variant="ghost" size="sm" onClick={() => viewDocument(existing)}>
                            <Eye /> View
                          </Button>
                          <Button type="button" variant="ghost" size="sm" disabled={removing === existing.id || busy !== null} onClick={() => removeDocument(existing)} aria-label={`Remove ${req}`}>
                            {removing === existing.id ? <Loader2 className="animate-spin" /> : <Trash2 />}
                          </Button>
                        </>
                      )}
                      {chosen && (
                        <Button type="button" variant="ghost" size="sm" onClick={() => setPending(({ [req]: _drop, ...rest }) => rest)} aria-label={`Clear ${req}`}>
                          <X />
                        </Button>
                      )}
                      <Button asChild type="button" variant="outline" size="sm" disabled={busy !== null}>
                        <label htmlFor={inputId} className="cursor-pointer">
                          <FileUp /> {existing || chosen ? "Replace" : "Choose file"}
                        </label>
                      </Button>
                      <input
                        id={inputId}
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                        className="sr-only"
                        onChange={(e) => {
                          pickFile(req, e.target.files?.[0]);
                          e.target.value = "";
                        }}
                      />
                    </div>
                  </div>
                  {error && <p className="mt-2 pl-6 text-xs font-medium text-destructive">{error}</p>}
                </li>
              );
            })}
            {s.required_documents.length === 0 && <li className="text-sm text-muted-foreground">No documents are required for this scholarship.</li>}
          </ul>
        </Step>

        <Step n={3} title="Review and submit" subtitle="Save as a draft to finish later, or submit when everything is ready.">
          <div className="space-y-1.5">
            <Label htmlFor="note">Message to the scholarship office (optional)</Label>
            <Textarea id="note" value={note} maxLength={1000} rows={3} onChange={(e) => setNote(e.target.value)} placeholder="Anything the reviewers should know" className="rounded-xl" />
            <p className="text-right text-xs text-muted-foreground">{note.length}/1000</p>
          </div>
          {blockers.length > 0 && (
            <ul className="mt-3 space-y-1 rounded-xl bg-muted p-3 text-xs text-muted-foreground">
              {blockers.map((b) => (
                <li key={b} className="flex items-start gap-2"><AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-warning" /> {b}</li>
              ))}
            </ul>
          )}
          <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" disabled={busy !== null} onClick={() => save("draft")}>
              {busy === "draft" ? <Loader2 className="animate-spin" /> : <Save />} Save as draft
            </Button>
            <Button type="button" disabled={busy !== null || blockers.length > 0} onClick={() => save("submitted")}>
              {busy === "submitted" ? <Loader2 className="animate-spin" /> : <Send />} Submit application
            </Button>
          </div>
        </Step>
      </div>
    </AppShell>
  );
}

function Step({ n, title, subtitle, children }: { n: number; title: string; subtitle: string; children: ReactNode }) {
  return (
    <section className="card-surface p-5 sm:p-6">
      <div className="mb-4 flex items-start gap-3">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{n}</span>
        <div>
          <h2 className="text-base font-semibold text-primary-deep">{title}</h2>
          <p className="text-xs text-muted-foreground">{subtitle}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

function Detail({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-medium">{value || <span className="text-destructive">Not set</span>}</dd>
    </div>
  );
}

function Notice({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className="card-surface mx-auto max-w-lg p-8 text-center">
      <div className="mx-auto grid size-12 place-items-center rounded-full bg-muted">{icon}</div>
      <h2 className="mt-4 text-lg font-semibold text-primary-deep">{title}</h2>
      <div className="mt-2 text-sm text-muted-foreground">{children}</div>
    </div>
  );
}
