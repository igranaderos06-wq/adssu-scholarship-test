import type { Database } from "@/integrations/supabase/types";

export type ApplicationStatus = Database["public"]["Enums"]["application_status"];

export const APPLICATION_STATUS_LABEL: Record<ApplicationStatus, string> = {
  draft: "Draft",
  submitted: "Submitted",
  under_review: "Under Review",
  needs_revision: "Needs Revision",
  approved: "Approved",
  rejected: "Rejected",
};

export const APPLICATION_STATUS_BADGE: Record<
  ApplicationStatus,
  "muted" | "info" | "gold" | "almost" | "eligible" | "ineligible"
> = {
  draft: "muted",
  submitted: "info",
  under_review: "gold",
  needs_revision: "almost",
  approved: "eligible",
  rejected: "ineligible",
};

export const APPLICATION_STATUS_HINT: Record<ApplicationStatus, string> = {
  draft: "Saved but not yet sent. You can still edit it.",
  submitted: "Sent to the scholarship office.",
  under_review: "The scholarship office is reviewing your documents.",
  needs_revision: "Please update your application based on the remarks.",
  approved: "Congratulations! Your application was approved.",
  rejected: "Your application was not approved this time.",
};

export function isEditable(status: ApplicationStatus | null | undefined) {
  return status == null || status === "draft" || status === "needs_revision";
}

// Upload rules: PDF, JPG or PNG up to 5 MB.
export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_MIME = ["application/pdf", "image/jpeg", "image/png"] as const;
const ALLOWED_EXT = ["pdf", "jpg", "jpeg", "png"];

export function validateUpload(file: { name: string; type: string; size: number }): string | null {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!ALLOWED_MIME.includes(file.type as (typeof ALLOWED_MIME)[number]) || !ALLOWED_EXT.includes(ext)) {
    return "Only PDF, JPG, or PNG files are allowed.";
  }
  if (file.size <= 0) return "This file is empty.";
  if (file.size > MAX_FILE_BYTES) return "File is too large. Maximum size is 5 MB.";
  return null;
}

export function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export function safeFileName(name: string) {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  const base = name
    .slice(0, name.length - ext.length - 1)
    .replace(/[^a-zA-Z0-9-_]+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 60);
  return `${base || "document"}.${ext}`;
}

export function isDeadlinePassed(deadline: string, today: string) {
  return deadline < today;
}

/**
 * Reasons a student cannot submit yet. Empty list = ready to submit.
 * Rules: must be eligible, deadline not passed, every required document uploaded,
 * and details confirmed.
 */
export function submitBlockers(input: {
  eligible: boolean;
  deadline: string;
  today: string;
  requiredDocuments: string[];
  uploadedRequirements: string[];
  confirmed: boolean;
}): string[] {
  const reasons: string[] = [];
  if (!input.eligible) reasons.push("You are not eligible for this scholarship based on your profile.");
  if (isDeadlinePassed(input.deadline, input.today)) reasons.push("The application deadline has passed.");
  const missing = input.requiredDocuments.filter((d) => !input.uploadedRequirements.includes(d));
  if (missing.length > 0) reasons.push(`Upload all required documents (${missing.length} missing).`);
  if (!input.confirmed) reasons.push("Confirm that your details are correct.");
  return reasons;
}
