import { describe, expect, it } from "vitest";

import { availableDecisions, validateDecision } from "./review";

describe("admin review rules", () => {
  it("submitted applications can be started, approved, sent back, or rejected", () => {
    expect(availableDecisions("submitted")).toEqual(["under_review", "approved", "needs_revision", "rejected"]);
  });

  it("under-review applications can be approved, sent back, or rejected", () => {
    expect(availableDecisions("under_review")).toEqual(["approved", "needs_revision", "rejected"]);
  });

  it("drafts, revisions in progress, and final decisions cannot be reviewed", () => {
    for (const s of ["draft", "needs_revision", "approved", "rejected"] as const) {
      expect(availableDecisions(s)).toEqual([]);
    }
  });

  it("rejecting requires remarks", () => {
    expect(validateDecision("under_review", "rejected", "   ")).not.toBeNull();
    expect(validateDecision("under_review", "rejected", "Incomplete grades")).toBeNull();
  });

  it("requesting a revision requires remarks", () => {
    expect(validateDecision("submitted", "needs_revision", "")).not.toBeNull();
    expect(validateDecision("submitted", "needs_revision", "Re-upload a clearer ID")).toBeNull();
  });

  it("approving does not require remarks", () => {
    expect(validateDecision("under_review", "approved", "")).toBeNull();
  });

  it("remarks are capped at 1000 characters", () => {
    expect(validateDecision("under_review", "rejected", "a".repeat(1001))).not.toBeNull();
    expect(validateDecision("under_review", "rejected", "a".repeat(1000))).toBeNull();
  });

  it("a final decision cannot be changed", () => {
    expect(validateDecision("approved", "rejected", "Changed mind")).not.toBeNull();
  });
});
