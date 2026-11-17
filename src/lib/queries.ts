import { queryOptions } from "@tanstack/react-query";
import { redirect } from "@tanstack/react-router";
import type { QueryClient } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type Scholarship = Tables<"scholarships">;
export type Application = Tables<"applications">;
export type ApplicationDocument = Tables<"application_documents">;
export type StatusHistory = Tables<"application_status_history">;
export type NotificationRow = Tables<"notifications">;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: string) => UUID_RE.test(v);

export const currentUserQuery = queryOptions({
  queryKey: ["current-user"],
  queryFn: async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return null;
    const [profileRes, rolesRes] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", user.id),
    ]);
    if (profileRes.error) throw profileRes.error;
    if (rolesRes.error) throw rolesRes.error;
    const roles = (rolesRes.data ?? []).map((r) => r.role);
    return {
      user: { id: user.id, email: user.email ?? "" },
      profile: profileRes.data,
      roles,
      isAdmin: roles.includes("admin"),
    };
  },
});

export const scholarshipsQuery = queryOptions({
  queryKey: ["scholarships"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("scholarships")
      .select("*")
      .order("deadline", { ascending: true });
    if (error) throw error;
    return data;
  },
});

export const scholarshipQuery = (id: string) =>
  queryOptions({
    queryKey: ["scholarship", id],
    queryFn: async () => {
      if (!isUuid(id)) return null;
      const { data, error } = await supabase.from("scholarships").select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });

export const myApplicationsQuery = queryOptions({
  queryKey: ["my-applications"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("applications")
      .select("*, scholarships(id, name, provider, deadline), application_status_history(*), application_documents(id)")
      .order("updated_at", { ascending: false });
    if (error) throw error;
    return data;
  },
});

export const applicationForScholarshipQuery = (scholarshipId: string) =>
  queryOptions({
    queryKey: ["application-for", scholarshipId],
    queryFn: async () => {
      if (!isUuid(scholarshipId)) return null;
      const { data, error } = await supabase
        .from("applications")
        .select("*, application_documents(*)")
        .eq("scholarship_id", scholarshipId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

/** Signed-in student only; admins are sent to their overview. */
export async function requireStudent(queryClient: QueryClient) {
  const me = await queryClient.ensureQueryData(currentUserQuery);
  if (!me) throw redirect({ to: "/auth" });
  if (me.isAdmin) throw redirect({ to: "/admin" });
  return me;
}

export async function requireAdmin(queryClient: QueryClient) {
  const me = await queryClient.ensureQueryData(currentUserQuery);
  if (!me) throw redirect({ to: "/auth" });
  if (!me.isAdmin) throw redirect({ to: "/dashboard" });
  return me;
}

export type ProfileRow = Tables<"profiles">;

async function profilesById(ids: string[]) {
  const unique = [...new Set(ids)];
  if (unique.length === 0) return new Map<string, ProfileRow>();
  const { data, error } = await supabase.from("profiles").select("*").in("id", unique);
  if (error) throw error;
  return new Map((data ?? []).map((p) => [p.id, p]));
}

/** Admin: every non-draft application with its scholarship and student profile. */
export const adminApplicationsQuery = queryOptions({
  queryKey: ["admin-applications"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("applications")
      .select("*, scholarships(id, name, provider, deadline), application_documents(id)")
      .neq("status", "draft")
      .order("submitted_at", { ascending: false, nullsFirst: false });
    if (error) throw error;
    const profiles = await profilesById((data ?? []).map((a) => a.user_id));
    return (data ?? []).map((a) => ({ ...a, profile: profiles.get(a.user_id) ?? null }));
  },
});

/** Lightweight administrator statistics; drafts are filtered by the summary helper. */
export const adminApplicationStatsQuery = queryOptions({
  queryKey: ["admin-application-stats"],
  queryFn: async () => {
    const { data, error } = await supabase.from("applications").select("user_id, scholarship_id, status");
    if (error) throw error;
    return data ?? [];
  },
});

/** Admin: one application with documents, history, scholarship rules and student profile. */
export const adminApplicationQuery = (id: string) =>
  queryOptions({
    queryKey: ["admin-application", id],
    queryFn: async () => {
      if (!isUuid(id)) return null;
      const { data, error } = await supabase
        .from("applications")
        .select("*, scholarships(*), application_documents(*), application_status_history(*)")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      const profiles = await profilesById([data.user_id]);
      const { count, error: countError } = await supabase
        .from("applications")
        .select("id", { count: "exact", head: true })
        .eq("scholarship_id", data.scholarship_id)
        .eq("status", "approved");
      if (countError) throw countError;
      return { ...data, profile: profiles.get(data.user_id) ?? null, approvedCount: count ?? 0 };
    },
  });

/** Short-lived signed links so admins can preview private documents. */
export const documentUrlsQuery = (applicationId: string, paths: string[]) =>
  queryOptions({
    queryKey: ["document-urls", applicationId, paths],
    staleTime: 8 * 60 * 1000,
    queryFn: async () => {
      if (paths.length === 0) return {} as Record<string, string>;
      const { data, error } = await supabase.storage.from("application-documents").createSignedUrls(paths, 600);
      if (error) throw error;
      const out: Record<string, string> = {};
      for (const row of data ?? []) if (row.path && row.signedUrl) out[row.path] = row.signedUrl;
      return out;
    },
  });

/** Student notifications. Creates any due deadline reminders first, then lists the newest 100. */
export const notificationsQuery = queryOptions({
  queryKey: ["notifications"],
  queryFn: async () => {
    const sync = await supabase.rpc("sync_deadline_reminders");
    if (sync.error) console.warn("Could not refresh deadline reminders", sync.error.message);
    const { data, error } = await supabase
      .from("notifications")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw error;
    return data ?? [];
  },
});
