import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  BellOff,
  CalendarClock,
  CheckCheck,
  CheckCircle2,
  Eye,
  Send,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { notificationTarget, relativeTime, unreadCount, type AppNotification } from "@/lib/notifications";
import { notificationsQuery, requireStudent } from "@/lib/queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/notifications")({
  beforeLoad: ({ context }) => requireStudent(context.queryClient),
  loader: ({ context }) => context.queryClient.ensureQueryData(notificationsQuery),
  head: () => ({
    meta: [
      { title: "Notifications — ADSSU Scholarship Match" },
      { name: "description", content: "Application status updates and scholarship deadline reminders." },
      { property: "og:title", content: "Notifications — ADSSU Scholarship Match" },
      { property: "og:description", content: "Application status updates and scholarship deadline reminders." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: NotificationsPage,
});

type Filter = "all" | "unread" | "status_change" | "deadline_reminder";
const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "unread", label: "Unread" },
  { value: "status_change", label: "Status updates" },
  { value: "deadline_reminder", label: "Deadlines" },
];

function iconFor(n: AppNotification): { icon: LucideIcon; tone: string } {
  if (n.kind === "deadline_reminder") return { icon: CalendarClock, tone: "bg-gold-soft text-gold-foreground" };
  switch (n.status) {
    case "approved":
      return { icon: CheckCircle2, tone: "bg-success-soft text-success" };
    case "rejected":
      return { icon: XCircle, tone: "bg-destructive-soft text-destructive" };
    case "needs_revision":
      return { icon: AlertTriangle, tone: "bg-warning-soft text-warning-foreground" };
    case "under_review":
      return { icon: Eye, tone: "bg-info-soft text-info" };
    default:
      return { icon: Send, tone: "bg-primary-soft text-primary" };
  }
}

function NotificationsPage() {
  const { data: items } = useSuspenseQuery(notificationsQuery);
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<Filter>("all");
  const unread = unreadCount(items);

  const visible = items.filter((n) =>
    filter === "all" ? true : filter === "unread" ? !n.read_at : n.kind === filter,
  );

  function markLocal(ids: string[] | "all") {
    const now = new Date().toISOString();
    queryClient.setQueryData(notificationsQuery.queryKey, (old) =>
      old?.map((n) => (!n.read_at && (ids === "all" || ids.includes(n.id)) ? { ...n, read_at: now } : n)),
    );
  }

  const markRead = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", id);
      if (error) throw error;
    },
    onMutate: (id) => markLocal([id]),
    onError: () => void queryClient.invalidateQueries({ queryKey: notificationsQuery.queryKey }),
  });

  const markAll = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("notifications")
        .update({ read_at: new Date().toISOString() })
        .is("read_at", null);
      if (error) throw error;
    },
    onMutate: () => markLocal("all"),
    onSuccess: () => toast.success("All notifications marked as read."),
    onError: () => {
      toast.error("Could not update notifications. Please try again.");
      void queryClient.invalidateQueries({ queryKey: notificationsQuery.queryKey });
    },
  });

  return (
    <AppShell
      title="Notifications"
      subtitle={unread > 0 ? `You have ${unread} unread notification${unread === 1 ? "" : "s"}.` : "You're all caught up."}
      actions={
        unread > 0 ? (
          <Button variant="outline" size="sm" onClick={() => markAll.mutate()} disabled={markAll.isPending} className="self-start sm:self-auto">
            <CheckCheck /> Mark all as read
          </Button>
        ) : undefined
      }
    >
      <div className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0" role="tablist" aria-label="Filter notifications">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            role="tab"
            aria-selected={filter === f.value}
            onClick={() => setFilter(f.value)}
            className={cn(
              "shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors",
              filter === f.value ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:bg-secondary",
            )}
          >
            {f.label}
            {f.value === "unread" && unread > 0 ? ` (${unread})` : ""}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="card-surface p-10 text-center">
          <BellOff className="mx-auto size-8 text-muted-foreground" aria-hidden="true" />
          <p className="mt-3 font-semibold text-primary-deep">No notifications here</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Status updates on your applications and reminders for closing scholarships will appear here.
          </p>
        </div>
      ) : (
        <ul className="card-surface divide-y overflow-hidden p-0">
          {visible.map((n) => {
            const { icon: Icon, tone } = iconFor(n);
            const target = notificationTarget(n);
            const isUnread = !n.read_at;
            const onOpen = () => {
              if (isUnread) markRead.mutate(n.id);
            };
            const body = (
              <>
                <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", tone)}>
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-start justify-between gap-3">
                    <span className={cn("text-sm break-words", isUnread ? "font-semibold text-primary-deep" : "font-medium text-foreground")}>
                      {n.title}
                    </span>
                    <span className="shrink-0 whitespace-nowrap text-[11px] text-muted-foreground">{relativeTime(n.created_at)}</span>
                  </span>
                  {n.body && <span className="mt-1 block text-sm break-words text-muted-foreground">{n.body}</span>}
                </span>
                {isUnread && <span className="mt-1.5 size-2.5 shrink-0 rounded-full bg-gold" aria-label="Unread" />}
              </>
            );
            const rowClass = cn(
              "flex items-start gap-3 px-4 py-4 transition-colors hover:bg-secondary sm:px-5",
              isUnread && "bg-primary-soft/50",
            );
            return (
              <li key={n.id}>
                {target.to === "/applications" ? (
                  <Link to="/applications" onClick={onOpen} className={rowClass}>{body}</Link>
                ) : (
                  <Link to={target.to} params={{ id: target.id }} onClick={onOpen} className={rowClass}>{body}</Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </AppShell>
  );
}
