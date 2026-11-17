import { Link } from "@tanstack/react-router";
import { CheckCircle2, UserRound } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

type Completion = { percent: number; done: number; total: number; missing: string[] };

/** Profile completion bar. "banner" is a slim nudge; "card" is the full summary. */
export function ProfileProgress({
  completion,
  variant = "card",
  showLink = true,
  className,
}: {
  completion: Completion;
  variant?: "card" | "banner";
  showLink?: boolean;
  className?: string;
}) {
  const complete = completion.percent === 100;
  const label = `Profile ${completion.percent}% complete`;

  if (variant === "banner") {
    return (
      <div className={cn("rounded-2xl border border-gold/40 bg-gold-soft p-4", className)}>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-gold-foreground">{label}</p>
            <p className="truncate text-xs text-gold-foreground/80">
              Add {completion.missing.join(", ")} for accurate matches.
            </p>
          </div>
          {showLink && (
            <Button asChild size="sm" className="shrink-0">
              <Link to="/profile">Complete</Link>
            </Button>
          )}
        </div>
        <Progress value={completion.percent} aria-label={label} className="mt-3 h-2 bg-card" />
      </div>
    );
  }

  return (
    <div className={cn("card-surface p-5", className)}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-muted-foreground">Profile completion</p>
        <span className={cn("grid size-8 shrink-0 place-items-center rounded-full", complete ? "bg-success-soft text-success" : "bg-primary-soft text-primary")}>
          {complete ? <CheckCircle2 className="size-4" /> : <UserRound className="size-4" />}
        </span>
      </div>
      <p className="mt-1 font-display text-3xl font-semibold text-primary-deep">
        {completion.percent}%
        <span className="ml-2 font-sans text-xs font-medium text-muted-foreground">
          {completion.done} of {completion.total} details
        </span>
      </p>
      <Progress value={completion.percent} aria-label={label} className="mt-3 h-2.5" />
      {complete ? (
        <p className="mt-2 text-xs text-success">Your profile is complete.</p>
      ) : (
        <p className="mt-2 text-xs text-muted-foreground">Missing: {completion.missing.join(", ")}</p>
      )}
      {showLink && (
        <Button asChild size="sm" variant="outline" className="mt-4">
          <Link to="/profile">{complete ? "Edit profile" : "Complete profile"}</Link>
        </Button>
      )}
    </div>
  );
}
