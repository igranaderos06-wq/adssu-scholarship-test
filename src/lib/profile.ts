import type { Tables } from "@/integrations/supabase/types";

export type Profile = Tables<"profiles">;

type RequiredKey = "full_name" | "student_id" | "gwa" | "year_level" | "college" | "course" | "income_bracket" | "residency";

export const REQUIRED_PROFILE_FIELDS: { key: RequiredKey; label: string }[] = [
  { key: "full_name", label: "Full name" },
  { key: "student_id", label: "Student ID" },
  { key: "gwa", label: "GWA" },
  { key: "year_level", label: "Year level" },
  { key: "college", label: "College" },
  { key: "course", label: "Course" },
  { key: "income_bracket", label: "Family income" },
  { key: "residency", label: "Residency" },
];

/** Share of the matching fields that are filled in. Accepts a saved profile or live form values. */
export function profileCompletion(profile: Partial<Record<RequiredKey, unknown>> | null) {
  const missing = REQUIRED_PROFILE_FIELDS.filter((f) => {
    const v = profile?.[f.key];
    return v === null || v === undefined || (typeof v === "string" && v.trim() === "");
  });
  const done = REQUIRED_PROFILE_FIELDS.length - missing.length;
  return {
    percent: Math.round((done / REQUIRED_PROFILE_FIELDS.length) * 100),
    done,
    total: REQUIRED_PROFILE_FIELDS.length,
    missing: missing.map((m) => m.label),
  };
}
