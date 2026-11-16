import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ChevronRight, FileText, Search } from "lucide-react";
import { useMemo } from "react";

import { AppShell } from "@/components/app-shell";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { APPLICATION_STATUS_BADGE, APPLICATION_STATUS_LABEL, type ApplicationStatus } from "@/lib/applications";
import { formatDate } from "@/lib/constants";
import { adminApplicationsQuery, isUuid, scholarshipsQuery } from "@/lib/queries";
import { REVIEWABLE_LIST_STATUSES } from "@/lib/review";

type ReviewSearch = { scholarship?: string | undefined; status?: ApplicationStatus | undefined; q?: string | undefined };

export const Route = createFileRoute("/_authenticated/admin/applications/")({
  validateSearch: (search: Record<string, unknown>): ReviewSearch => {
    const out: ReviewSearch = {};
    const { scholarship, status, q } = search;
    if (typeof scholarship === "string" && isUuid(scholarship)) out.scholarship = scholarship;
    if (typeof status === "string" && (REVIEWABLE_LIST_STATUSES as string[]).includes(status)) {
      out.status = status as ApplicationStatus;
    }
    if (typeof q === "string" && q.trim()) out.q = q.slice(0, 100);
    return out;
  },
  loader: ({ context }) => Promise.all([
    context.queryClient.ensureQueryData(adminApplicationsQuery),
    context.queryClient.ensureQueryData(scholarshipsQuery),
  ]),
  head: () => ({
    meta: [
      { title: "Review applications — ADSSU Scholarship Match" },
      { name: "description", content: "Filter scholarship applications, check documents, and record decisions." },
      { property: "og:title", content: "Review applications — ADSSU Scholarship Match" },
      { property: "og:description", content: "Filter scholarship applications, check documents, and record decisions." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ReviewListPage,
});

const ALL = "all";

function ReviewListPage() {
  const { data: apps } = useSuspenseQuery(adminApplicationsQuery);
  const { data: scholarships } = useSuspenseQuery(scholarshipsQuery);
  const search = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });

  const setSearch = (patch: { [K in keyof ReviewSearch]?: ReviewSearch[K] | undefined }) =>
    navigate({ to: "/admin/applications", search: { ...search, ...patch }, replace: true });

  const filtered = useMemo(() => {
    const q = search.q?.toLowerCase().trim() ?? "";
    return apps.filter((a) => {
      if (search.scholarship && a.scholarship_id !== search.scholarship) return false;
      if (search.status && a.status !== search.status) return false;
      if (q) {
        const hay = `${a.profile?.full_name ?? ""} ${a.profile?.student_id ?? ""} ${a.profile?.email ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [apps, search]);

  const counts = useMemo(() => {
    const c: Partial<Record<ApplicationStatus, number>> = {};
    for (const a of apps) c[a.status] = (c[a.status] ?? 0) + 1;
    return c;
  }, [apps]);
  const pending = (counts.submitted ?? 0) + (counts.under_review ?? 0);

  return (
    <AppShell
      title="Review applications"
      subtitle={`${pending} waiting for a decision · ${apps.length} submitted in total`}
    >
      <div className="card-surface mb-4 grid gap-3 p-4 sm:grid-cols-[1fr_220px_180px]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label="Search students"
            placeholder="Search by name, student ID, or email"
            className="pl-9"
            defaultValue={search.q ?? ""}
            onChange={(e) => setSearch({ q: e.target.value.trim() ? e.target.value : undefined })}
          />
        </div>
        <Select
          value={search.scholarship ?? ALL}
          onValueChange={(v) => setSearch({ scholarship: v === ALL ? undefined : v })}
        >
          <SelectTrigger aria-label="Filter by scholarship"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All scholarships</SelectItem>
            {scholarships.map((s) => (
              <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={search.status ?? ALL}
          onValueChange={(v) => setSearch({ status: v === ALL ? undefined : (v as ApplicationStatus) })}
        >
          <SelectTrigger aria-label="Filter by status"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All statuses</SelectItem>
            {REVIEWABLE_LIST_STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {APPLICATION_STATUS_LABEL[s]} ({counts[s] ?? 0})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {filtered.length === 0 ? (
        <div className="card-surface p-8 text-center">
          <FileText className="mx-auto size-8 text-muted-foreground" />
          <p className="mt-3 text-sm text-muted-foreground">
            {apps.length === 0 ? "No applications have been submitted yet." : "No applications match these filters."}
          </p>
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="card-surface hidden overflow-hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Scholarship</TableHead>
                  <TableHead>Submitted</TableHead>
                  <TableHead>Docs</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-10"><span className="sr-only">Open</span></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((a) => (
                  <TableRow key={a.id} className="cursor-pointer" onClick={() => navigate({ to: "/admin/applications/$id", params: { id: a.id } })}>
                    <TableCell>
                      <p className="font-semibold text-primary-deep">{a.profile?.full_name || "Unnamed student"}</p>
                      <p className="text-xs text-muted-foreground">{a.profile?.student_id || a.profile?.email}</p>
                    </TableCell>
                    <TableCell className="max-w-[220px] truncate">{a.scholarships?.name}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {a.submitted_at ? formatDate(a.submitted_at) : "—"}
                    </TableCell>
                    <TableCell className="text-sm">{a.application_documents?.length ?? 0}</TableCell>
                    <TableCell>
                      <Badge variant={APPLICATION_STATUS_BADGE[a.status]}>{APPLICATION_STATUS_LABEL[a.status]}</Badge>
                    </TableCell>
                    <TableCell>
                      <Link
                        to="/admin/applications/$id"
                        params={{ id: a.id }}
                        aria-label={`Review application of ${a.profile?.full_name ?? "student"}`}
                        className="text-muted-foreground hover:text-primary"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <ChevronRight className="size-4" />
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Mobile cards */}
          <ul className="space-y-3 md:hidden">
            {filtered.map((a) => (
              <li key={a.id}>
                <Link
                  to="/admin/applications/$id"
                  params={{ id: a.id }}
                  className="card-surface flex items-center gap-3 p-4"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-primary-deep">{a.profile?.full_name || "Unnamed student"}</p>
                    <p className="truncate text-xs text-muted-foreground">{a.scholarships?.name}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {a.submitted_at ? `Submitted ${formatDate(a.submitted_at)}` : "—"} · {a.application_documents?.length ?? 0} docs
                    </p>
                  </div>
                  <Badge variant={APPLICATION_STATUS_BADGE[a.status]}>{APPLICATION_STATUS_LABEL[a.status]}</Badge>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </AppShell>
  );
}
