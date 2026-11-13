import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useMemo, useState } from "react";

import { AppShell } from "@/components/app-shell";
import { ScholarshipCard } from "@/components/eligibility-card";
import { Input } from "@/components/ui/input";
import { CATEGORIES } from "@/lib/constants";
import { evaluateEligibility, STATUS_ORDER, type EligibilityStatus } from "@/lib/eligibility";
import { profileCompletion } from "@/lib/profile";
import { currentUserQuery, requireStudent, scholarshipsQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/scholarships")({
  beforeLoad: ({ context }) => requireStudent(context.queryClient),
  loader: ({ context }) => context.queryClient.ensureQueryData(scholarshipsQuery),
  head: () => ({
    meta: [
      { title: "Scholarships — ADSSU Scholarship Match" },
      { name: "description", content: "Browse ADSSU scholarships with your personal eligibility status." },
      { property: "og:title", content: "Scholarships — ADSSU Scholarship Match" },
      { property: "og:description", content: "Browse ADSSU scholarships with your personal eligibility status." },
    ],
  }),
  component: ScholarshipsPage,
});

const FILTERS: { value: EligibilityStatus | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "eligible", label: "Eligible" },
  { value: "almost", label: "Almost eligible" },
  { value: "not_eligible", label: "Not eligible" },
];

function ScholarshipsPage() {
  const { data: me } = useSuspenseQuery(currentUserQuery);
  const { data: scholarships } = useSuspenseQuery(scholarshipsQuery);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<EligibilityStatus | "all">("all");
  const [category, setCategory] = useState<string>("any");
  const profile = me?.profile ?? null;
  const completion = profileCompletion(profile);

  const items = useMemo(() => {
    const term = q.trim().toLowerCase();
    return scholarships
      .map((s) => ({ s, result: evaluateEligibility(profile ? { ...profile, gwa: profile.gwa == null ? null : Number(profile.gwa) } : null, { ...s, min_gwa: s.min_gwa == null ? null : Number(s.min_gwa) }) }))
      .filter(({ s, result }) =>
        (status === "all" || result.status === status) &&
        (category === "any" || s.required_categories.includes(category)) &&
        (!term || `${s.name} ${s.provider} ${s.description}`.toLowerCase().includes(term)),
      )
      .sort((a, b) => STATUS_ORDER[a.result.status] - STATUS_ORDER[b.result.status]);
  }, [scholarships, profile, q, status, category]);

  return (
    <AppShell title="Scholarships" subtitle="Each scholarship is checked against your profile.">
      {completion.percent < 100 && (
        <div className="mb-5 rounded-2xl border border-warning/40 bg-warning-soft p-4 text-sm text-warning-foreground">
          Your profile is {completion.percent}% complete. <Link to="/profile" className="font-semibold underline">Complete it</Link> for accurate matching.
        </div>
      )}
      <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value.slice(0, 100))} placeholder="Search scholarships" className="h-11 rounded-xl pl-9" />
        </div>
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="h-11 rounded-xl border border-input bg-card px-3 text-sm" aria-label="Category filter">
          <option value="any">Any category</option>
          {CATEGORIES.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
        </select>
      </div>
      <div className="mb-5 flex gap-2 overflow-x-auto pb-1">
        {FILTERS.map((f) => (
          <button key={f.value} onClick={() => setStatus(f.value)} className={cn("shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors", status === f.value ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:bg-secondary")}>
            {f.label}
          </button>
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {items.map(({ s, result }) => <ScholarshipCard key={s.id} s={s} result={result} />)}
      </div>
      {items.length === 0 && <p className="py-12 text-center text-sm text-muted-foreground">No scholarships match your filters.</p>}
    </AppShell>
  );
}
