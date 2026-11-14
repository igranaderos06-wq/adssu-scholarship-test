import { Link } from "@tanstack/react-router";
import { ArrowRight, CalendarDays, CheckCircle2, Users, XCircle } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/constants";
import { STATUS_LABEL, type EligibilityResult } from "@/lib/eligibility";
import type { Scholarship } from "@/lib/queries";

const VARIANT = { eligible: "eligible", almost: "almost", not_eligible: "ineligible" } as const;

export function EligibilityBadge({ status }: { status: EligibilityResult["status"] }) {
  return <Badge variant={VARIANT[status]}>{STATUS_LABEL[status]}</Badge>;
}

export function ScholarshipCard({ s, result }: { s: Scholarship; result: EligibilityResult }) {
  return (
    <article className="card-surface flex flex-col p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-lg font-semibold text-primary-deep">
            <Link to="/scholarships/$id" params={{ id: s.id }} className="hover:underline">{s.name}</Link>
          </h3>
          <p className="text-xs text-muted-foreground">{s.provider}</p>
        </div>
        <EligibilityBadge status={result.status} />
      </div>
      {result.missed[0] && (
        <p className="mt-3 rounded-lg bg-muted px-3 py-2 text-xs font-medium text-foreground">{result.missed[0].detail}</p>
      )}
      <ul className="mt-3 space-y-1.5 text-xs">
        {result.rules.map((r) => (
          <li key={r.key} className="flex items-start gap-2">
            {r.met ? (
              <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-success" />
            ) : (
              <XCircle className="mt-0.5 size-3.5 shrink-0 text-destructive" />
            )}
            <span className={r.met ? "text-muted-foreground" : "text-foreground"}>
              <strong>{r.label}:</strong> {r.detail}
            </span>
          </li>
        ))}
        {result.rules.length === 0 && <li className="text-muted-foreground">Open to all ADSSU students.</li>}
      </ul>
      <div className="mt-auto flex items-center gap-4 border-t pt-3 text-xs text-muted-foreground [margin-top:1rem]">
        <span className="flex items-center gap-1"><CalendarDays className="size-3.5" /> Due {formatDate(s.deadline)}</span>
        <span className="flex items-center gap-1"><Users className="size-3.5" /> {s.slots} slots</span>
        <Link to="/scholarships/$id" params={{ id: s.id }} className="ml-auto flex items-center gap-1 font-semibold text-primary hover:underline">
          Details <ArrowRight className="size-3.5" />
        </Link>
      </div>
    </article>
  );
}
