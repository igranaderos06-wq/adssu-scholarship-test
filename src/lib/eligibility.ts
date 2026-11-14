import {
  CATEGORY_SHORT,
  INCOME_BRACKETS,
  peso,
  yearLabel,
  type CategoryKey,
} from "./constants";

export interface MatchProfile {
  gwa: number | null;
  year_level: number | null;
  course: string | null;
  income_bracket: string | null;
  is_pwd: boolean;
  is_indigenous: boolean;
  is_working_student: boolean;
  is_solo_parent_child: boolean;
}

export interface MatchRules {
  min_gwa: number | null;
  max_monthly_income: number | null;
  allowed_year_levels: number[];
  allowed_courses: string[];
  required_categories: string[];
}

export type RuleKey = "gwa" | "income" | "year_level" | "course" | "category";
export type EligibilityStatus = "eligible" | "almost" | "not_eligible";

export interface RuleResult {
  key: RuleKey;
  label: string;
  met: boolean;
  /** Short explanation shown to the student. */
  detail: string;
}

export interface EligibilityResult {
  status: EligibilityStatus;
  rules: RuleResult[];
  missed: RuleResult[];
}

const CATEGORY_FLAG: Record<CategoryKey, keyof MatchProfile> = {
  pwd: "is_pwd",
  indigenous: "is_indigenous",
  working_student: "is_working_student",
  solo_parent_child: "is_solo_parent_child",
};

function listYears(years: number[]): string {
  return [...years].sort((a, b) => a - b).map(yearLabel).join(", ");
}

/**
 * Philippine grading: 1.00 is the highest grade, so a student meets a GWA rule
 * when their GWA is numerically less than or equal to the minimum required.
 */
export function evaluateEligibility(profile: MatchProfile | null, rules: MatchRules): EligibilityResult {
  const results: RuleResult[] = [];

  if (rules.min_gwa != null) {
    const req = Number(rules.min_gwa).toFixed(2);
    const gwa = profile?.gwa;
    if (gwa == null) {
      results.push({ key: "gwa", label: "GWA", met: false, detail: `Requires GWA of ${req} or better (add your GWA to your profile)` });
    } else {
      const met = Number(gwa) <= Number(rules.min_gwa);
      results.push({
        key: "gwa",
        label: "GWA",
        met,
        detail: met
          ? `Your GWA of ${Number(gwa).toFixed(2)} meets the ${req} requirement`
          : `Requires GWA of ${req} or better (yours is ${Number(gwa).toFixed(2)})`,
      });
    }
  }

  if (rules.max_monthly_income != null) {
    const limit = peso(rules.max_monthly_income);
    const bracket = INCOME_BRACKETS.find((b) => b.value === profile?.income_bracket);
    if (!bracket) {
      results.push({ key: "income", label: "Family income", met: false, detail: `Requires family monthly income of ${limit} or below (add your income bracket)` });
    } else {
      const met = bracket.max <= rules.max_monthly_income;
      results.push({
        key: "income",
        label: "Family income",
        met,
        detail: met
          ? `Your family income is within the ${limit} limit`
          : `Requires family monthly income of ${limit} or below`,
      });
    }
  }

  if (rules.allowed_year_levels.length > 0) {
    const years = listYears(rules.allowed_year_levels);
    const yl = profile?.year_level;
    if (yl == null) {
      results.push({ key: "year_level", label: "Year level", met: false, detail: `Open to ${years} students only (add your year level)` });
    } else {
      const met = rules.allowed_year_levels.includes(yl);
      results.push({
        key: "year_level",
        label: "Year level",
        met,
        detail: met ? `Open to ${yearLabel(yl)} students` : `Open to ${years} students only`,
      });
    }
  }

  if (rules.allowed_courses.length > 0) {
    const course = profile?.course;
    if (!course) {
      results.push({ key: "course", label: "Course", met: false, detail: "Open to selected courses only (add your course)" });
    } else {
      const met = rules.allowed_courses.includes(course);
      results.push({
        key: "course",
        label: "Course",
        met,
        detail: met ? `${course} is an eligible course` : `Not open to ${course}`,
      });
    }
  }

  if (rules.required_categories.length > 0) {
    const cats = rules.required_categories.filter((c): c is CategoryKey => c in CATEGORY_FLAG);
    const names = cats.map((c) => CATEGORY_SHORT[c]);
    const met = !!profile && cats.some((c) => profile[CATEGORY_FLAG[c]] === true);
    results.push({
      key: "category",
      label: "Special category",
      met,
      detail: met
        ? `You qualify under: ${names.join(" / ")}`
        : names.length > 1
          ? `Requires one of: ${names.join(", ")}`
          : `Requires ${names[0]} status`,
    });
  }

  const missed = results.filter((r) => !r.met);
  const status: EligibilityStatus =
    missed.length === 0 ? "eligible" : missed.length === 1 ? "almost" : "not_eligible";

  return { status, rules: results, missed };
}

export const STATUS_LABEL: Record<EligibilityStatus, string> = {
  eligible: "Eligible",
  almost: "Almost eligible",
  not_eligible: "Not eligible",
};

export const STATUS_ORDER: Record<EligibilityStatus, number> = { eligible: 0, almost: 1, not_eligible: 2 };

/** Database rows store numeric GWA values as strings; normalize before matching. */
export function matchScholarship(
  profile: (Omit<MatchProfile, "gwa"> & { gwa: number | string | null }) | null,
  scholarship: Omit<MatchRules, "min_gwa"> & { min_gwa: number | string | null },
): EligibilityResult {
  return evaluateEligibility(
    profile ? { ...profile, gwa: profile.gwa == null ? null : Number(profile.gwa) } : null,
    { ...scholarship, min_gwa: scholarship.min_gwa == null ? null : Number(scholarship.min_gwa) },
  );
}
