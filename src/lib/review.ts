import type { ApplicationStatus } from "@/lib/applications";

export type ReviewDecision = "under_review" | "approved" | "rejected" | "needs_revision";

export const REVIEW_REMARKS_MAX = 1000;

/** Statuses the review list shows; drafts stay private to the student until submitted. */
export const REVIEWABLE_LIST_STATUSES: ApplicationStatus[] = [
  "submitted",
  "under_review",
  "needs_revision",
  "approved",
  "rejected",
];

/** Decisions an admin can take from the current status. Mirrors the database guard. */
export function availableDecisions(status: ApplicationStatus): ReviewDecision[] {
  if (status === "submitted") return ["under_review", "approved", "needs_revision", "rejected"];
  if (status === "under_review") return ["approved", "needs_revision", "rejected"];
  return [];
}

export function remarksRequired(decision: ReviewDecision) {
  return decision === "rejected" || decision === "needs_revision";
}

/** Returns an error message, or null when the decision can be saved. */
export function validateDecision(
  status: ApplicationStatus,
  decision: ReviewDecision,
  remarks: string,
): string | null {
  if (!availableDecisions(status).includes(decision)) return "This action isn't available for the current status.";
  const trimmed = remarks.trim();
  if (remarksRequired(decision) && trimmed.length === 0) {
    return decision === "rejected"
      ? "Add remarks explaining why the application was rejected."
      : "Add remarks telling the student what to revise.";
  }
  if (trimmed.length > REVIEW_REMARKS_MAX) return `Remarks must be ${REVIEW_REMARKS_MAX} characters or fewer.`;
  return null;
}

export type DocKind = "image" | "pdf" | "other";
export function documentKind(mime: string): DocKind {
  if (mime === "image/jpeg" || mime === "image/png") return "image";
  if (mime === "application/pdf") return "pdf";
  return "other";
}
