import { describe, expect, it } from "vitest";

import { badgeCount, notificationTarget, relativeTime, unreadCount } from "@/lib/notifications";
import { profileCompletion } from "@/lib/profile";

describe("notifications", () => {
  it("counts only unread notifications", () => {
    expect(unreadCount([{ read_at: null }, { read_at: "2026-11-17T00:00:00Z" }, { read_at: null }])).toBe(2);
  });

  it("caps the badge at 9+", () => {
    expect(badgeCount(4)).toBe("4");
    expect(badgeCount(12)).toBe("9+");
  });

  it("opens the application form for a revision request", () => {
    expect(notificationTarget({ kind: "status_change", status: "needs_revision", scholarship_id: "s1", application_id: "a1" }))
      .toEqual({ to: "/scholarships/$id/apply", id: "s1" });
  });

  it("opens My applications for other status changes", () => {
    expect(notificationTarget({ kind: "status_change", status: "approved", scholarship_id: "s1", application_id: "a1" }))
      .toEqual({ to: "/applications" });
  });

  it("sends a deadline reminder to the draft if one exists, otherwise to the scholarship", () => {
    expect(notificationTarget({ kind: "deadline_reminder", status: null, scholarship_id: "s1", application_id: "a1" }))
      .toEqual({ to: "/scholarships/$id/apply", id: "s1" });
    expect(notificationTarget({ kind: "deadline_reminder", status: null, scholarship_id: "s1", application_id: null }))
      .toEqual({ to: "/scholarships/$id", id: "s1" });
  });

  it("shows friendly relative times", () => {
    const now = new Date("2026-11-17T12:00:00Z");
    expect(relativeTime("2026-11-17T11:59:40Z", now)).toBe("Just now");
    expect(relativeTime("2026-11-17T11:15:00Z", now)).toBe("45 min ago");
    expect(relativeTime("2026-11-16T11:00:00Z", now)).toBe("Yesterday");
  });
});

describe("profile completion", () => {
  it("is 0% for an empty profile and 100% when all 8 matching details are filled", () => {
    expect(profileCompletion(null).percent).toBe(0);
    expect(
      profileCompletion({
        full_name: "Juan Dela Cruz", student_id: "2023-00123", gwa: "1.75", year_level: "2",
        college: "CEIT", course: "BSIT", income_bracket: "below_10k", residency: "Agusan del Sur",
      }).percent,
    ).toBe(100);
  });

  it("treats blank form text as missing", () => {
    const c = profileCompletion({ full_name: "  ", student_id: "2023-00123", gwa: "", year_level: "1", college: "A", course: "B", income_bracket: "below_10k", residency: "X" });
    expect(c.percent).toBe(75);
    expect(c.missing).toEqual(["Full name", "GWA"]);
  });
});
