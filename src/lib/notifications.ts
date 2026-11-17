import type { Tables } from "@/integrations/supabase/types";

export type AppNotification = Tables<"notifications">;

export function unreadCount(items: Pick<AppNotification, "read_at">[]) {
  return items.filter((n) => !n.read_at).length;
}

/** Short label for a count badge: 1–9, then "9+". */
export function badgeCount(n: number) {
  return n > 9 ? "9+" : String(n);
}

export type NotificationTarget =
  | { to: "/applications" }
  | { to: "/scholarships/$id"; id: string }
  | { to: "/scholarships/$id/apply"; id: string };

/** Where tapping a notification should take the student. */
export function notificationTarget(
  n: Pick<AppNotification, "kind" | "status" | "scholarship_id" | "application_id">,
): NotificationTarget {
  if (n.kind === "deadline_reminder" && n.scholarship_id) {
    return n.application_id
      ? { to: "/scholarships/$id/apply", id: n.scholarship_id }
      : { to: "/scholarships/$id", id: n.scholarship_id };
  }
  if (n.status === "needs_revision" && n.scholarship_id) {
    return { to: "/scholarships/$id/apply", id: n.scholarship_id };
  }
  return { to: "/applications" };
}

export function relativeTime(iso: string, now = new Date()) {
  const diff = Math.max(0, now.getTime() - new Date(iso).getTime());
  const min = Math.floor(diff / 60000);
  if (min < 1) return "Just now";
  if (min < 60) return `${min} min ago`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.floor(h / 24);
  if (d === 1) return "Yesterday";
  if (d < 7) return `${d} days ago`;
  return new Date(iso).toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" });
}
