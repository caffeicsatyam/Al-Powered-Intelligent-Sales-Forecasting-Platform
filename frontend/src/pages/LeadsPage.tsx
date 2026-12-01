import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  BadgeCheck,
  Briefcase,
  Building2,
  ChartNoAxesColumn,
  CircleDot,
  Code2,
  DollarSign,
  FileText,
  Globe,
  Mail,
  MapPin,
  Phone,
  Plus,
  Search,
  Sparkles,
  UserRound,
  UsersRound,
  X,
  type LucideIcon,
} from "lucide-react";
import { analyzeLead, createLead, getLeads } from "../api/leads";
import { getApiErrorMessage } from "../api/client";
import { useToast } from "../components/ToastProvider";
import { useWorkspace } from "../workspace/WorkspaceContext";
import type { CompanyAnalysis, Lead, LeadCreate } from "../types/lead";

const emptyLeadForm: LeadCreate = {
  company_name: "",
  industry: "",
  contact_person: "",
  email: "",
  phone: "",
  website: "",
  employee_count: "",
  location: "",
  description: "",
  technology_stack: "",
};

const leadFields: {
  field: keyof LeadCreate;
  label: string;
  required: boolean;
  icon: LucideIcon;
}[] = [
  { field: "company_name", label: "Company name", required: true, icon: Building2 },
  { field: "industry", label: "Industry", required: true, icon: Briefcase },
  { field: "contact_person", label: "Contact person", required: false, icon: UserRound },
  { field: "email", label: "Email", required: false, icon: Mail },
  { field: "phone", label: "Phone", required: false, icon: Phone },
  { field: "website", label: "Website", required: false, icon: Globe },
  { field: "employee_count", label: "Company size", required: false, icon: UsersRound },
  { field: "location", label: "Location", required: false, icon: MapPin },
  { field: "technology_stack", label: "Technology stack", required: false, icon: Code2 },
];

function statusBadgeClass(status: string) {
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

function ScoreGauge({ score }: { score: number }) {
  const boundedScore = Math.max(0, Math.min(100, score));
  return (
    <div
      className="grid h-32 w-32 shrink-0 place-items-center rounded-full"
      style={{
        background: `conic-gradient(#4f46e5 ${boundedScore}%, #e2e8f0 ${boundedScore}% 100%)`,
      }}
      aria-label={`Qualification score ${boundedScore} out of 100`}
    >
      <div className="grid h-24 w-24 place-items-center rounded-full bg-white text-center">
        <div>
          <strong className="block text-3xl font-bold text-slate-900">
            {boundedScore}
          </strong>
          <span className="text-xs text-slate-500">out of 100</span>
        </div>
      </div>
    </div>
  );
}

function LeadDialog({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (lead: Lead) => Promise<void>;
}) {
  const { notify } = useToast();
  const [values, setValues] = useState<LeadCreate>(emptyLeadForm);
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    try {
      const lead = await createLead({
        ...values,
        company_name: values.company_name.trim(),
        industry: values.industry.trim(),
        email: values.email?.trim() || undefined,
      });
      try {
        await onCreated(lead);
        notify("Lead created and lead list refreshed.", "success");
      } catch (error) {
        notify(
          `Lead was created, but the list could not be refreshed: ${getApiErrorMessage(error)}`,
        );
      }
      onClose();
    } catch (error) {
      notify(getApiErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  function update(field: keyof LeadCreate, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  return (
    <div
      className="fixed inset-0 z-40 grid place-items-center bg-slate-950/40 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-lead-title"
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-xl sm:p-7"
      >
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-indigo-50 text-brand">
            <Building2 className="h-5 w-5" />
          </span>
          <div>
            <h2 id="create-lead-title" className="text-xl font-bold">
              Create new lead
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Add the company and contact details for this prospect.
            </p>
          </div>
        </div>
        <form className="mt-5 grid gap-4 sm:grid-cols-2" onSubmit={submit}>
          {leadFields.map(({ field, label, required, icon: Icon }) => (
            <label key={field} className="block text-sm font-semibold text-slate-700">
              <span className="mb-1.5 flex items-center gap-2">
                <Icon className="h-4 w-4 text-slate-400" />
                {label}
              </span>
              <input
                className="form-input"
                type={field === "email" ? "email" : "text"}
                value={values[field] ?? ""}
                onChange={(event) => update(field, event.target.value)}
                required={required}
              />
            </label>
          ))}
          <label className="block text-sm font-semibold text-slate-700 sm:col-span-2">
            <span className="mb-1.5 flex items-center gap-2">
              <FileText className="h-4 w-4 text-slate-400" />
              Company description
            </span>
            <textarea
              className="form-input min-h-24"
              value={values.description ?? ""}
              onChange={(event) => update("description", event.target.value)}
            />
          </label>
          <div className="flex flex-col-reverse gap-2 sm:col-span-2 sm:flex-row sm:justify-end">
            <button type="button" className="secondary-button w-full sm:w-auto" disabled={saving} onClick={onClose}>
              <X className="h-4 w-4" />
              Cancel
            </button>
            <button type="submit" className="primary-button w-full sm:w-auto" disabled={saving}>
              <Plus className="h-4 w-4" />
              {saving ? "Creating…" : "Create lead"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function Detail({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value?: string | null;
  icon: LucideIcon;
}) {
  return (
    <div className="border-b border-slate-100 py-3 last:border-0">
      <dt className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">
        <Icon className="h-3.5 w-3.5" />
        {label}
      </dt>
      <dd className="mt-1 break-words text-sm text-slate-800">
        {value?.trim() || "Not provided"}
      </dd>
    </div>
  );
}

export default function LeadsPage() {
  const { notify } = useToast();
  const { selectedLeadId, setSelectedLeadId } = useWorkspace();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [analysis, setAnalysis] = useState<CompanyAnalysis | null>(null);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);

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
        if (active) notify(`Could not load leads: ${getApiErrorMessage(error)}`);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [notify, setSelectedLeadId]);

  useEffect(() => setAnalysis(null), [selectedLeadId]);

  const filteredLeads = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return leads;
    return leads.filter((lead) =>
      [lead.company_name, lead.contact_person, lead.industry]
        .some((value) => value?.toLowerCase().includes(term)),
    );
  }, [leads, search]);
  const selectedLead = leads.find((lead) => lead.id === selectedLeadId) ?? null;

  async function runAnalysis() {
    if (!selectedLead) return;
    setAnalyzing(true);
    try {
      setAnalysis(await analyzeLead(selectedLead.id));
      notify("Company analysis complete.", "success");
    } catch (error) {
      notify(getApiErrorMessage(error));
    } finally {
      setAnalyzing(false);
    }
  }

  async function refreshAfterCreate(lead: Lead) {
    const refreshedLeads = await getLeads();
    if (!refreshedLeads.some((item) => item.id === lead.id)) {
      throw new Error("The new lead was not found in the refreshed lead list.");
    }
    setLeads(refreshedLeads);
    setSelectedLeadId(lead.id);
  }

  return (
    <main className="mx-auto max-w-[1600px] px-4 pb-8 sm:px-6 lg:px-8">
      <div className="py-5">
        <p className="text-sm font-semibold text-brand">Milestone 1</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
          Leads
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage prospects and uncover company intelligence.
        </p>
      </div>
      <div className="grid gap-5 lg:grid-cols-[minmax(230px,0.8fr)_minmax(360px,1.35fr)_minmax(280px,0.9fr)]">
        <aside className="panel-card panel-card-hover h-fit">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="eyebrow">Prospect list</p>
              <h2 className="panel-title mt-1 flex items-center gap-2">
                <UsersRound className="h-5 w-5 text-indigo-500" />
                Leads
              </h2>
            </div>
            <span className="status-pill border-slate-200 bg-slate-50 text-slate-600">
              <UsersRound className="h-3.5 w-3.5" />
              {leads.length}
            </span>
          </div>
          <div className="relative mt-4">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              className="form-input pl-10"
              aria-label="Search leads"
              placeholder="Search company, contact…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <button
            className="primary-button mt-3 w-full"
            onClick={() => setShowCreate(true)}
          >
            <Plus className="h-4 w-4" />
            Create New Lead
          </button>
          <div className="mt-4 max-h-[60vh] space-y-2 overflow-y-auto">
            {loading ? (
              <p className="p-3 text-sm text-slate-500">Loading leads…</p>
            ) : filteredLeads.length ? (
              filteredLeads.map((lead) => (
                <button
                  type="button"
                  key={lead.id}
                  onClick={() => setSelectedLeadId(lead.id)}
                  className={`w-full rounded-xl border p-3 text-left transition duration-150 hover:-translate-y-0.5 hover:shadow-sm ${
                    selectedLeadId === lead.id
                      ? "border-indigo-200 bg-indigo-50 shadow-sm"
                      : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2 text-sm font-semibold text-slate-800">
                    <Building2 className="h-4 w-4 shrink-0 text-indigo-500" />
                    <span className="truncate">{lead.company_name}</span>
                  </span>
                  <span className="mt-1 block truncate text-xs text-slate-500">
                    {lead.contact_person || lead.industry}
                  </span>
                  <span className={`status-pill mt-2 min-h-6 px-2 py-0 text-[11px] ${statusBadgeClass(lead.status)}`}>
                    <CircleDot className="h-3 w-3" />
                    {lead.status}
                  </span>
                </button>
              ))
            ) : (
              <p className="rounded-xl border border-dashed border-slate-300 p-4 text-center text-sm text-slate-500">
                {search ? "No matching prospects." : "No leads yet."}
              </p>
            )}
          </div>
        </aside>

        <section className="panel-card panel-card-hover">
          {!selectedLead ? (
            <div className="py-12 text-center">
              <h2 className="panel-title">Select a lead to begin</h2>
              <p className="mt-2 text-sm text-slate-500">
                Add a prospect or choose one from the list.
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="eyebrow">Company profile</p>
                  <h2 className="mt-1 flex items-center gap-2 text-xl font-bold tracking-tight">
                    <Building2 className="h-5 w-5 shrink-0 text-indigo-500" />
                    {selectedLead.company_name}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {selectedLead.industry} · {selectedLead.status}
                  </p>
                </div>
                <button
                  className="primary-button w-full sm:w-auto"
                  onClick={() => void runAnalysis()}
                  disabled={analyzing}
                >
                  <Sparkles className="h-4 w-4" />
                  {analyzing ? "Analyzing…" : "Analyze Company"}
                </button>
              </div>
              <dl className="mt-5 grid gap-x-6 sm:grid-cols-2">
                <Detail icon={UserRound} label="Contact" value={selectedLead.contact_person} />
                <Detail icon={Mail} label="Email" value={selectedLead.email} />
                <Detail icon={UsersRound} label="Company size" value={selectedLead.employee_count} />
                <Detail icon={DollarSign} label="Annual revenue" value={null} />
                <Detail icon={MapPin} label="Location" value={selectedLead.location} />
                <Detail icon={ChartNoAxesColumn} label="Funding stage" value={null} />
                <Detail icon={Code2} label="Technology stack" value={selectedLead.technology_stack} />
                <Detail icon={Globe} label="Website" value={selectedLead.website} />
              </dl>
              {selectedLead.description && (
                <div className="mt-4 rounded-xl bg-slate-50 p-4">
                  <h3 className="flex items-center gap-2 text-sm font-semibold">
                    <FileText className="h-4 w-4 text-slate-400" />
                    Company description
                  </h3>
                  <p className="mt-1 text-sm leading-6 text-slate-600">
                    {selectedLead.description}
                  </p>
                </div>
              )}
            </>
          )}
        </section>

        <aside className="panel-card panel-card-hover h-fit">
          <p className="eyebrow">AI powered</p>
          <h2 className="panel-title mt-1 flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-violet-500" />
            Lead Intelligence
          </h2>
          {analysis ? (
            <>
              <div className="mt-5 flex flex-wrap items-center gap-4">
                <ScoreGauge score={analysis.qualification_score} />
                <div className="min-w-[120px] flex-1">
                  <p className="text-sm font-semibold text-emerald-700">
                    <BadgeCheck className="mr-1 inline h-4 w-4" />
                    {analysis.qualification_score >= 70
                      ? "Strong qualification"
                      : analysis.qualification_score >= 40
                        ? "Promising lead"
                        : "Needs nurturing"}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Qualification score
                  </p>
                </div>
              </div>
              <div className="mt-5 space-y-4">
                <div>
                  <h3 className="flex items-center gap-2 text-sm font-bold">
                    <Building2 className="h-4 w-4 text-slate-400" />
                    Company overview
                  </h3>
                  <p className="mt-1 text-sm leading-6 text-slate-600">
                    {analysis.company_overview}
                  </p>
                </div>
                <div>
                  <h3 className="text-sm font-bold">Business needs</h3>
                  <p className="mt-1 whitespace-pre-line text-sm leading-6 text-slate-600">
                    {analysis.business_needs}
                  </p>
                </div>
                <div>
                  <h3 className="text-sm font-bold">Opportunities</h3>
                  <p className="mt-1 whitespace-pre-line text-sm leading-6 text-slate-600">
                    {analysis.opportunities}
                  </p>
                </div>
                <div className="rounded-xl bg-indigo-50 p-3">
                  <p className="text-xs font-bold uppercase text-brand">
                    Recommended action
                  </p>
                  <p className="mt-1 text-sm text-slate-700">
                    {analysis.recommended_action}
                  </p>
                </div>
              </div>
            </>
          ) : (
            <div className="mt-5 rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center">
              <p className="text-sm text-slate-500">
                Analyze this company to generate a qualification score and AI insights.
              </p>
            </div>
          )}
        </aside>
      </div>
      {showCreate && (
        <LeadDialog
          onClose={() => setShowCreate(false)}
          onCreated={refreshAfterCreate}
        />
      )}
    </main>
  );
}
