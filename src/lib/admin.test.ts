import { describe, expect, it } from "vitest";

import { scholarshipFormSchema, scholarshipToForm, summarizeAdminApplications } from "./admin";

const scholarships = [
  { id: "s1", name: "Academic Excellence Grant" },
  { id: "s2", name: "Working Student Aid" },
];

describe("administrator application statistics", () => {
  it("counts unique applicants and excludes drafts", () => {
    const stats = summarizeAdminApplications([
      { user_id: "u1", scholarship_id: "s1", status: "submitted" },
      { user_id: "u1", scholarship_id: "s2", status: "under_review" },
      { user_id: "u2", scholarship_id: "s1", status: "approved" },
      { user_id: "u3", scholarship_id: "s2", status: "draft" },
    ], scholarships);

    expect(stats.totalApplicants).toBe(2);
    expect(stats.totalApplications).toBe(3);
  });

  it("counts submitted and under-review applications as pending", () => {
    const stats = summarizeAdminApplications([
      { user_id: "u1", scholarship_id: "s1", status: "submitted" },
      { user_id: "u2", scholarship_id: "s1", status: "under_review" },
      { user_id: "u3", scholarship_id: "s1", status: "needs_revision" },
    ], scholarships);

    expect(stats.pendingReviews).toBe(2);
  });

  it("counts approved and rejected applications separately", () => {
    const stats = summarizeAdminApplications([
      { user_id: "u1", scholarship_id: "s1", status: "approved" },
      { user_id: "u2", scholarship_id: "s1", status: "approved" },
      { user_id: "u3", scholarship_id: "s1", status: "rejected" },
    ], scholarships);

    expect(stats.approved).toBe(2);
    expect(stats.rejected).toBe(1);
  });

  it("charts non-draft applications per scholarship and keeps zero-count scholarships", () => {
    const stats = summarizeAdminApplications([
      { user_id: "u1", scholarship_id: "s1", status: "submitted" },
      { user_id: "u2", scholarship_id: "s1", status: "approved" },
      { user_id: "u3", scholarship_id: "s2", status: "draft" },
    ], scholarships);

    expect(stats.perScholarship.map((s) => s.applications)).toEqual([2, 0]);
  });
});

describe("scholarship editor validation", () => {
  const valid = {
    ...scholarshipToForm(),
    name: "Academic Excellence Grant",
    provider: "ADSSU",
    description: "Support for students with excellent grades.",
    deadline: "2027-01-31",
    slots: "25",
    min_gwa: "1.75",
    max_monthly_income: "40000",
    required_documents: "Certificate of Registration\nTranscript of Records",
  };

  it("accepts complete eligibility rules and converts numbers and documents", () => {
    const parsed = scholarshipFormSchema.safeParse(valid);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.slots).toBe(25);
      expect(parsed.data.min_gwa).toBe(1.75);
      expect(parsed.data.max_monthly_income).toBe(40000);
      expect(parsed.data.required_documents).toEqual(["Certificate of Registration", "Transcript of Records"]);
    }
  });

  it("rejects a GWA outside 1.00 to 5.00", () => {
    expect(scholarshipFormSchema.safeParse({ ...valid, min_gwa: "5.01" }).success).toBe(false);
  });

  it("requires slots to be a non-negative whole number", () => {
    expect(scholarshipFormSchema.safeParse({ ...valid, slots: "-1" }).success).toBe(false);
    expect(scholarshipFormSchema.safeParse({ ...valid, slots: "1.5" }).success).toBe(false);
  });

  it("rejects impossible deadlines", () => {
    expect(scholarshipFormSchema.safeParse({ ...valid, deadline: "2027-02-31" }).success).toBe(false);
  });

  it("rejects duplicate required documents", () => {
    const parsed = scholarshipFormSchema.safeParse({ ...valid, required_documents: "Student ID\nstudent id" });
    expect(parsed.success).toBe(false);
  });

  it("allows blank optional GWA and income rules", () => {
    const parsed = scholarshipFormSchema.safeParse({ ...valid, min_gwa: "", max_monthly_income: "" });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.min_gwa).toBeNull();
      expect(parsed.data.max_monthly_income).toBeNull();
    }
  });
});
