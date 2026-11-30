import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { useParams } from "react-router-dom";
import {
  getApiErrorMessage,
} from "../api/client";
import {
  getCRMSyncLogs,
  getRecentActivity,
  getSalesInteractions,
  summarizeConversation,
  syncCRM,
  updateActionItem,
} from "../api/conversations";
import { getLeads } from "../api/leads";
import { useAuth } from "../auth/AuthContext";
import { useToast } from "../components/ToastProvider";
import {
  ActionCheckboxIcon,
  CalendarIcon,
  CRMSyncIcon,
  EnvelopeIcon,
  FilterTabsIcon,
  HubSpotBadgeIcon,
  MicIcon,
  NoteIcon,
  PhoneIcon,
  SalesforceBadgeIcon,
  SendIcon,
  SparklesIcon,
  TimelineActivityIcon,
  TranscriptIcon,
} from "../components/icons";
import type { Lead } from "../types/lead";
import type {
  ActivityType,
  ActionItem,
  CRMPlatform,
  CRMStatus,
  CRMSyncLog,
  InteractionType,
  RecentActivity,
  SalesInteraction,
} from "../types/conversations";

type PanelName = "summary" | "crm" | "activity";
type PlatformFilter = "All" | CRMPlatform;

const mobileTabs: { id: PanelName; label: string }[] = [
  { id: "summary", label: "Meeting Summary" },
  { id: "crm", label: "CRM Sync" },
  { id: "activity", label: "Recent Activity" },
];

const interactionTypes: InteractionType[] = [
  "Discovery Call",
  "Demo",
  "Follow-up",
];

const crmStatusClasses: Record<CRMStatus, string> = {
  Synced: "crm-pill--green",
  Added: "crm-pill--green",
  Updated: "crm-pill--blue",
  Moved: "crm-pill--amber",
  New: "crm-pill--teal",
  Failed: "crm-pill--rose",
  Pending: "crm-pill--rose",
};

const activityStyles: Record<
  ActivityType,
  { label: string; className: string; icon: typeof EnvelopeIcon }
> = {
  email_opened: {
    label: "Email opened",
    className: "bg-sky-50 text-sky-600",
    icon: EnvelopeIcon,
  },
  discovery_call: {
    label: "Discovery call completed",
    className: "bg-emerald-50 text-emerald-600",
    icon: PhoneIcon,
  },
  demo_scheduled: {
    label: "Demo scheduled",
    className: "bg-violet-50 text-violet-600",
    icon: CalendarIcon,
  },
  internal_note: {
    label: "Internal note added",
    className: "bg-orange-50 text-orange-600",
    icon: NoteIcon,
  },
  outreach_sent: {
    label: "Initial outreach email sent",
    className: "bg-indigo-50 text-brand",
    icon: SendIcon,
  },
};

function formatDate(value: string | null | undefined): string {
  if (!value) return "No date set";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

function formatTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function SkeletonCard() {
  return (
    <div className="animate-pulse rounded-xl border border-slate-200 p-4">
      <div className="h-3 w-1/3 rounded bg-slate-200" />
      <div className="mt-4 h-3 w-full rounded bg-slate-100" />
      <div className="mt-2 h-3 w-2/3 rounded bg-slate-100" />
    </div>
  );
}

function CRMPlatformIcon({ platform }: { platform: CRMPlatform }) {
  return platform === "Salesforce" ? (
    <SalesforceBadgeIcon className="h-5 w-5 text-sky-600" />
  ) : (
    <HubSpotBadgeIcon className="h-5 w-5 text-orange-600" />
  );
}

function StatusBadge({ status }: { status: CRMStatus }) {
  return (
    <span className={`crm-pill ${crmStatusClasses[status]}`}>
      {status}
    </span>
  );
}

function SyncCard({ log }: { log: CRMSyncLog }) {
  const descriptions: Record<CRMStatus, string> = {
    Synced: "Contact synced",
    Added: "Contact synced",
    Updated: "Activity logged",
    Moved: "Deal stage updated",
    New: "Task created",
    Failed: "Sync failed",
    Pending: "Sync pending",
  };
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <CRMPlatformIcon platform={log.crm_platform} />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-800">
              {descriptions[log.sync_status]}
            </p>
            <p className="mt-1 text-xs text-slate-500">{log.crm_platform}</p>
          </div>
        </div>
        <StatusBadge status={log.sync_status} />
      </div>
      {log.sync_status === "Moved" &&
        (log.previous_stage || log.current_stage) && (
          <p className="mt-3 text-xs text-slate-600">
            {log.previous_stage ?? "Previous"} <span aria-hidden="true">→</span>{" "}
            {log.current_stage ?? "Current"}
          </p>
        )}
      {log.message && (
        <p className="mt-3 text-xs leading-5 text-slate-600">{log.message}</p>
      )}
      <p className="mt-3 text-xs text-slate-400">{formatTime(log.timestamp)}</p>
    </article>
  );
}

function OverallSyncBadge({ status }: { status: CRMStatus }) {
  const dotClass =
    status === "Synced" || status === "Added"
      ? "bg-emerald-500"
      : status === "Updated"
        ? "bg-sky-500"
        : status === "Moved"
          ? "bg-amber-500"
          : status === "New"
            ? "bg-teal-500"
            : "bg-rose-500";
  return (
    <span
      className={`crm-pill inline-flex items-center gap-1.5 ${crmStatusClasses[status]}`}
    >
      <span className={`h-2 w-2 rounded-full ${dotClass}`} />
      {status}
    </span>
  );
}

function ActionItemCard({
  item,
  disabled,
  onToggle,
}: {
  item: ActionItem;
  disabled: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="action-item-card flex gap-3 rounded-xl border p-3.5">
      <button
        type="button"
        className="mt-0.5 grid h-11 w-11 shrink-0 place-items-center rounded-lg text-slate-600 hover:bg-yellow-100 disabled:opacity-50"
        aria-label={item.completed ? "Mark as incomplete" : "Mark as complete"}
        aria-pressed={item.completed}
        disabled={disabled}
        onClick={onToggle}
      >
        <ActionCheckboxIcon
          checked={item.completed}
          className={`h-5 w-5 ${item.completed ? "text-emerald-600" : "text-slate-400"}`}
        />
      </button>
      <div className="min-w-0 flex-1">
        <p
          className={`text-sm font-medium leading-5 ${item.completed ? "text-slate-500 line-through" : "text-slate-800"}`}
        >
          {item.description}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
          <span>Assignee: {item.assigned_to || "Unassigned"}</span>
          <span className="due-date-badge rounded-full border px-2 py-1 font-semibold">
            Due: {formatDate(item.due_date)}
          </span>
        </div>
      </div>
    </div>
  );
}

function SummaryDialog({
  leadId,
  lead,
  busy,
  onClose,
  onGenerated,
}: {
  leadId: number;
  lead: Lead;
  busy: boolean;
  onClose: () => void;
  onGenerated: (interaction: SalesInteraction) => void;
}) {
  const { notify } = useToast();
  const [interactionType, setInteractionType] =
    useState<InteractionType>("Discovery Call");
  const [transcript, setTranscript] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    try {
      const result = await summarizeConversation({
        lead_id: leadId,
        interaction_type: interactionType,
        transcript: transcript.trim(),
      });
      onGenerated({
        interaction_id: result.interaction_id,
        lead_id: leadId,
        interaction_type: result.interaction_type ?? interactionType,
        contact_name: result.contact_name ?? lead.contact_person ?? "Company Owner",
        contact_role: result.contact_role ?? null,
        company_name: result.company_name ?? lead.company_name,
        duration_minutes: result.duration_minutes ?? null,
        timestamp: result.timestamp ?? new Date().toISOString(),
        summary: result.summary,
        key_discussion_points: result.key_discussion_points ?? [],
        action_items: result.action_items ?? [],
      });
      notify("AI meeting summary generated.", "success");
      onClose();
    } catch (error) {
      notify(getApiErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !submitting) onClose();
      }}
    >
      <section
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-xl sm:p-7"
        role="dialog"
        aria-modal="true"
        aria-labelledby="summary-dialog-title"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="ai-pill inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold">
              <SparklesIcon className="h-3.5 w-3.5" /> AI Powered
            </span>
            <h2
              id="summary-dialog-title"
              className="mt-3 text-xl font-bold text-slate-900"
            >
              Summarize a conversation
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Add call notes or a transcript to create a structured meeting summary.
            </p>
          </div>
          <button
            type="button"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"
            aria-label="Close dialog"
            onClick={onClose}
          >
            ×
          </button>
        </div>
        <form className="mt-6 space-y-4" onSubmit={submit}>
          <label className="block text-sm font-semibold text-slate-700">
            Interaction type
            <select
              className="form-input mt-1.5"
              value={interactionType}
              onChange={(event) =>
                setInteractionType(event.target.value as InteractionType)
              }
            >
              {interactionTypes.map((type) => (
                <option key={type}>{type}</option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-semibold text-slate-700">
            Meeting transcript or notes
            <textarea
              className="form-input mt-1.5 min-h-44 resize-y"
              value={transcript}
              onChange={(event) => setTranscript(event.target.value)}
              placeholder="Paste call notes or a transcript…"
              required
              minLength={10}
            />
          </label>
          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <button
              type="button"
              className="secondary-button"
              disabled={submitting || busy}
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="primary-button"
              disabled={submitting || busy || transcript.trim().length < 10}
            >
              <SparklesIcon className="h-4 w-4" />
              {submitting ? "Generating…" : "Generate AI Summary"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default function ConversationsPage() {
  const { id } = useParams();
  const routeLeadId = id ? Number(id) : null;
  const { user, logout } = useAuth();
  const { notify } = useToast();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [lead, setLead] = useState<Lead | null>(null);
  const [syncLogs, setSyncLogs] = useState<CRMSyncLog[]>([]);
  const [interactions, setInteractions] = useState<SalesInteraction[]>([]);
  const [activities, setActivities] = useState<RecentActivity[]>([]);
  const [platformFilter, setPlatformFilter] = useState<PlatformFilter>("All");
  const [activePanel, setActivePanel] = useState<PanelName>("summary");
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [updatingItems, setUpdatingItems] = useState<number[]>([]);
  const loadSequence = useRef(0);

  const loadLeadData = useCallback(async (leadId: number) => {
    const sequence = ++loadSequence.current;
    setLoading(true);
    const [syncResult, interactionResult, activityResult] =
      await Promise.allSettled([
        getCRMSyncLogs(leadId),
        getSalesInteractions(leadId),
        getRecentActivity(leadId),
      ]);

    if (sequence !== loadSequence.current) return;
    if (syncResult.status === "fulfilled") setSyncLogs(syncResult.value);
    else {
      setSyncLogs([]);
      notify(`Could not load CRM sync history: ${getApiErrorMessage(syncResult.reason)}`);
    }
    if (interactionResult.status === "fulfilled") {
      setInteractions(interactionResult.value);
    } else {
      setInteractions([]);
      notify(`Could not load conversations: ${getApiErrorMessage(interactionResult.reason)}`);
    }
    if (activityResult.status === "fulfilled") setActivities(activityResult.value);
    else {
      setActivities([]);
      notify(`Could not load recent activity: ${getApiErrorMessage(activityResult.reason)}`);
    }
    setLoading(false);
  }, [notify]);

  useEffect(() => {
    let active = true;
    getLeads()
      .then(async (items) => {
        if (!active) return;
        setLeads(items);
        const selected =
          (routeLeadId !== null
            ? items.find((item) => item.id === routeLeadId)
            : undefined) ??
          items[0] ??
          null;
        setLead(selected);
        if (selected) await loadLeadData(selected.id);
        else setLoading(false);
      })
      .catch((error: unknown) => {
        if (!active) return;
        notify(`Could not load leads: ${getApiErrorMessage(error)}`);
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loadLeadData, notify, routeLeadId]);

  const filteredSyncLogs = useMemo(
    () =>
      platformFilter === "All"
        ? syncLogs
        : syncLogs.filter((log) => log.crm_platform === platformFilter),
    [platformFilter, syncLogs],
  );
  const currentInteraction = interactions[0] ?? null;
  const overallSyncStatus: CRMStatus = syncLogs[0]?.sync_status ?? "Pending";

  async function handleSync() {
    if (!lead) return;
    setSyncing(true);
    try {
      await syncCRM(lead.id);
      notify("CRM sync completed.", "success");
      await loadLeadData(lead.id);
    } catch (error) {
      notify(getApiErrorMessage(error));
    } finally {
      setSyncing(false);
    }
  }

  async function handleActionToggle(
    interaction: SalesInteraction,
    item: ActionItem,
  ) {
    setUpdatingItems((current) => [...current, item.action_item_id]);
    try {
      const updated = await updateActionItem(
        interaction.interaction_id,
        item.action_item_id,
        !item.completed,
      );
      setInteractions((current) =>
        current.map((entry) =>
          entry.interaction_id === interaction.interaction_id
            ? {
                ...entry,
                action_items: entry.action_items.map((action) =>
                  action.action_item_id === item.action_item_id
                    ? updated
                    : action,
                ),
              }
            : entry,
        ),
      );
    } catch (error) {
      notify(getApiErrorMessage(error));
    } finally {
      setUpdatingItems((current) =>
        current.filter((idValue) => idValue !== item.action_item_id),
      );
    }
  }

  function handleGenerated(interaction: SalesInteraction) {
    setInteractions((current) => [interaction, ...current]);
  }

  const tabs = (
    <div className="sticky top-0 z-20 -mx-4 border-b border-slate-200 bg-white/95 px-2 py-2 backdrop-blur md:hidden">
      <div
        className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1"
        role="tablist"
        aria-label="Conversation panels"
      >
        {mobileTabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activePanel === tab.id}
            className={`min-h-11 rounded-lg px-1 text-xs font-semibold leading-4 ${
              activePanel === tab.id
                ? "bg-brand text-white shadow-sm"
                : "text-slate-600"
            }`}
            onClick={() => setActivePanel(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-indigo-50 text-brand">
              <SparklesIcon className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="font-bold leading-5 text-slate-900">SalesGenie AI</p>
              <p className="text-xs text-slate-500">Conversation intelligence</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden max-w-48 truncate text-sm text-slate-600 sm:inline">
              {user?.email}
            </span>
            <button className="secondary-button min-h-11" onClick={logout}>
              Sign out
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1600px] px-4 pb-8 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 py-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-brand">Milestone 3</p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
              Conversations
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Review meeting intelligence, CRM updates, and next steps.
            </p>
          </div>
          <label className="w-full text-sm font-semibold text-slate-700 sm:w-72">
            Company Owner / lead
            <select
              className="form-input mt-1.5"
              value={lead?.id ?? ""}
              onChange={(event) => {
                const next = leads.find(
                  (item) => item.id === Number(event.target.value),
                );
                if (!next) return;
                setLead(next);
                void loadLeadData(next.id);
              }}
              disabled={!leads.length}
            >
              {!leads.length && <option value="">No leads available</option>}
              {leads.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.contact_person || "Company Owner"} — {item.company_name}
                </option>
              ))}
            </select>
          </label>
        </div>

        {tabs}

        {!lead && !loading ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
            <h2 className="text-lg font-bold">No leads yet</h2>
            <p className="mt-2 text-sm text-slate-500">
              Create a lead first, then return to review its conversations.
            </p>
          </div>
        ) : (
          <div className="grid gap-5 pt-4 md:grid-cols-2 md:pt-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.35fr)_minmax(0,0.9fr)]">
            <section
              className={`${activePanel === "crm" ? "block" : "hidden"} min-w-0 md:block`}
              aria-labelledby="crm-title"
            >
              <div className="panel-card">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="eyebrow">Connected systems</p>
                    <h2 id="crm-title" className="panel-title mt-1">
                      CRM Sync Status
                    </h2>
                  </div>
                  <OverallSyncBadge status={overallSyncStatus} />
                </div>
                <button
                  className="primary-button mt-4 w-full"
                  disabled={!lead || syncing}
                  onClick={() => void handleSync()}
                >
                  <CRMSyncIcon
                    className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`}
                  />
                  {syncing ? "Syncing…" : "Sync Now"}
                </button>
                <div className="mt-5 flex flex-wrap gap-2" aria-label="Filter CRM logs">
                  {(["All", "Salesforce", "HubSpot"] as PlatformFilter[]).map(
                    (filter) => (
                      <button
                        key={filter}
                        type="button"
                        className={`inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-3 text-sm font-semibold ${
                          platformFilter === filter
                            ? "border-indigo-200 bg-indigo-50 text-brand"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        }`}
                        onClick={() => setPlatformFilter(filter)}
                      >
                        <FilterTabsIcon className="h-4 w-4" />
                        {filter}
                      </button>
                    ),
                  )}
                </div>
                <div className="mt-4 space-y-3">
                  {loading ? (
                    <>
                      <SkeletonCard />
                      <SkeletonCard />
                    </>
                  ) : filteredSyncLogs.length ? (
                    filteredSyncLogs.map((log) => (
                      <SyncCard key={log.sync_id} log={log} />
                    ))
                  ) : (
                    <EmptyState text="No CRM sync activity to show." />
                  )}
                </div>
              </div>
            </section>

            <section
              className={`${activePanel === "summary" ? "block" : "hidden"} min-w-0 md:col-span-2 lg:col-span-1 lg:block`}
              aria-labelledby="summary-title"
            >
              <div className="panel-card">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="eyebrow">Conversation intelligence</p>
                    <h2 id="summary-title" className="panel-title mt-1">
                      Meeting Summary
                    </h2>
                  </div>
                  <span className="ai-pill inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold">
                    <SparklesIcon className="h-3.5 w-3.5" />
                    AI Powered
                  </span>
                </div>

                {loading ? (
                  <div className="mt-5 space-y-3">
                    <SkeletonCard />
                    <SkeletonCard />
                  </div>
                ) : currentInteraction ? (
                  <>
                    <div className="mt-5 rounded-xl bg-slate-50 p-4">
                      <div className="flex items-start gap-3">
                        <div className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-indigo-100 text-sm font-bold text-brand">
                          {(currentInteraction.contact_name || "C")
                            .slice(0, 1)
                            .toUpperCase()}
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3 className="truncate font-semibold">
                            {currentInteraction.contact_name}
                          </h3>
                          <p className="text-sm text-slate-500">
                            {currentInteraction.contact_role || "Company Owner"}
                            {currentInteraction.duration_minutes
                              ? ` · ${currentInteraction.duration_minutes} min`
                              : ""}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {currentInteraction.company_name || lead?.company_name}
                            {" · "}
                            {formatDate(currentInteraction.timestamp)}
                          </p>
                        </div>
                        <TranscriptIcon className="h-5 w-5 shrink-0 text-brand" />
                      </div>
                      <p className="mt-4 text-sm leading-6 text-slate-700">
                        {currentInteraction.summary}
                      </p>
                    </div>

                    <div className="mt-5">
                      <h3 className="text-sm font-bold text-slate-800">
                        Key discussion points
                      </h3>
                      {currentInteraction.key_discussion_points.length ? (
                        <ul className="mt-3 space-y-2.5">
                          {currentInteraction.key_discussion_points.map(
                            (point, index) => (
                              <li
                                key={`${index}-${point}`}
                                className="flex gap-2.5 text-sm leading-5 text-slate-600"
                              >
                                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
                                {point}
                              </li>
                            ),
                          )}
                        </ul>
                      ) : (
                        <p className="mt-2 text-sm text-slate-500">
                          No discussion points were returned.
                        </p>
                      )}
                    </div>

                    <div className="mt-6">
                      <div className="flex items-center justify-between gap-3">
                        <h3 className="text-sm font-bold text-slate-800">
                          Action items
                        </h3>
                        <span className="text-xs text-slate-500">
                          {currentInteraction.action_items.filter(
                            (item) => item.completed,
                          ).length}
                          /{currentInteraction.action_items.length} complete
                        </span>
                      </div>
                      <div className="mt-3 space-y-2.5">
                        {currentInteraction.action_items.length ? (
                          currentInteraction.action_items.map((item) => (
                            <ActionItemCard
                              key={item.action_item_id}
                              item={item}
                              disabled={updatingItems.includes(
                                item.action_item_id,
                              )}
                              onToggle={() =>
                                void handleActionToggle(
                                  currentInteraction,
                                  item,
                                )
                              }
                            />
                          ))
                        ) : (
                          <p className="rounded-xl border border-dashed border-slate-300 p-4 text-sm text-slate-500">
                            No action items for this meeting.
                          </p>
                        )}
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="mt-5">
                    <EmptyState text="No meeting summary yet. Add a transcript to get started." />
                  </div>
                )}

                <button
                  type="button"
                  className="secondary-button mt-5 w-full border-violet-200 text-violet-700 hover:bg-violet-50"
                  disabled={!lead}
                  onClick={() => setSummaryOpen(true)}
                >
                  <MicIcon className="h-4 w-4" />
                  Add transcript / notes
                </button>
              </div>
            </section>

            <section
              className={`${activePanel === "activity" ? "block" : "hidden"} min-w-0 md:col-span-2 lg:col-span-1 lg:block`}
              aria-labelledby="activity-title"
            >
              <div className="panel-card">
                <div>
                  <p className="eyebrow">Company Owner history</p>
                  <h2 id="activity-title" className="panel-title mt-1">
                    Recent Activity
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {lead?.contact_person || "Selected Company Owner"}
                  </p>
                </div>
                <div className="mt-5 space-y-0">
                  {loading ? (
                    <div className="space-y-3">
                      <SkeletonCard />
                      <SkeletonCard />
                    </div>
                  ) : activities.length ? (
                    activities.map((activity, index) => {
                      const style = activityStyles[activity.activity_type];
                      const ActivityIcon = style.icon;
                      return (
                        <div
                          key={activity.activity_id}
                          className="relative flex gap-3 pb-5 last:pb-0"
                        >
                          {index < activities.length - 1 && (
                            <span className="absolute bottom-0 left-5 top-10 w-px bg-slate-200" />
                          )}
                          <span
                            className={`z-10 grid h-10 w-10 shrink-0 place-items-center rounded-full ${style.className}`}
                          >
                            <ActivityIcon className="h-4.5 w-4.5" />
                          </span>
                          <div className="min-w-0 flex-1 pt-0.5">
                            <p className="text-sm font-semibold text-slate-800">
                              {activity.title || style.label}
                            </p>
                            {activity.description && (
                              <p className="mt-1 text-sm leading-5 text-slate-500">
                                {activity.description}
                              </p>
                            )}
                            <p className="mt-1.5 text-xs text-slate-400">
                              {formatTime(activity.timestamp)}
                            </p>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <EmptyState text="No recent activity to show." />
                  )}
                </div>
                <div className="mt-5 flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-xs text-slate-500">
                  <TimelineActivityIcon className="h-4 w-4 shrink-0" />
                  Activity updates as this lead engages with your team.
                </div>
              </div>
            </section>
          </div>
        )}
      </div>

      {summaryOpen && lead && (
        <SummaryDialog
          leadId={lead.id}
          lead={lead}
          busy={false}
          onClose={() => setSummaryOpen(false)}
          onGenerated={handleGenerated}
        />
      )}
    </main>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center">
      <p className="text-sm text-slate-500">{text}</p>
    </div>
  );
}
