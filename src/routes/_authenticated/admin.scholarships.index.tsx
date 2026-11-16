import { createFileRoute, Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/app-shell";
import { ScholarshipEditor } from "@/components/scholarship-editor";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { CATEGORY_SHORT, formatDate, peso, type CategoryKey } from "@/lib/constants";
import { adminApplicationStatsQuery, scholarshipsQuery, type Scholarship } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/admin/scholarships/")({
  loader: ({ context }) => Promise.all([
    context.queryClient.ensureQueryData(scholarshipsQuery),
    context.queryClient.ensureQueryData(adminApplicationStatsQuery),
  ]),
  head: () => ({
    meta: [
      { title: "Manage scholarships — ADSSU Scholarship Match" },
      { name: "description", content: "Add, edit, deactivate, or delete scholarships and their eligibility rules." },
      { property: "og:title", content: "Manage scholarships — ADSSU Scholarship Match" },
      { property: "og:description", content: "Add, edit, deactivate, or delete scholarships and their eligibility rules." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  errorComponent: ManageScholarshipsError,
  notFoundComponent: () => <p className="p-8 text-center text-sm text-muted-foreground">No scholarships were found.</p>,
  component: ManageScholarshipsPage,
});

function ManageScholarshipsError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <div role="alert" className="mx-auto max-w-md p-10 text-center">
      <p className="font-semibold text-primary-deep">Scholarships could not be loaded.</p>
      <p className="mt-2 text-sm text-muted-foreground">{error instanceof Error ? error.message : "Please try again."}</p>
      <Button className="mt-4" onClick={() => { reset(); void router.invalidate(); }}>Try again</Button>
    </div>
  );
}

function ManageScholarshipsPage() {
  const { data: scholarships } = useSuspenseQuery(scholarshipsQuery);
  const { data: applications } = useSuspenseQuery(adminApplicationStatsQuery);
  const [editor, setEditor] = useState<{ scholarship: Scholarship | null } | null>(null);
  const [deleting, setDeleting] = useState<Scholarship | null>(null);
  const activeCount = scholarships.filter((s) => s.is_active).length;
  const applicationCount = (id: string) => applications.filter((a) => a.scholarship_id === id).length;

  return (
    <AppShell
      title="Manage scholarships"
      subtitle={`${activeCount} active · ${scholarships.length} total`}
      actions={<Button onClick={() => setEditor({ scholarship: null })}><Plus /> Add scholarship</Button>}
    >
      {scholarships.length === 0 ? (
        <div className="card-surface p-10 text-center">
          <p className="font-semibold text-primary-deep">No scholarships yet</p>
          <p className="mt-1 text-sm text-muted-foreground">Add the first scholarship and its matching rules.</p>
          <Button className="mt-4" onClick={() => setEditor({ scholarship: null })}><Plus /> Add scholarship</Button>
        </div>
      ) : (
        <div className="space-y-4">
          {scholarships.map((scholarship) => {
            const count = applicationCount(scholarship.id);
            return (
              <article key={scholarship.id} className="card-surface p-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-semibold text-primary-deep">{scholarship.name}</h2>
                      <Badge variant={scholarship.is_active ? "eligible" : "muted"}>{scholarship.is_active ? "Active" : "Inactive"}</Badge>
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">{scholarship.provider}</p>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <Button variant="outline" size="sm" onClick={() => setEditor({ scholarship })} aria-label={`Edit ${scholarship.name}`}><Pencil /> Edit</Button>
                    <Button variant="ghost" size="sm" className="text-destructive hover:bg-destructive-soft hover:text-destructive" onClick={() => setDeleting(scholarship)} aria-label={`Delete ${scholarship.name}`}><Trash2 /> Delete</Button>
                  </div>
                </div>

                <p className="mt-3 line-clamp-2 text-sm">{scholarship.description}</p>
                <dl className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-muted p-3 text-sm sm:grid-cols-4">
                  <div><dt className="text-xs text-muted-foreground">Deadline</dt><dd className="mt-0.5 font-medium">{formatDate(scholarship.deadline)}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Slots</dt><dd className="mt-0.5 font-medium">{scholarship.slots || "Not limited"}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Applications</dt><dd className="mt-0.5 font-medium">{count} (includes drafts)</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Documents</dt><dd className="mt-0.5 font-medium">{scholarship.required_documents.length}</dd></div>
                </dl>
                <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
                  <Badge variant="outline">GWA: {scholarship.min_gwa == null ? "Any" : `${Number(scholarship.min_gwa).toFixed(2)} or better`}</Badge>
                  <Badge variant="outline">Income: {scholarship.max_monthly_income == null ? "Any" : `up to ${peso(scholarship.max_monthly_income)}`}</Badge>
                  <Badge variant="outline">Years: {scholarship.allowed_year_levels.length ? scholarship.allowed_year_levels.join(", ") : "All"}</Badge>
                  <Badge variant="outline">Courses: {scholarship.allowed_courses.length ? `${scholarship.allowed_courses.length} selected` : "All"}</Badge>
                  {scholarship.required_categories.map((c) => <Badge key={c} variant="gold">{CATEGORY_SHORT[c as CategoryKey] ?? c}</Badge>)}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {editor && <ScholarshipEditor key={editor.scholarship?.id ?? "new"} scholarship={editor.scholarship} onClose={() => setEditor(null)} />}
      {deleting && <DeleteScholarship scholarship={deleting} applicationCount={applicationCount(deleting.id)} onClose={() => setDeleting(null)} />}
      <div className="mt-6 text-center sm:text-left">
        <Button asChild variant="link"><Link to="/admin">Back to dashboard</Link></Button>
      </div>
    </AppShell>
  );
}

function DeleteScholarship({ scholarship, applicationCount, onClose }: { scholarship: Scholarship; applicationCount: number; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const mutation = useMutation({
    mutationFn: async () => {
      const { error: deleteError } = await supabase.from("scholarships").delete().eq("id", scholarship.id);
      if (deleteError) throw deleteError;
    },
    onSuccess: async () => {
      toast.success("Scholarship deleted.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["scholarships"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-application-stats"] }),
      ]);
      onClose();
    },
    onError: (e: Error) => setError(e.message || "The scholarship could not be deleted."),
  });

  return (
    <AlertDialog open onOpenChange={(open) => { if (!open && !mutation.isPending) onClose(); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{applicationCount ? "This scholarship has applications" : `Delete ${scholarship.name}?`}</AlertDialogTitle>
          <AlertDialogDescription>
            {applicationCount
              ? `${applicationCount} application${applicationCount === 1 ? " is" : "s are"} linked to it, including student drafts. To preserve those records, edit the scholarship and make it inactive instead.`
              : "This permanently removes the scholarship and its eligibility rules. This cannot be undone."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error && <p role="alert" className="rounded-xl bg-destructive-soft p-3 text-sm text-destructive">{error}</p>}
        <AlertDialogFooter className="gap-2 sm:space-x-0">
          <AlertDialogCancel disabled={mutation.isPending}>{applicationCount ? "Close" : "Keep scholarship"}</AlertDialogCancel>
          {!applicationCount && (
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={mutation.isPending}
              onClick={(event) => { event.preventDefault(); setError(null); mutation.mutate(); }}
            >
              {mutation.isPending && <Loader2 className="animate-spin" />} Delete permanently
            </AlertDialogAction>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
