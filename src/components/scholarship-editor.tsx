import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, Save } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { scholarshipFormSchema, scholarshipToForm, type ScholarshipFormState, type ScholarshipPayload } from "@/lib/admin";
import { ALL_COURSES, CATEGORIES, YEAR_LEVELS, yearLabel } from "@/lib/constants";
import type { Scholarship } from "@/lib/queries";

type FormErrors = Partial<Record<keyof ScholarshipFormState, string>>;

export function ScholarshipEditor({ scholarship, onClose }: { scholarship: Scholarship | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<ScholarshipFormState>(() => scholarshipToForm(scholarship));
  const [errors, setErrors] = useState<FormErrors>({});
  const [saveError, setSaveError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: async (payload: ScholarshipPayload) => {
      const result = scholarship
        ? await supabase.from("scholarships").update(payload).eq("id", scholarship.id)
        : await supabase.from("scholarships").insert(payload);
      if (result.error) throw result.error;
    },
    onSuccess: async () => {
      toast.success(scholarship ? "Scholarship updated." : "Scholarship added.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["scholarships"] }),
        queryClient.invalidateQueries({ queryKey: ["scholarship"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-applications"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-application"] }),
      ]);
      onClose();
    },
    onError: (error: Error) => setSaveError(error.message || "The scholarship could not be saved."),
  });

  function set<K extends keyof ScholarshipFormState>(key: K, value: ScholarshipFormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
    setSaveError(null);
  }

  function toggle(key: "allowed_year_levels" | "allowed_courses" | "required_categories", value: number | string, checked: boolean) {
    const current = form[key] as (number | string)[];
    set(key, (checked ? [...current, value] : current.filter((v) => v !== value)) as ScholarshipFormState[typeof key]);
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = parseForm(form);
    if ("errors" in parsed) {
      setErrors(parsed.errors);
      setSaveError("Please fix the highlighted fields.");
      return;
    }
    setErrors({});
    setSaveError(null);
    mutation.mutate(parsed.data);
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !mutation.isPending) onClose(); }}>
      <DialogContent className="flex max-h-[92vh] w-[calc(100%-2rem)] max-w-3xl flex-col overflow-hidden p-0">
        <DialogHeader className="border-b px-5 py-4 pr-12 text-left">
          <DialogTitle>{scholarship ? "Edit scholarship" : "Add a scholarship"}</DialogTitle>
          <DialogDescription>Set its details, eligibility rules, required documents, and availability.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-5">
            {saveError && <p role="alert" className="rounded-xl bg-destructive-soft p-3 text-sm font-medium text-destructive">{saveError}</p>}

            <section>
              <h3 className="mb-3 text-sm font-semibold text-primary-deep">Basic details</h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Scholarship name" error={errors.name}>
                  <Input id="scholarship-name" value={form.name} maxLength={160} onChange={(e) => set("name", e.target.value)} />
                </Field>
                <Field label="Provider" error={errors.provider}>
                  <Input id="scholarship-provider" value={form.provider} maxLength={160} onChange={(e) => set("provider", e.target.value)} />
                </Field>
                <Field label="Application deadline" error={errors.deadline}>
                  <Input id="scholarship-deadline" type="date" value={form.deadline} onChange={(e) => set("deadline", e.target.value)} />
                </Field>
                <Field label="Available slots" hint="Use 0 when slots are not limited." error={errors.slots}>
                  <Input id="scholarship-slots" inputMode="numeric" value={form.slots} maxLength={6} onChange={(e) => set("slots", e.target.value)} />
                </Field>
                <div className="sm:col-span-2">
                  <Field label="Description" error={errors.description}>
                    <Textarea id="scholarship-description" rows={4} value={form.description} maxLength={3000} onChange={(e) => set("description", e.target.value)} />
                  </Field>
                </div>
                <label className="flex cursor-pointer items-center justify-between rounded-xl border bg-card p-3 sm:col-span-2">
                  <span>
                    <span className="block text-sm font-medium">Open for student applications</span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">Inactive scholarships remain visible to administrators only.</span>
                  </span>
                  <Switch checked={form.is_active} onCheckedChange={(checked) => set("is_active", checked)} aria-label="Open for student applications" />
                </label>
              </div>
            </section>

            <section className="border-t pt-5">
              <h3 className="text-sm font-semibold text-primary-deep">Eligibility rules</h3>
              <p className="mt-1 text-xs text-muted-foreground">Leave GWA or income blank, and year levels or courses unchecked, to make that rule open to everyone.</p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <Field label="Maximum GWA" hint="1.00 is highest; e.g. 1.75 means 1.75 or better." error={errors.min_gwa}>
                  <Input id="scholarship-gwa" inputMode="decimal" placeholder="No GWA requirement" value={form.min_gwa} maxLength={4} onChange={(e) => set("min_gwa", e.target.value)} />
                </Field>
                <Field label="Maximum family monthly income (PHP)" error={errors.max_monthly_income}>
                  <Input id="scholarship-income" inputMode="numeric" placeholder="No income limit" value={form.max_monthly_income} maxLength={10} onChange={(e) => set("max_monthly_income", e.target.value)} />
                </Field>
              </div>

              <fieldset className="mt-5">
                <legend className="text-sm font-medium">Allowed year levels</legend>
                <div className="mt-2 flex flex-wrap gap-2">
                  {YEAR_LEVELS.map((year) => (
                    <label key={year} className="flex cursor-pointer items-center gap-2 rounded-lg border bg-card px-3 py-2 text-sm">
                      <Checkbox checked={form.allowed_year_levels.includes(year)} onCheckedChange={(checked) => toggle("allowed_year_levels", year, checked === true)} />
                      {yearLabel(year)}
                    </label>
                  ))}
                </div>
                {errors.allowed_year_levels && <p className="mt-1 text-xs text-destructive">{errors.allowed_year_levels}</p>}
              </fieldset>

              <fieldset className="mt-5">
                <legend className="text-sm font-medium">Allowed courses</legend>
                <div className="mt-2 grid gap-2 rounded-xl border p-3 sm:grid-cols-2">
                  {ALL_COURSES.map((course) => (
                    <label key={course} className="flex cursor-pointer items-start gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-secondary">
                      <Checkbox className="mt-0.5" checked={form.allowed_courses.includes(course)} onCheckedChange={(checked) => toggle("allowed_courses", course, checked === true)} />
                      {course}
                    </label>
                  ))}
                </div>
                {errors.allowed_courses && <p className="mt-1 text-xs text-destructive">{errors.allowed_courses}</p>}
              </fieldset>

              <fieldset className="mt-5">
                <legend className="text-sm font-medium">Required special categories</legend>
                <p className="mt-1 text-xs text-muted-foreground">When several are selected, the student needs at least one of them.</p>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {CATEGORIES.map((category) => (
                    <label key={category.key} className="flex cursor-pointer items-center gap-2 rounded-lg border bg-card px-3 py-2 text-sm">
                      <Checkbox checked={form.required_categories.includes(category.key)} onCheckedChange={(checked) => toggle("required_categories", category.key, checked === true)} />
                      {category.label}
                    </label>
                  ))}
                </div>
                {errors.required_categories && <p className="mt-1 text-xs text-destructive">{errors.required_categories}</p>}
              </fieldset>
            </section>

            <section className="border-t pt-5">
              <Field label="Required documents" hint="Enter one document name per line. Leave blank if no uploads are required." error={errors.required_documents}>
                <Textarea id="scholarship-documents" rows={5} placeholder={"Certificate of Registration\nTranscript of Records"} value={form.required_documents} onChange={(e) => set("required_documents", e.target.value)} />
              </Field>
            </section>
          </div>
          <DialogFooter className="gap-2 border-t bg-card px-5 py-4 sm:space-x-0">
            <Button type="button" variant="outline" disabled={mutation.isPending} onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? <Loader2 className="animate-spin" /> : <Save />}
              {scholarship ? "Save changes" : "Add scholarship"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function parseForm(form: ScholarshipFormState): { data: ScholarshipPayload } | { errors: FormErrors } {
  const parsed = scholarshipFormSchema.safeParse(form);
  if (parsed.success) return { data: parsed.data };
  const errors: FormErrors = {};
  for (const issue of parsed.error.issues) {
    const key = issue.path[0] as keyof ScholarshipFormState;
    if (!errors[key]) errors[key] = issue.message;
  }
  return { errors };
}

function Field({ label, hint, error, children }: { label: string; hint?: string | undefined; error?: string | undefined; children: ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium">{label}</span>
      {children}
      {error ? <span className="block text-xs font-medium text-destructive">{error}</span> : hint ? <span className="block text-xs text-muted-foreground">{hint}</span> : null}
    </label>
  );
}
