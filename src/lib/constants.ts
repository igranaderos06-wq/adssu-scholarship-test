// Sample ADSSU colleges and programs (prototype data).
export const COLLEGES: { name: string; courses: string[] }[] = [
  {
    name: "College of Agriculture and Agri-Industries",
    courses: [
      "BS Agriculture",
      "BS Agricultural and Biosystems Engineering",
      "BS Agri-business",
      "BS Animal Science",
      "BS Forestry",
      "BS Environmental Science",
    ],
  },
  {
    name: "College of Engineering and Information Technology",
    courses: [
      "BS Civil Engineering",
      "BS Computer Engineering",
      "BS Electrical Engineering",
      "BS Information Technology",
      "BS Computer Science",
      "BS Information Systems",
    ],
  },
  {
    name: "College of Teacher Education",
    courses: [
      "Bachelor of Elementary Education",
      "Bachelor of Secondary Education",
      "Bachelor of Early Childhood Education",
      "Bachelor of Physical Education",
    ],
  },
  {
    name: "College of Business and Management",
    courses: [
      "BS Business Administration",
      "BS Hospitality Management",
      "BS Tourism Management",
      "BS Entrepreneurship",
      "BS Accountancy",
    ],
  },
  {
    name: "College of Arts and Sciences",
    courses: [
      "BS Biology",
      "BS Psychology",
      "BA English Language Studies",
      "BA Communication",
      "BS Criminology",
      "BS Mathematics",
    ],
  },
  {
    name: "College of Nursing and Allied Health Sciences",
    courses: ["BS Nursing", "BS Midwifery", "BS Medical Technology", "BS Pharmacy"],
  },
];

export const ALL_COURSES = COLLEGES.flatMap((c) => c.courses);

export const YEAR_LEVELS = [1, 2, 3, 4, 5] as const;

export function yearLabel(n: number): string {
  const suffix = n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th";
  return `${n}${suffix} year`;
}

export type IncomeBracket = "below_10k" | "10k_20k" | "20k_40k" | "40k_80k" | "above_80k";

// `max` is the highest monthly family income (PHP) a student in the bracket may have.
export const INCOME_BRACKETS: { value: IncomeBracket; label: string; max: number }[] = [
  { value: "below_10k", label: "Below ₱10,000", max: 10000 },
  { value: "10k_20k", label: "₱10,001 – ₱20,000", max: 20000 },
  { value: "20k_40k", label: "₱20,001 – ₱40,000", max: 40000 },
  { value: "40k_80k", label: "₱40,001 – ₱80,000", max: 80000 },
  { value: "above_80k", label: "Above ₱80,000", max: Number.POSITIVE_INFINITY },
];

export const RESIDENCY_OPTIONS = [
  "Agusan del Sur",
  "Other Caraga province",
  "Outside Caraga Region",
] as const;

export type CategoryKey = "pwd" | "indigenous" | "working_student" | "solo_parent_child";

export const CATEGORIES: { key: CategoryKey; label: string; profileField: string }[] = [
  { key: "pwd", label: "Person with disability (PWD)", profileField: "is_pwd" },
  { key: "indigenous", label: "Indigenous person (IP)", profileField: "is_indigenous" },
  { key: "working_student", label: "Working student", profileField: "is_working_student" },
  { key: "solo_parent_child", label: "Child of a solo parent", profileField: "is_solo_parent_child" },
];

export const CATEGORY_SHORT: Record<CategoryKey, string> = {
  pwd: "PWD",
  indigenous: "Indigenous person",
  working_student: "Working student",
  solo_parent_child: "Solo parent's child",
};

export function peso(n: number): string {
  return `₱${n.toLocaleString("en-PH")}`;
}

/** Formats a date or "YYYY-MM-DD" string for display in the Philippines. */
export function formatDate(value: string | Date, withTime = false): string {
  const d = typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00`) : new Date(value);
  return d.toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
    ...(withTime ? { hour: "numeric", minute: "2-digit" } : {}),
  });
}

/** Today's date as "YYYY-MM-DD" in the student's local time. */
export function todayISO(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
