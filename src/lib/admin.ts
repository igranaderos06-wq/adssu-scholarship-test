import { z } from "zod";

import type { ApplicationStatus } from "@/lib/applications";
import { ALL_COURSES, CATEGORIES, YEAR_LEVELS } from "@/lib/constants";
import type { Scholarship } from "@/lib/queries";

export type AdminApplicationStatRow = {
  user_id: string;
  scholarship_id: string;
  status: ApplicationStatus;
};

/** Drafts are private student work and never count toward administrator statistics. */
export function summarizeAdminApplications(
  applications: AdminApplicationStatRow[],
  scholarships: Pick<Scholarship, "id" | "name">[],
) {
  const submitted = applications.filter((a) => a.status !== "draft");
  const countFor = (status: ApplicationStatus) => submitted.filter((a) => a.status === status).length;

  return {
    totalApplicants: new Set(submitted.map((a) => a.user_id)).size,
    totalApplications: submitted.length,
    pendingReviews: countFor("submitted") + countFor("under_review"),
    approved: countFor("approved"),
    rejected: countFor("rejected"),
    perScholarship: scholarships.map((s) => ({
      id: s.id,
      name: s.name,
      shortName: s.name.length > 24 ? `${s.name.slice(0, 23)}…` : s.name,
      applications: submitted.filter((a) => a.scholarship_id === s.id).length,
    })),
  };
}

export type ScholarshipFormState = {
  name: string;
  provider: string;
  description: string;
  deadline: string;
  slots: string;
  min_gwa: string;
  max_monthly_income: string;
  allowed_year_levels: number[];
  allowed_courses: string[];
  required_categories: string[];
  required_documents: string;
  is_active: boolean;
};

const categoryKeys = CATEGORIES.map((c) => c.key) as [string, ...string[]];
const validDate = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

export const scholarshipFormSchema = z.object({
  name: z.string().trim().min(2, "Enter the scholarship name.").max(160, "Keep the name under 160 characters."),
  provider: z.string().trim().min(2, "Enter the scholarship provider.").max(160, "Keep the provider under 160 characters."),
  description: z.string().trim().min(1, "Enter a short description.").max(3000, "Keep the description under 3,000 characters."),
  deadline: z.string().refine(validDate, "Enter a valid application deadline."),
  slots: z
    .string()
    .trim()
    .regex(/^\d+$/, "Slots must be a whole number of zero or more.")
    .refine((v) => Number(v) <= 100000, "Slots must be 100,000 or fewer.")
    .transform(Number),
  min_gwa: z
    .string()
    .trim()
    .refine((v) => v === "" || (/^\d(\.\d{1,2})?$/.test(v) && Number(v) >= 1 && Number(v) <= 5), "Use a GWA from 1.00 to 5.00, or leave it blank.")
    .transform((v) => (v === "" ? null : Number(v))),
  max_monthly_income: z
    .string()
    .trim()
    .refine((v) => v === "" || (/^\d+$/.test(v) && Number(v) > 0 && Number(v) <= 1000000000), "Enter a positive whole peso amount, or leave it blank.")
    .transform((v) => (v === "" ? null : Number(v))),
  allowed_year_levels: z
    .array(z.number().int())
    .refine((years) => years.every((y) => (YEAR_LEVELS as readonly number[]).includes(y)), "Choose valid year levels.")
    .refine((years) => new Set(years).size === years.length, "Year levels cannot be repeated."),
  allowed_courses: z
    .array(z.string())
    .refine((courses) => courses.every((c) => ALL_COURSES.includes(c)), "Choose courses from the list.")
    .refine((courses) => new Set(courses).size === courses.length, "Courses cannot be repeated."),
  required_categories: z.array(z.enum(categoryKeys)).refine((cats) => new Set(cats).size === cats.length, "Categories cannot be repeated."),
  required_documents: z
    .string()
    .transform((v) => v.split("\n").map((line) => line.trim()).filter(Boolean))
    .pipe(
      z
        .array(z.string().min(1).max(160, "Keep each document name under 160 characters."))
        .max(30, "Add no more than 30 required documents.")
        .refine((docs) => new Set(docs.map((d) => d.toLowerCase())).size === docs.length, "Required document names must be unique."),
    ),
  is_active: z.boolean(),
});

export type ScholarshipPayload = z.output<typeof scholarshipFormSchema>;

export function scholarshipToForm(scholarship?: Scholarship | null): ScholarshipFormState {
  return {
    name: scholarship?.name ?? "",
    provider: scholarship?.provider ?? "",
    description: scholarship?.description ?? "",
    deadline: scholarship?.deadline ?? "",
    slots: scholarship ? String(scholarship.slots) : "0",
    min_gwa: scholarship?.min_gwa == null ? "" : Number(scholarship.min_gwa).toFixed(2),
    max_monthly_income: scholarship?.max_monthly_income == null ? "" : String(scholarship.max_monthly_income),
    allowed_year_levels: scholarship?.allowed_year_levels ?? [],
    allowed_courses: scholarship?.allowed_courses ?? [],
    required_categories: scholarship?.required_categories ?? [],
    required_documents: scholarship?.required_documents.join("\n") ?? "",
    is_active: scholarship?.is_active ?? true,
  };
}
