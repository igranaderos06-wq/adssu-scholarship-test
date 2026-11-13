import type { Tables } from "@/integrations/supabase/types";

export type Profile = Tables<"profiles">;

const REQUIRED_FIELDS: { key: keyof Profile; label: string }[] = [
  { key: "full_name", label: "Full name" },
  { key: "student_id", label: "Student ID" },
  { key: "gwa", label: "GWA" },
  { key: "year_level", label: "Year level" },
  { key: "college", label: "College" },
  { key: "course", label: "Course" },
  { key: "income_bracket", label: "Family income" },
  { key: "residency", label: "Residency" },
];

export function profileCompletion(profile: Profile | null) {
  const missing = REQUIRED_FIELDS.filter((f) => {
    const v = profile?.[f.key];
    return v === null || v === undefined || v === "";
  });
  const done = REQUIRED_FIELDS.length - missing.length;
  return {
    percent: Math.round((done / REQUIRED_FIELDS.length) * 100),
    missing: missing.map((m) => m.label),
  };
}
