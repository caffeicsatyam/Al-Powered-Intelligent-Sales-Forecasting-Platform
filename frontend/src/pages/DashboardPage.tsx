import { useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  Building2,
  CircleDot,
  ContactRound,
  Layers3,
  Sparkles,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { getApiErrorMessage } from "../api/client";
import { getLeads } from "../api/leads";
import { useToast } from "../components/ToastProvider";
import { useWorkspace } from "../workspace/WorkspaceContext";
import type { Lead } from "../types/lead";

function MetricCard({
  label,
  value,
  detail,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string | number;
  detail: string;
  icon: LucideIcon;
  tone: string;
}) {
  return (
    <article className="panel-card panel-card-hover relative overflow-hidden">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 text-sm font-medium text-slate-500">
            <Icon className="h-4 w-4" />
            {label}
          </p>
          <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
            {value}
          </p>
          <p className="mt-1 text-xs text-slate-500">{detail}</p>
        </div>
        <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl ${tone}`}>
          <Icon className="h-5 w-5" />
        </span>
      </div>
    </article>
  );
}

function statusStyle(status: string) {
  switch (status.toLowerCase()) {
    case "new":
      return "border-sky-100 bg-sky-50 text-sky-700";
    case "qualified":
    case "converted":
      return "border-emerald-100 bg-emerald-50 text-emerald-700";
    case "contacted":
    case "in progress":
      return "border-amber-100 bg-amber-50 text-amber-700";
    case "lost":
      return "border-rose-100 bg-rose-50 text-rose-700";
    default:
      return "border-slate-200 bg-slate-50 text-slate-600";
  }
}

export default function DashboardPage() {
  const { notify } = useToast();
  const { selectedLeadId, setSelectedLeadId } = useWorkspace();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getLeads()
      .then((items) => {
        if (!active) return;
        setLeads(items);
        setSelectedLeadId((current) =>
          current && items.some((lead) => lead.id === current)
            ? current
            : items[0]?.id ?? null,
        );
      })
      .catch((error: unknown) => {
        if (active) notify(`Could not load dashboard data: ${getApiErrorMessage(error)}`);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [notify, setSelectedLeadId]);

  const statusCounts = useMemo(() => {
    const counts = new Map<string, number>();
    leads.forEach((lead) => {
      const status = lead.status || "Unspecified";
      counts.set(status, (counts.get(status) ?? 0) + 1);
    });
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [leads]);

  const industryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    leads.forEach((lead) => {
      counts.set(lead.industry, (counts.get(lead.industry) ?? 0) + 1);
    });
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  }, [leads]);

  const recentLeads = [...leads]
    .sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    )
    .slice(0, 5);

  return (
    <main className="mx-auto max-w-[1600px] px-4 pb-8 sm:px-6 lg:px-8">
      <div className="py-5">
        <p className="text-sm font-semibold text-brand">Sales overview</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
          Dashboard
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          A snapshot of your lead pipeline and prospect portfolio.
        </p>
      </div>
      {loading ? (
        <div className="panel-card text-sm text-slate-500">Loading dashboard…</div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              label="Total leads"
              value={leads.length}
              detail="Prospects in your workspace"
              icon={UsersRound}
              tone="bg-indigo-50 text-indigo-600"
            />
            <MetricCard
              label="New leads"
              value={leads.filter((lead) => lead.status.toLowerCase() === "new").length}
              detail="Awaiting qualification"
              icon={Sparkles}
              tone="bg-violet-50 text-violet-600"
            />
            <MetricCard
              label="Pipeline stages"
              value={statusCounts.length}
              detail="Distinct lead statuses"
              icon={Layers3}
              tone="bg-amber-50 text-amber-600"
            />
            <MetricCard
              label="Industries"
              value={new Set(leads.map((lead) => lead.industry)).size}
              detail="Represented in your lead list"
              icon={Building2}
              tone="bg-emerald-50 text-emerald-600"
            />
          </div>
          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            <section className="panel-card panel-card-hover">
              <p className="eyebrow">Pipeline</p>
              <h2 className="panel-title mt-1 flex items-center gap-2">
                <Layers3 className="h-5 w-5 text-amber-500" />
                Lead status
              </h2>
              {statusCounts.length ? (
                <div className="mt-5 space-y-4">
                  {statusCounts.map(([status, count]) => (
                    <div key={status}>
                      <div className="mb-1.5 flex justify-between text-sm">
                        <span className="flex items-center gap-2 font-medium text-slate-700">
                          <CircleDot className="h-4 w-4 text-slate-400" />
                          {status}
                        </span>
                        <span className="text-slate-500">{count}</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-brand"
                          style={{ width: `${(count / leads.length) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-5 text-sm text-slate-500">
                  Create a lead to start building your pipeline.
                </p>
              )}
            </section>
            <section className="panel-card panel-card-hover">
              <p className="eyebrow">Portfolio</p>
              <h2 className="panel-title mt-1 flex items-center gap-2">
                <Building2 className="h-5 w-5 text-emerald-500" />
                Top industries
              </h2>
              {industryCounts.length ? (
                <ul className="mt-4 divide-y divide-slate-100">
                  {industryCounts.map(([industry, count]) => (
                    <li
                      key={industry}
                      className="flex items-center justify-between py-3 text-sm"
                    >
                      <span className="flex items-center gap-2 font-medium text-slate-700">
                        <Building2 className="h-4 w-4 text-slate-400" />
                        {industry}
                      </span>
                      <span className="status-pill min-h-7 border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-600">
                        <UsersRound className="h-3.5 w-3.5" />
                        {count} {count === 1 ? "lead" : "leads"}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-5 text-sm text-slate-500">No industries to show.</p>
              )}
            </section>
            <section className="panel-card panel-card-hover lg:col-span-2">
              <div className="flex items-end justify-between gap-3">
                <div>
                  <p className="eyebrow">Recently added</p>
                  <h2 className="panel-title mt-1 flex items-center gap-2">
                    <ContactRound className="h-5 w-5 text-indigo-500" />
                    Latest prospects
                  </h2>
                </div>
                {selectedLeadId && (
                  <p className="hidden items-center gap-1.5 text-xs text-emerald-700 sm:flex">
                    <CircleDot className="h-3.5 w-3.5" />
                    Active across tabs
                  </p>
                )}
              </div>
              {recentLeads.length ? (
                <>
                  <div className="mt-4 space-y-3 md:hidden">
                    {recentLeads.map((lead) => (
                      <button
                        type="button"
                        key={lead.id}
                        onClick={() => setSelectedLeadId(lead.id)}
                        className={`w-full rounded-xl border p-4 text-left transition hover:shadow-sm ${
                          selectedLeadId === lead.id
                            ? "border-indigo-200 bg-indigo-50/70"
                            : "border-slate-200 bg-white hover:border-slate-300"
                        }`}
                      >
                        <span className="flex items-start justify-between gap-3">
                          <span className="min-w-0">
                            <span className="block truncate font-semibold text-slate-800">
                              <Building2 className="mr-1.5 inline h-4 w-4 text-indigo-500" />
                              {lead.company_name}
                            </span>
                            <span className="mt-1 block truncate text-sm text-slate-500">
                              {lead.contact_person || "No contact"} · {lead.industry}
                            </span>
                          </span>
                          <span className={`status-pill shrink-0 ${statusStyle(lead.status)}`}>
                            <CircleDot className="h-3.5 w-3.5" />
                            {lead.status}
                          </span>
                        </span>
                        <span className="mt-3 flex items-center justify-end gap-1 text-xs font-semibold text-brand">
                          View lead <ArrowUpRight className="h-3.5 w-3.5" />
                        </span>
                      </button>
                    ))}
                  </div>
                  <div className="mt-4 hidden md:block">
                    <table className="w-full table-fixed text-left text-sm">
                      <thead className="text-xs uppercase tracking-wide text-slate-400">
                      <tr>
                        <th className="w-[30%] py-2 font-semibold"><Building2 className="mr-1 inline h-3.5 w-3.5" />Company</th>
                        <th className="w-[25%] py-2 font-semibold"><ContactRound className="mr-1 inline h-3.5 w-3.5" />Contact</th>
                        <th className="w-[25%] py-2 font-semibold"><Layers3 className="mr-1 inline h-3.5 w-3.5" />Industry</th>
                        <th className="w-[20%] py-2 font-semibold"><CircleDot className="mr-1 inline h-3.5 w-3.5" />Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {recentLeads.map((lead) => (
                        <tr
                          key={lead.id}
                          className={`hover:bg-slate-50 ${
                            selectedLeadId === lead.id ? "bg-indigo-50/60" : ""
                          }`}
                        >
                          <td className="truncate py-3 pr-2 font-semibold text-slate-800">
                            <button
                              className="inline-flex max-w-full items-center gap-1.5 truncate text-left hover:text-brand"
                              type="button"
                              onClick={() => setSelectedLeadId(lead.id)}
                            >
                              <Building2 className="h-4 w-4 shrink-0 text-indigo-500" />
                              <span className="truncate">{lead.company_name}</span>
                            </button>
                          </td>
                          <td className="truncate py-3 pr-2 text-slate-600">
                            {lead.contact_person || "—"}
                          </td>
                          <td className="truncate py-3 pr-2 text-slate-600">{lead.industry}</td>
                          <td className="py-3">
                            <span className={`status-pill min-h-7 px-2 text-[11px] ${statusStyle(lead.status)}`}>
                              <CircleDot className="h-3 w-3" />
                              {lead.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  </div>
                </>
              ) : (
                <p className="mt-5 text-sm text-slate-500">
                  Your latest leads will appear here.
                </p>
              )}
              <p className="mt-4 text-xs text-slate-400">
                Dashboard metrics are calculated from the lead records currently available. Conversion rates and outreach performance are not exposed by the current API.
              </p>
            </section>
          </div>
        </>
      )}
    </main>
  );
}
