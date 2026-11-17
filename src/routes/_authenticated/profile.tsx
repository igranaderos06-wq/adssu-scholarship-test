import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Loader2, Save } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { AppShell } from "@/components/app-shell";
import { ProfileProgress } from "@/components/profile-progress";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { CATEGORIES, COLLEGES, INCOME_BRACKETS, RESIDENCY_OPTIONS, YEAR_LEVELS, yearLabel } from "@/lib/constants";
import { profileCompletion, type Profile } from "@/lib/profile";
import { currentUserQuery, requireStudent } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/profile")({
  beforeLoad: ({ context }) => requireStudent(context.queryClient),
  head: () => ({
    meta: [
      { title: "My profile — ADSSU Scholarship Match" },
      { name: "description", content: "Update your GWA, year level, course, income and categories for accurate scholarship matching." },
      { property: "og:title", content: "My profile — ADSSU Scholarship Match" },
      { property: "og:description", content: "Update your GWA, year level, course, income and categories for accurate scholarship matching." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ProfilePage,
});

const profileSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, "Enter your full name")
    .max(120, "Name must be under 120 characters")
    .regex(/^[\p{L} .,'-]+$/u, "Use letters, spaces, and . , ' - only"),
  gwa: z
    .string()
    .trim()
    .regex(/^\d(\.\d{1,2})?$/, "Enter your GWA like 1.75")
    .refine((v) => Number(v) >= 1 && Number(v) <= 5, "GWA must be between 1.00 and 5.00"),
  year_level: z.coerce.number().int().min(1, "Choose your year level").max(5),
  college: z.string().min(1, "Choose your college"),
  course: z.string().min(1, "Choose your course"),
  income_bracket: z.enum(["below_10k", "10k_20k", "20k_40k", "40k_80k", "above_80k"], { message: "Choose your family income" }),
  residency: z.string().min(1, "Choose your residency"),
});

type FormState = {
  full_name: string;
  gwa: string;
  year_level: string;
  college: string;
  course: string;
  income_bracket: string;
  residency: string;
  is_pwd: boolean;
  is_indigenous: boolean;
  is_working_student: boolean;
  is_solo_parent_child: boolean;
};

function toForm(p: Profile | null): FormState {
  return {
    full_name: p?.full_name ?? "",
    gwa: p?.gwa == null ? "" : Number(p.gwa).toFixed(2),
    year_level: p?.year_level == null ? "" : String(p.year_level),
    college: p?.college ?? "",
    course: p?.course ?? "",
    income_bracket: p?.income_bracket ?? "",
    residency: p?.residency ?? "",
    is_pwd: p?.is_pwd ?? false,
    is_indigenous: p?.is_indigenous ?? false,
    is_working_student: p?.is_working_student ?? false,
    is_solo_parent_child: p?.is_solo_parent_child ?? false,
  };
}

const selectClass =
  "h-11 w-full rounded-xl border border-input bg-card px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-60";

function ProfilePage() {
  const { data: me } = useSuspenseQuery(currentUserQuery);
  const queryClient = useQueryClient();
  const profile = me?.profile ?? null;
  const [form, setForm] = useState<FormState>(() => toForm(profile));
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [saving, setSaving] = useState(false);
  // Live: updates as the student fills in the form, before saving.
  const completion = profileCompletion({ ...form, student_id: profile?.student_id ?? null });
  const savedPercent = profileCompletion(profile).percent;
  const courses = COLLEGES.find((c) => c.name === form.college)?.courses ?? [];

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!me) return;
    const parsed = profileSchema.safeParse(form);
    if (!parsed.success) {
      const next: Partial<Record<keyof FormState, string>> = {};
      for (const issue of parsed.error.issues) {
        const k = issue.path[0] as keyof FormState;
        if (!next[k]) next[k] = issue.message;
      }
      setErrors(next);
      toast.error("Please fix the highlighted fields.");
      return;
    }
    if (!courses.includes(parsed.data.course)) {
      setErrors({ course: "Choose a course from your college" });
      return;
    }
    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .update({
        ...parsed.data,
        gwa: Number(parsed.data.gwa),
        is_pwd: form.is_pwd,
        is_indigenous: form.is_indigenous,
        is_working_student: form.is_working_student,
        is_solo_parent_child: form.is_solo_parent_child,
      })
      .eq("id", me.user.id);
    setSaving(false);
    if (error) {
      toast.error("Could not save your profile. Please try again.");
      return;
    }
    await queryClient.invalidateQueries({ queryKey: currentUserQuery.queryKey });
    toast.success("Profile saved. Your scholarship matches are updated.");
  }

  return (
    <AppShell title="My profile" subtitle="Scholarships are matched using these details.">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
        <form onSubmit={onSubmit} className="card-surface space-y-6 p-5 sm:p-6" noValidate>
          <section className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name" error={errors.full_name}>
              <Input value={form.full_name} maxLength={120} onChange={(e) => set("full_name", e.target.value)} className="h-11 rounded-xl" />
            </Field>
            <Field label="Student ID" hint="Contact the scholarship office to change this.">
              <Input value={profile?.student_id ?? ""} disabled className="h-11 rounded-xl" />
            </Field>
            <Field label="General weighted average (GWA)" hint="1.00 is the highest grade." error={errors.gwa}>
              <Input inputMode="decimal" placeholder="e.g. 1.75" value={form.gwa} maxLength={4} onChange={(e) => set("gwa", e.target.value)} className="h-11 rounded-xl" />
            </Field>
            <Field label="Year level" error={errors.year_level}>
              <select className={selectClass} value={form.year_level} onChange={(e) => set("year_level", e.target.value)}>
                <option value="">Select year level</option>
                {YEAR_LEVELS.map((y) => <option key={y} value={y}>{yearLabel(y)}</option>)}
              </select>
            </Field>
            <Field label="College" error={errors.college}>
              <select
                className={selectClass}
                value={form.college}
                onChange={(e) => {
                  set("college", e.target.value);
                  set("course", "");
                }}
              >
                <option value="">Select college</option>
                {COLLEGES.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
              </select>
            </Field>
            <Field label="Course" error={errors.course}>
              <select className={selectClass} value={form.course} disabled={!form.college} onChange={(e) => set("course", e.target.value)}>
                <option value="">{form.college ? "Select course" : "Choose a college first"}</option>
                {courses.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </Field>
            <Field label="Family monthly income" error={errors.income_bracket}>
              <select className={selectClass} value={form.income_bracket} onChange={(e) => set("income_bracket", e.target.value)}>
                <option value="">Select income bracket</option>
                {INCOME_BRACKETS.map((b) => <option key={b.value} value={b.value}>{b.label}</option>)}
              </select>
            </Field>
            <Field label="Residency" error={errors.residency}>
              <select className={selectClass} value={form.residency} onChange={(e) => set("residency", e.target.value)}>
                <option value="">Select residency</option>
                {RESIDENCY_OPTIONS.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </Field>
          </section>

          <section>
            <h2 className="text-sm font-semibold text-primary-deep">Special categories</h2>
            <p className="text-xs text-muted-foreground">Check all that apply. You may be asked for proof when you apply.</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {CATEGORIES.map((c) => {
                const key = c.profileField as "is_pwd" | "is_indigenous" | "is_working_student" | "is_solo_parent_child";
                return (
                  <label key={c.key} className="flex cursor-pointer items-center gap-3 rounded-xl border bg-card px-3 py-3 text-sm transition-colors hover:bg-secondary">
                    <Checkbox checked={form[key]} onCheckedChange={(v) => set(key, v === true)} />
                    {c.label}
                  </label>
                );
              })}
            </div>
          </section>

          <p className="rounded-xl bg-muted p-3 text-xs text-muted-foreground lg:hidden">
            Your information is used only to match you with scholarships, in line with the Data Privacy Act of 2012 (RA 10173).
          </p>

          <div className="flex justify-end border-t pt-4">
            <Button type="submit" disabled={saving} className="w-full sm:w-auto">
              {saving ? <Loader2 className="animate-spin" /> : <Save />} Save profile
            </Button>
          </div>
        </form>

        <aside className="order-first space-y-3 lg:sticky lg:top-10 lg:order-none lg:h-fit">
          <ProfileProgress completion={completion} showLink={false} />
          {completion.percent !== savedPercent && (
            <p className="rounded-xl bg-gold-soft p-3 text-xs text-gold-foreground">Save your profile to update your scholarship matches.</p>
          )}
          <p className="hidden rounded-xl bg-muted p-3 text-xs text-muted-foreground lg:block">
            Your information is used only to match you with scholarships, in line with the Data Privacy Act of 2012 (RA 10173).
          </p>
        </aside>
      </div>
    </AppShell>
  );
}

function Field({ label, hint, error, children }: { label: string; hint?: string | undefined; error?: string | undefined; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-sm font-medium">{label}</Label>
      {children}
      {error ? <p className="text-xs font-medium text-destructive">{error}</p> : hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}
