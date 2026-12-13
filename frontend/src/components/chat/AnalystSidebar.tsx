import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import {
  ArrowUp,
  Building2,
  MessageSquarePlus,
  Trash2,
  X,
} from "lucide-react";
import {
  useAskAnalystMutation,
  useChatSessionDetailQuery,
  useChatSessionsQuery,
  useDeleteChatSessionMutation,
} from "../../hooks/useChatQueries";
import type { ChatCitation, Lead, WorkbenchTab } from "../../types/sales";
import { AnalystMessageBubble } from "./AnalystMessageBubble";
import { ChatbotMascotIcon } from "./ChatbotMascotIcon";

interface AnalystSidebarProps {
  open: boolean;
  leads: Lead[];
  selectedLead: Lead | null;
  onClose: () => void;
  onOpenLead: (leadId: number, tab?: WorkbenchTab) => void;
  onNotify: (msg: string) => void;
}

export function AnalystSidebar({
  open,
  leads,
  selectedLead,
  onClose,
  onOpenLead,
  onNotify,
}: AnalystSidebarProps) {
  const [activeSessionId, setActiveSessionId] = useState<number | null>(null);
  const [scopedLeadId, setScopedLeadId] = useState<number | null>(
    selectedLead?.id ?? null
  );
  const [userOverrodeScope, setUserOverrodeScope] = useState(false);
  const [draftQuestion, setDraftQuestion] = useState("");
  const [requestError, setRequestError] = useState<string | null>(null);

  const viewportRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);

  const sessionsQuery = useChatSessionsQuery(open);
  const sessionDetailQuery = useChatSessionDetailQuery(activeSessionId, open);
  const askMutation = useAskAnalystMutation();
  const deleteMutation = useDeleteChatSessionMutation();

  const sessions = sessionsQuery.data ?? [];
  const messages = sessionDetailQuery.data?.messages ?? [];

  // Keep default account scope synced to active Workbench selection unless user chose a scope manually.
  useEffect(() => {
    if (!userOverrodeScope) {
      setScopedLeadId(selectedLead?.id ?? null);
    }
  }, [selectedLead, userOverrodeScope]);

  // Focus composer on open and support Escape to dismiss cleanly.
  useEffect(() => {
    if (!open) return;
    const focusTimer = window.setTimeout(() => {
      composerRef.current?.focus();
    }, 120);

    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!viewportRef.current) return;
    viewportRef.current.scrollTop = viewportRef.current.scrollHeight;
  }, [messages.length, askMutation.isPending]);

  const scopedLead = useMemo(
    () => leads.find((lead) => lead.id === scopedLeadId) ?? null,
    [leads, scopedLeadId]
  );

  const starterPrompts = useMemo(() => {
    if (scopedLead) {
      return [
        `Summarize key business needs and qualification findings for ${scopedLead.company_name}.`,
        `Analyze call transcripts for ${scopedLead.company_name} and highlight customer questions or risks.`,
        `Review saved outreach emails for ${scopedLead.company_name} and note what context is missing.`,
      ];
    }
    return [
      "Compare our accounts by qualification score and identify which Qualified leads lack an analysis.",
      "Summarize key themes and buyer objections across all transcribed call conversations.",
      "Which prospects have saved outreach emails versus no recorded conversations yet?",
    ];
  }, [scopedLead]);

  const submitQuestion = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || askMutation.isPending) return;

    setRequestError(null);
    setDraftQuestion("");
    try {
      const response = await askMutation.mutateAsync({
        session_id: activeSessionId,
        question: trimmed,
        active_lead_id: scopedLeadId,
      });
      setActiveSessionId(response.session.id);
    } catch (err) {
      setDraftQuestion(trimmed);
      setRequestError(
        err instanceof Error ? err.message : "Unable to analyze question right now."
      );
    }
  };

  const handleFormSubmit = (event: FormEvent) => {
    event.preventDefault();
    void submitQuestion(draftQuestion);
  };

  const handleTextareaKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void submitQuestion(draftQuestion);
    }
  };

  const handleNewThread = () => {
    setActiveSessionId(null);
    setRequestError(null);
    setUserOverrodeScope(false);
    setScopedLeadId(selectedLead?.id ?? null);
    composerRef.current?.focus();
  };

  const handleDeleteCurrentSession = async () => {
    if (!activeSessionId || deleteMutation.isPending) return;
    try {
      await deleteMutation.mutateAsync(activeSessionId);
      setActiveSessionId(null);
      onNotify("Analysis thread deleted");
    } catch (err) {
      setRequestError(
        err instanceof Error ? err.message : "Failed to delete analysis thread."
      );
    }
  };

  const handleNavigateCitation = (citation: ChatCitation) => {
    const tab: WorkbenchTab =
      citation.type === "email"
        ? "outreach"
        : citation.type === "analysis"
          ? "intelligence"
          : "profile";
    onOpenLead(citation.lead_id, tab);
  };

  const latestAssistantId = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === "assistant") return messages[i].id;
    }
    return null;
  }, [messages]);

  return (
    <>
      {open && (
        <div
          className="analyst-mobile-backdrop"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`analyst-sidebar ${open ? "is-open" : ""}`}
        aria-label="Genie AI Chatbot"
        aria-hidden={!open}
      >
        <div className="analyst-sidebar-header">
          <div className="analyst-header-top">
            <div className="analyst-header-identity">
              <span className="analyst-header-orb" aria-hidden="true">
                <ChatbotMascotIcon size={32} />
              </span>
              <div>
                <h2 className="analyst-header-title">Genie</h2>
                <p className="analyst-header-sub">
                  Account &amp; Call Intelligence · Gemini
                </p>
              </div>
            </div>

            <div className="analyst-header-actions">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={handleNewThread}
                title="Start a new analysis thread"
                aria-label="New analysis thread"
              >
                <MessageSquarePlus size={15} aria-hidden="true" />
              </button>
              {activeSessionId !== null && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => void handleDeleteCurrentSession()}
                  disabled={deleteMutation.isPending}
                  title="Delete current thread"
                  aria-label="Delete current thread"
                >
                  <Trash2 size={15} aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={onClose}
                title="Close Genie sidebar (Esc)"
                aria-label="Close Genie sidebar"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="analyst-controls-strip">
            <label className="analyst-scope-pill">
              <Building2 size={13} aria-hidden="true" />
              <span className="sr-only">Account scope</span>
              <select
                value={scopedLeadId !== null ? String(scopedLeadId) : ""}
                onChange={(e) => {
                  const val = e.target.value;
                  setUserOverrodeScope(true);
                  setScopedLeadId(val ? Number(val) : null);
                }}
                aria-label="Scope analysis to account"
              >
                <option value="">All Accounts ({leads.length})</option>
                {leads.map((lead) => (
                  <option key={lead.id} value={lead.id}>
                    {lead.company_name} · {lead.status}
                  </option>
                ))}
              </select>
            </label>

            <label className="analyst-thread-pill">
              <span className="sr-only">Saved analysis threads</span>
              <select
                value={activeSessionId !== null ? String(activeSessionId) : ""}
                onChange={(e) => {
                  const val = e.target.value;
                  setActiveSessionId(val ? Number(val) : null);
                  setRequestError(null);
                }}
                aria-label="Switch saved analysis thread"
              >
                <option value="">
                  New thread{sessions.length > 0 ? ` (${sessions.length} saved)` : ""}
                </option>
                {sessions.map((session) => (
                  <option key={session.id} value={session.id}>
                    {session.title} ({session.message_count})
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div ref={viewportRef} className="analyst-sidebar-body">
          {activeSessionId !== null && sessionDetailQuery.isPending ? (
            <div className="analyst-empty-state">
              <p className="analyst-empty-desc">Loading conversation history...</p>
            </div>
          ) : messages.length === 0 ? (
            <div className="analyst-empty-state">
              <div className="analyst-empty-badge">
                {scopedLead
                  ? `Scoped to ${scopedLead.company_name}`
                  : "All-Account & Transcript Scope"}
              </div>
              <h3 className="analyst-empty-title">
                Ask analytical questions over your accounts &amp; calls
              </h3>
              <p className="analyst-empty-desc">
                Inspects prospect profiles, saved AI company analyses, outreach
                email drafts, and transcribed call recordings without modifying data.
              </p>

              <div className="analyst-starter-list">
                {starterPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    className="analyst-starter-btn"
                    onClick={() => void submitQuestion(prompt)}
                    disabled={askMutation.isPending}
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="analyst-messages-stack">
              {messages.map((message) => (
                <AnalystMessageBubble
                  key={message.id}
                  message={message}
                  isLatestAssistant={message.id === latestAssistantId}
                  onSelectFollowUp={(prompt) => void submitQuestion(prompt)}
                  onNavigateCitation={handleNavigateCitation}
                />
              ))}
            </div>
          )}

          {askMutation.isPending && (
            <div className="analyst-thinking-pill" role="status" aria-live="polite">
              <span className="analyst-thinking-dot" aria-hidden="true" />
              <span>Genie is analyzing account records &amp; call transcripts...</span>
            </div>
          )}

          {requestError && (
            <div className="alert-banner alert-error" role="alert" style={{ marginTop: 10 }}>
              <span>{requestError}</span>
            </div>
          )}
        </div>

        <form className="analyst-sidebar-footer" onSubmit={handleFormSubmit}>
          <div className="analyst-composer-shell">
            <textarea
              ref={composerRef}
              className="analyst-composer-input"
              rows={2}
              placeholder={
                scopedLead
                  ? `Ask Genie about ${scopedLead.company_name}, emails, or transcripts...`
                  : "Ask Genie about leads, company analyses, emails, or transcripts..."
              }
              value={draftQuestion}
              onChange={(e) => setDraftQuestion(e.target.value)}
              onKeyDown={handleTextareaKeyDown}
              disabled={askMutation.isPending}
              aria-label="Ask Genie a question"
            />
            <button
              type="submit"
              className="analyst-send-btn"
              disabled={!draftQuestion.trim() || askMutation.isPending}
              aria-label="Send question"
              title="Send question (Enter)"
            >
              <ArrowUp size={16} aria-hidden="true" />
            </button>
          </div>
          <div className="analyst-footer-note">
            Read-only Q&amp;A over Leads, Analyses, Outreach &amp; Transcripts · Esc to close
          </div>
        </form>
      </aside>
    </>
  );
}
