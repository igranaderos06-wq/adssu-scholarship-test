import { queryOptions } from "@tanstack/react-query";
import { redirect } from "@tanstack/react-router";
import type { QueryClient } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type Scholarship = Tables<"scholarships">;
export type Application = Tables<"applications">;
export type ApplicationDocument = Tables<"application_documents">;
export type StatusHistory = Tables<"application_status_history">;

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
