import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import {
  Bell,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { toast } from "sonner";

import { BrandMark, PrototypeNote } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { badgeCount, unreadCount } from "@/lib/notifications";
import { currentUserQuery, notificationsQuery } from "@/lib/queries";

type NavItem = {
  to: "/dashboard" | "/scholarships" | "/applications" | "/notifications" | "/profile" | "/admin" | "/admin/scholarships" | "/admin/applications";
  label: string;
  icon: LucideIcon;
  /** Hidden from the mobile bottom bar (reachable from the top bar instead). */
  desktopOnly?: boolean;
};

const STUDENT_NAV: NavItem[] = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/scholarships", label: "Scholarships", icon: GraduationCap },
  { to: "/applications", label: "Applications", icon: FileText },
  { to: "/notifications", label: "Notifications", icon: Bell, desktopOnly: true },
  { to: "/profile", label: "Profile", icon: UserRound },
];

const ADMIN_NAV: NavItem[] = [
  { to: "/admin", label: "Overview", icon: ShieldCheck },
  { to: "/admin/scholarships", label: "Scholarships", icon: GraduationCap },
  { to: "/admin/applications", label: "Applications", icon: FileText },
];

export function AppShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const { data: me } = useSuspenseQuery(currentUserQuery);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const isStudent = !!me && !me.isAdmin;
  const nav = me?.isAdmin ? ADMIN_NAV : STUDENT_NAV;
  const { data: notifications } = useQuery({ ...notificationsQuery, enabled: isStudent });
  const unread = isStudent ? unreadCount(notifications ?? []) : 0;
  const userId = me?.user.id;

  // Live updates: refresh the bell when a new notification arrives for this student.
  useEffect(() => {
    if (!isStudent || !userId) return;
    const channel = supabase
      .channel(`notifications-${userId}-${Math.random().toString(36).slice(2)}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` },
        (payload) => {
          void queryClient.invalidateQueries({ queryKey: notificationsQuery.queryKey });
          const row = payload.new as { kind?: string; title?: string };
          if (row.kind === "status_change" && row.title) toast.info(row.title);
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [isStudent, userId, queryClient]);
  const name = me?.profile?.full_name || me?.user.email || "Student";
  const initials = name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase())
    .join("");

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="min-h-screen bg-background lg:flex">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col bg-sidebar text-sidebar-foreground lg:flex">
        <div className="px-5 py-6">
          <Link to="/">
            <BrandMark light />
          </Link>
        </div>
        <nav className="flex-1 space-y-1 px-3">
          {nav.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              activeOptions={{ exact: item.to === "/admin" }}
              className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              activeProps={{ className: "bg-sidebar-accent text-sidebar-accent-foreground [&_svg]:text-sidebar-primary" }}
            >
              <item.icon className="size-[18px]" />
              <span className="flex-1">{item.label}</span>
              {item.to === "/notifications" && unread > 0 && (
                <span className="rounded-full bg-gold px-2 py-0.5 text-[11px] font-bold text-gold-foreground" aria-label={`${unread} unread`}>
                  {badgeCount(unread)}
                </span>
              )}
            </Link>
          ))}
        </nav>
        <div className="m-3 rounded-2xl bg-sidebar-accent p-3">
          <div className="flex items-center gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-sidebar-primary text-xs font-bold text-sidebar-primary-foreground">
              {initials || "S"}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-sidebar-accent-foreground">{name}</p>
              <p className="truncate text-xs text-sidebar-foreground/70">
                {me?.isAdmin ? "Administrator" : me?.profile?.student_id || "Student"}
              </p>
            </div>
          </div>
          <Button variant="ghost"
            onClick={signOut}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-sidebar-border py-1.5 text-xs font-medium text-sidebar-foreground/90 transition-colors hover:bg-sidebar hover:text-sidebar-accent-foreground"
          >
            <LogOut className="size-3.5" /> Sign out
          </Button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b bg-background/90 px-4 py-3 backdrop-blur lg:hidden">
          <Link to="/">
            <BrandMark />
          </Link>
          <div className="flex shrink-0 items-center gap-1">
            {isStudent && (
              <Button asChild variant="ghost" size="icon" className="relative">
                <Link to="/notifications" aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}>
                  <Bell />
                  {unread > 0 && (
                    <span className="absolute right-1 top-1 grid min-w-4 place-items-center rounded-full bg-gold px-1 text-[10px] font-bold leading-4 text-gold-foreground">
                      {badgeCount(unread)}
                    </span>
                  )}
                </Link>
              </Button>
            )}
            <Button variant="ghost" size="icon" onClick={signOut} aria-label="Sign out">
              <LogOut />
            </Button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-12 lg:pt-10">
          <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <h1 className="break-words text-2xl font-semibold text-primary-deep sm:text-3xl">{title}</h1>
              {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
            </div>
            {actions}
          </div>
          {children}
          <footer className="mt-12 border-t pt-6">
            <PrototypeNote />
          </footer>
        </main>

        {/* Mobile bottom nav */}
        <nav className="fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
          <div className="mx-auto flex max-w-md justify-around">
            {nav.filter((item) => !item.desktopOnly).map((item) => (
              <Link
                key={item.to}
                to={item.to}
                activeOptions={{ exact: item.to === "/admin" }}
                className="flex flex-1 flex-col items-center gap-1 py-2.5 text-[11px] font-medium text-muted-foreground"
                activeProps={{ className: "text-primary [&_span]:bg-primary-soft" }}
              >
                <span className="grid h-7 w-12 place-items-center rounded-full transition-colors">
                  <item.icon className="size-5" />
                </span>
                {item.label}
              </Link>
            ))}
          </div>
        </nav>
      </div>
    </div>
  );
}
