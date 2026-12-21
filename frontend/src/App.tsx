import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import {
  api,
  clearStoredAuth,
  getStoredAccessToken,
  setUnauthorizedHandler,
} from "./api/client";
import { DashboardView } from "./components/DashboardView";
import { QueryErrorBoundary } from "./components/QueryErrorBoundary";
import {
  DirectoryView,
  type DirectoryDisplayMode,
} from "./components/DirectoryView";
import {
  PipelineLedgerView,
  type PipelineLedgerTab,
} from "./components/PipelineLedgerView";
import {
  AlertIcon,
  BrandEmblem,
  CloudIcon,
  DatabaseIcon,
  DirectoryIcon,
  FileTextIcon,
  ForecastIcon,
  LogOutIcon,
  MenuIcon,
  PlusIcon,
  RefreshIcon,
  SearchIcon,
  WorkbenchIcon,
} from "./components/Icons";
import { LandingPage } from "./components/LandingPage";
import { LeadFormDrawer } from "./components/LeadFormDrawer";
import { LoginPage } from "./components/LoginPage";
import { ConversationUpload } from "./components/ConversationUpload";
import { CRMIntegration } from "./components/CRMIntegration";
import { ThemeToggle } from "./components/ThemeToggle";
import { WorkbenchView } from "./components/WorkbenchView";
import { AnalystSidebar } from "./components/chat/AnalystSidebar";
import { FloatingAnalystLauncher } from "./components/chat/FloatingAnalystLauncher";
import { useTheme } from "./context/ThemeContext";
import { SAMPLE_PROSPECTS } from "./data/sampleProspects";
import type {
  AuthUser,
  Lead,
  LeadCreatePayload,
  LeadIntelligenceBundle,
  ScoreRequest,
  WorkbenchTab,
  WorkspaceView,
} from "./types/sales";

interface ToastMessage {
  id: number;
  text: string;
}

const VIEW_TITLES: Record<WorkspaceView, string> = {
  dashboard: "Dashboard",
  pipeline: "Revenue Ledger",
  directory: "Prospect Directory",
  workbench: "Account Workbench",
  conversations: "Conversation Intelligence",
  crm: "CRM Integration",
};

const VALID_VIEWS: readonly WorkspaceView[] = [
  "dashboard",
  "pipeline",
  "directory",
  "workbench",
  "conversations",
  "crm",
];

function parseHashState(): { entered: boolean; view: WorkspaceView } {
  const raw = window.location.hash.replace(/^#\/?/, "").trim();
  if (raw === "forecast") {
    return { entered: true, view: "dashboard" };
  }
  if (VALID_VIEWS.includes(raw as WorkspaceView)) {
    return { entered: true, view: raw as WorkspaceView };
  }
  return { entered: false, view: "dashboard" };
}

export function App() {
  const { resolvedTheme } = useTheme();
  const [apiStatus, setApiStatus] = useState<"checking" | "online" | "degraded">("checking");
  const [leads, setLeads] = useState<Lead[]>([]);
  const [intelligence, setIntelligence] = useState<
    Record<number, LeadIntelligenceBundle>
  >({});
  const [loading, setLoading] = useState(true);
  const [globalError, setGlobalError] = useState<string | null>(null);

  const initialRoute = useMemo(() => parseHashState(), []);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [authChecking, setAuthChecking] = useState<boolean>(() =>
    Boolean(getStoredAccessToken())
  );
  const [isEntered, setIsEntered] = useState<boolean>(false);
  const [loginDestination, setLoginDestination] = useState<WorkspaceView | null>(
    initialRoute.entered && !getStoredAccessToken() ? initialRoute.view : null
  );
  const operatorEmail = currentUser?.email ?? null;
  const [activeView, setActiveView] = useState<WorkspaceView>(initialRoute.view);
  const [selectedLeadId, setSelectedLeadId] = useState<number | null>(null);
  const [workbenchTab, setWorkbenchTab] = useState<WorkbenchTab>("intelligence");
  const [mobileRailOpen, setMobileRailOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem("salesgenie_rail_collapsed") === "true";
    } catch {
      return false;
    }
  });

  const toggleSidebarCollapsed = useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem("salesgenie_rail_collapsed", String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [analystOpen, setAnalystOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [drawerSaving, setDrawerSaving] = useState(false);
  const [drawerError, setDrawerError] = useState<string | null>(null);

  const [seedingSamples, setSeedingSamples] = useState(false);
  const [analyzingLeadIds, setAnalyzingLeadIds] = useState<Record<number, boolean>>({});
  const [directoryMode, setDirectoryMode] = useState<DirectoryDisplayMode>("board");
  const [directoryStage, setDirectoryStage] = useState<string>("All");
  const [pipelineOpenSaleForm, setPipelineOpenSaleForm] = useState<boolean>(false);
  const [salePrefillDescription, setSalePrefillDescription] = useState<string>("");

  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toastIdRef = useRef(1);

  const notify = useCallback((text: string) => {
    const id = toastIdRef.current++;
    setToasts((prev) => [...prev, { id, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const hydrateLeadIntel = useCallback(async (leadList: Lead[]) => {
    const entries = await Promise.all(
      leadList.map(async (lead) => {
        const [analysisRes, scoreRes, emailsRes] = await Promise.allSettled([
          api.getLatestAnalysis(lead.id),
          api.getLatestScore(lead.id),
          api.listEmails(lead.id),
        ]);

        return [
          lead.id,
          {
            analysis: analysisRes.status === "fulfilled" ? analysisRes.value : null,
            score: scoreRes.status === "fulfilled" ? scoreRes.value : null,
            emails: emailsRes.status === "fulfilled" ? emailsRes.value : [],
            recommendation: null,
          } satisfies LeadIntelligenceBundle,
        ] as const;
      })
    );

    setIntelligence((prev) => {
      const next: Record<number, LeadIntelligenceBundle> = {};
      for (const [id, bundle] of entries) {
        next[id] = {
          ...bundle,
          recommendation: prev[id]?.recommendation ?? null,
        };
      }
      return next;
    });
  }, []);

  const refreshWorkspace = useCallback(async () => {
    setLoading(true);
    setGlobalError(null);
    setApiStatus("checking");

    try {
      await api.checkHealth();
      setApiStatus("online");
    } catch {
      setApiStatus("degraded");
    }

    try {
      const fetchedLeads = await api.listLeads({ limit: 200 });
      setLeads(fetchedLeads);
      setSelectedLeadId((prev) => {
        if (prev && fetchedLeads.some((l) => l.id === prev)) return prev;
        return fetchedLeads[0]?.id ?? null;
      });
      await hydrateLeadIntel(fetchedLeads);
      setApiStatus("online");
    } catch (err) {
      setApiStatus("degraded");
      setGlobalError(
        err instanceof Error
          ? `Unable to reach SalesGenie API: ${err.message}`
          : "Unable to load leads from the backend server."
      );
    } finally {
      setLoading(false);
    }
  }, [hydrateLeadIntel]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setCurrentUser(null);
      setIsEntered(false);
      setLeads([]);
      setIntelligence({});
      setLoginDestination(activeView);
      notify("Your session expired. Please sign in again.");
    });
    return () => setUnauthorizedHandler(null);
  }, [activeView, notify]);

  useEffect(() => {
    let active = true;
    if (!getStoredAccessToken()) {
      setAuthChecking(false);
      return () => {
        active = false;
      };
    }

    void api
      .getMe()
      .then((user) => {
        if (!active) return;
        setCurrentUser(user);
        if (initialRoute.entered) {
          setIsEntered(true);
          setLoginDestination(null);
        }
      })
      .catch(() => {
        if (!active) return;
        clearStoredAuth();
        setCurrentUser(null);
        if (initialRoute.entered) {
          setLoginDestination(initialRoute.view);
        }
      })
      .finally(() => {
        if (active) setAuthChecking(false);
      });

    return () => {
      active = false;
    };
  }, [initialRoute]);

  useEffect(() => {
    if (isEntered && currentUser) {
      void refreshWorkspace();
    }
  }, [isEntered, currentUser, refreshWorkspace]);

  // Keyboard shortcut: '/' or Ctrl/Cmd+K focuses search; Ctrl/Cmd+J toggles AI Analyst
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === "j" && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        setAnalystOpen((prev) => !prev);
      } else if (
        (event.key === "k" && (event.ctrlKey || event.metaKey)) ||
        (event.key === "/" &&
          document.activeElement?.tagName !== "INPUT" &&
          document.activeElement?.tagName !== "TEXTAREA" &&
          document.activeElement?.tagName !== "SELECT")
      ) {
        event.preventDefault();
        searchInputRef.current?.focus();
      } else if (event.key === "Escape") {
        setSearchFocused(false);
        setMobileRailOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const selectedLead = useMemo(
    () => leads.find((l) => l.id === selectedLeadId) ?? null,
    [leads, selectedLeadId]
  );

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return leads
      .filter(
        (l) =>
          l.company_name.toLowerCase().includes(q) ||
          l.industry.toLowerCase().includes(q) ||
          (l.contact_person ?? "").toLowerCase().includes(q)
      )
      .slice(0, 7);
  }, [leads, searchQuery]);

  const openLeadInWorkbench = (leadId: number, tab?: WorkbenchTab) => {
    setSelectedLeadId(leadId);
    if (tab) setWorkbenchTab(tab);
    setActiveView("workbench");
    setSearchQuery("");
    setSearchFocused(false);
    setMobileRailOpen(false);
  };

  const handleSaveLeadForm = async (
    payload: LeadCreatePayload,
    editingLeadId?: number
  ) => {
    setDrawerSaving(true);
    setDrawerError(null);
    try {
      if (editingLeadId) {
        const updated = await api.updateLead(editingLeadId, payload);
        setLeads((prev) =>
          prev.map((l) => (l.id === editingLeadId ? updated : l))
        );
        notify(`Updated ${updated.company_name}`);
      } else {
        const created = await api.createLead(payload);
        setLeads((prev) => [created, ...prev]);
        setIntelligence((prev) => ({
          ...prev,
          [created.id]: {
            analysis: null,
            score: null,
            emails: [],
            recommendation: null,
          },
        }));
        setSelectedLeadId(created.id);
        setActiveView("workbench");
        setWorkbenchTab("intelligence");
        notify(`Created prospect ${created.company_name}`);
      }
      setDrawerOpen(false);
      setEditingLead(null);
    } catch (err) {
      setDrawerError(
        err instanceof Error ? err.message : "Failed to save prospect."
      );
    } finally {
      setDrawerSaving(false);
    }
  };

  const handleUpdateStage = async (leadId: number, status: string) => {
    try {
      const updated = await api.updateLead(leadId, { status });
      setLeads((prev) => prev.map((l) => (l.id === leadId ? updated : l)));
      notify(`${updated.company_name} moved to ${status}`);
    } catch (err) {
      notify(
        err instanceof Error ? err.message : "Failed to update pipeline stage"
      );
    }
  };

  const handleDeleteLead = async (lead: Lead) => {
    try {
      await api.deleteLead(lead.id);
      const remaining = leads.filter((l) => l.id !== lead.id);
      setLeads(remaining);
      setIntelligence((prev) => {
        const copy = { ...prev };
        delete copy[lead.id];
        return copy;
      });
      if (selectedLeadId === lead.id) {
        setSelectedLeadId(remaining[0]?.id ?? null);
        if (remaining.length === 0) setActiveView("dashboard");
      }
      notify(`Deleted ${lead.company_name}`);
    } catch (err) {
      setGlobalError(
        err instanceof Error
          ? `Could not delete ${lead.company_name}: ${err.message}`
          : `Could not delete ${lead.company_name}.`
      );
    }
  };

  const handleRunAnalysis = async (leadId: number) => {
    setAnalyzingLeadIds((prev) => ({ ...prev, [leadId]: true }));
    try {
      const analysis = await api.runAnalysis(leadId);
      setIntelligence((prev) => ({
        ...prev,
        [leadId]: {
          analysis,
          score: prev[leadId]?.score ?? null,
          emails: prev[leadId]?.emails ?? [],
          recommendation: prev[leadId]?.recommendation ?? null,
        },
      }));
      notify("Company intelligence brief generated");
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "AI analysis request failed";
      notify(msg);
      throw err;
    } finally {
      setAnalyzingLeadIds((prev) => {
        const copy = { ...prev };
        delete copy[leadId];
        return copy;
      });
    }
  };

  const handleSubmitScore = async (leadId: number, payload: ScoreRequest) => {
    const score = await api.predictScore(leadId, payload);
    setIntelligence((prev) => ({
      ...prev,
      [leadId]: {
        analysis: prev[leadId]?.analysis ?? null,
        score,
        emails: prev[leadId]?.emails ?? [],
        recommendation: prev[leadId]?.recommendation ?? null,
      },
    }));
    notify(
      `Saved score ${score.total_score}/100 · ML Prob ${score.conversation_probability ?? "N/A"}%`
    );
  };

  const handleGenerateEmail = async (
    leadId: number,
    payload: { tone: string; service_offered: string; additional_context?: string }
  ) => {
    const email = await api.generateEmail(leadId, payload);
    setIntelligence((prev) => ({
      ...prev,
      [leadId]: {
        analysis: prev[leadId]?.analysis ?? null,
        score: prev[leadId]?.score ?? null,
        emails: [email, ...(prev[leadId]?.emails ?? [])],
        recommendation: prev[leadId]?.recommendation ?? null,
      },
    }));
    notify("Outreach draft generated and saved");
  };

  const handleGenerateRecommendation = async (leadId: number) => {
    const rec = await api.generateRecommendation(leadId);
    setIntelligence((prev) => ({
      ...prev,
      [leadId]: {
        analysis: prev[leadId]?.analysis ?? null,
        score: prev[leadId]?.score ?? null,
        emails: prev[leadId]?.emails ?? [],
        recommendation: rec,
      },
    }));
    notify("Outreach strategy updated");
  };

  const handleQuickSaveEmail = async (leadId: number, email: string) => {
    try {
      const updated = await api.updateLead(leadId, { email });
      setLeads((prev) => prev.map((l) => (l.id === leadId ? updated : l)));
      notify(`Saved contact email for ${updated.company_name}`);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Invalid email address");
    }
  };

  const handleSeedSamples = async () => {
    setSeedingSamples(true);
    try {
      const existingNames = new Set(
        leads.map((l) => l.company_name.toLowerCase())
      );
      const toInsert = SAMPLE_PROSPECTS.filter(
        (s) => !existingNames.has(s.company_name.toLowerCase())
      );
      await Promise.all(toInsert.map((item) => api.createLead(item)));
      await refreshWorkspace();
      notify(`Added ${toInsert.length} sample B2B prospects`);
    } catch (err) {
      setGlobalError(
        err instanceof Error ? err.message : "Failed to seed sample accounts."
      );
    } finally {
      setSeedingSamples(false);
    }
  };

  const navigate = useCallback((view: WorkspaceView) => {
    setActiveView(view);
    setMobileRailOpen(false);
    window.location.hash = `#/${view}`;
  }, []);

  const openDirectory = useCallback(
    (opts?: { stage?: string; mode?: DirectoryDisplayMode }) => {
      setDirectoryStage(opts?.stage ?? "All");
      setDirectoryMode(opts?.mode ?? "board");
      navigate("directory");
    },
    [navigate]
  );

  const openPipelineLedger = useCallback(
    (opts?: {
      tab?: PipelineLedgerTab;
      stage?: string;
      openSaleForm?: boolean;
      prefillDescription?: string;
    }) => {
      void opts?.tab;
      void opts?.stage;
      setPipelineOpenSaleForm(Boolean(opts?.openSaleForm));
      setSalePrefillDescription(opts?.prefillDescription ?? "");
      navigate("pipeline");
    },
    [navigate]
  );

  const enterWorkspace = useCallback(
    (view: WorkspaceView = "dashboard", authenticatedUser?: AuthUser) => {
      if (authenticatedUser) {
        setCurrentUser(authenticatedUser);
      }
      setLoginDestination(null);
      setIsEntered(true);
      setActiveView(view);
      setMobileRailOpen(false);
      window.location.hash = `#/${view}`;
      window.scrollTo({ top: 0 });
    },
    []
  );

  const openLogin = useCallback((view: WorkspaceView = "dashboard") => {
    setLoginDestination(view);
    setIsEntered(false);
    setMobileRailOpen(false);
    window.scrollTo({ top: 0 });
  }, []);

  const requestWorkspace = useCallback(
    (view: WorkspaceView = "dashboard") => {
      if (currentUser) {
        enterWorkspace(view);
      } else {
        openLogin(view);
      }
    },
    [currentUser, enterWorkspace, openLogin]
  );

  const exitToLanding = useCallback(() => {
    setIsEntered(false);
    setLoginDestination(null);
    setMobileRailOpen(false);
    window.location.hash = "#/";
    window.scrollTo({ top: 0 });
  }, []);

  const handleSignOut = useCallback(async () => {
    await api.logout();
    setCurrentUser(null);
    setLeads([]);
    setIntelligence({});
    setSelectedLeadId(null);
    setIsEntered(false);
    setLoginDestination(null);
    setMobileRailOpen(false);
    window.location.hash = "#/";
    window.scrollTo({ top: 0 });
  }, []);

  useEffect(() => {
    if (isEntered) {
      const target = `#/${activeView}`;
      if (window.location.hash !== target) {
        window.location.hash = target;
      }
    }
  }, [isEntered, activeView]);

  useEffect(() => {
    const onHashChange = () => {
      const next = parseHashState();
      if (next.entered && currentUser) {
        setIsEntered(true);
        setLoginDestination(null);
        setActiveView(next.view);
      } else if (next.entered && !authChecking) {
        setIsEntered(false);
        setLoginDestination(next.view);
      }
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, [authChecking, currentUser]);

  if (authChecking) {
    return (
      <main
        style={{
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          backgroundColor: "var(--bg-canvas)",
          color: "var(--ink-secondary)",
          fontSize: "var(--text-sm)",
        }}
      >
        Verifying session...
      </main>
    );
  }

  if (loginDestination) {
    return (
      <LoginPage
        initialEmail={operatorEmail ?? ""}
        onBack={exitToLanding}
        onAuthenticated={(user) => enterWorkspace(loginDestination, user)}
      />
    );
  }

  if (!isEntered) {
    return (
      <LandingPage
        operatorEmail={operatorEmail}
        onEnterWorkspace={requestWorkspace}
        onOpenLogin={() => openLogin("dashboard")}
      />
    );
  }

  return (
    <div className={`app-shell ${sidebarCollapsed ? "is-rail-collapsed" : ""}`}>
      {mobileRailOpen && (
        <div
          className="rail-backdrop"
          onClick={() => setMobileRailOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Navigation Rail */}
      <aside
        className={`app-rail ${mobileRailOpen ? "is-open" : ""}`}
        aria-label="Primary workspace navigation"
      >
        <div style={{ display: "flex", flexDirection: "column", minHeight: 0 }}>
          <button
            type="button"
            className="rail-brand-btn"
            title="Return to SalesGenie AI entry page"
            onClick={exitToLanding}
          >
            <BrandEmblem
              size={30}
              variant={resolvedTheme === "dark" ? "cosmic" : "default"}
            />
            <div className="rail-brand-title">
              <span className="rail-brand-name">SalesGenie AI</span>
              <span className="rail-brand-sub">Lead Intelligence Suite</span>
            </div>
          </button>

          <nav className="rail-nav">
            <button
              type="button"
              className={`rail-nav-btn ${activeView === "dashboard" ? "is-active" : ""}`}
              aria-current={activeView === "dashboard" ? "page" : undefined}
              title="Dashboard"
              onClick={() => navigate("dashboard")}
            >
              <span className="rail-nav-btn-inner">
                <ForecastIcon size={17} className="rail-nav-icon" />
                <span>Dashboard</span>
              </span>
            </button>

            <button
              type="button"
              className={`rail-nav-btn ${activeView === "directory" ? "is-active" : ""}`}
              aria-current={activeView === "directory" ? "page" : undefined}
              title="Prospect Directory"
              onClick={() => openDirectory({ mode: "board", stage: "All" })}
            >
              <span className="rail-nav-btn-inner">
                <DirectoryIcon size={17} className="rail-nav-icon" />
                <span>Prospect Directory</span>
              </span>
              <span className="rail-count">{leads.length}</span>
            </button>

            <button
              type="button"
              className={`rail-nav-btn ${activeView === "pipeline" ? "is-active" : ""}`}
              aria-current={activeView === "pipeline" ? "page" : undefined}
              title="Revenue Ledger"
              onClick={() =>
                openPipelineLedger({
                  openSaleForm: false,
                  prefillDescription: "",
                })
              }
            >
              <span className="rail-nav-btn-inner">
                <FileTextIcon size={17} className="rail-nav-icon" />
                <span>Revenue Ledger</span>
              </span>
            </button>

            <button
              type="button"
              className={`rail-nav-btn ${activeView === "workbench" ? "is-active" : ""}`}
              aria-current={activeView === "workbench" ? "page" : undefined}
              title="Account Workbench"
              onClick={() => navigate("workbench")}
            >
              <span className="rail-nav-btn-inner">
                <WorkbenchIcon size={17} className="rail-nav-icon" />
                <span>Account Workbench</span>
              </span>
            </button>

            <button
              type="button"
              className={`rail-nav-btn ${activeView === "conversations" ? "is-active" : ""}`}
              aria-current={activeView === "conversations" ? "page" : undefined}
              title="Conversation Intelligence"
              onClick={() => navigate("conversations")}
            >
              <span className="rail-nav-btn-inner">
                <CloudIcon size={17} className="rail-nav-icon" />
                <span>Conversation Intelligence</span>
              </span>
            </button>

            <button
              type="button"
              className={`rail-nav-btn ${activeView === "crm" ? "is-active" : ""}`}
              aria-current={activeView === "crm" ? "page" : undefined}
              title="CRM Integration"
              onClick={() => navigate("crm")}
            >
              <span className="rail-nav-btn-inner">
                <DatabaseIcon size={17} className="rail-nav-icon" />
                <span>CRM Integration</span>
              </span>
            </button>
          </nav>

        </div>

        <div className="rail-footer">
          <div className="api-status-row rail-collapse-hide" title="FastAPI health endpoint status">
            <span
              style={{
                color:
                  apiStatus === "online"
                    ? "var(--signal-positive)"
                    : apiStatus === "degraded"
                      ? "var(--signal-caution)"
                      : "var(--ink-muted)",
              }}
            >
              {apiStatus === "online"
                ? "API connected"
                : apiStatus === "degraded"
                  ? "API unreachable"
                  : "Checking API..."}
            </span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ height: 22, padding: "0 6px" }}
              onClick={() => void refreshWorkspace()}
              aria-label="Refresh workspace data"
            >
              <RefreshIcon size={12} />
            </button>
          </div>

          <button
            type="button"
            className="btn btn-ghost btn-sm rail-collapse-hide"
            style={{ width: "100%", justifyContent: "space-between", padding: "0 8px" }}
            onClick={() => void handleSignOut()}
            title="Sign out"
            aria-label="Sign out"
          >
            <span className="rail-lead-name">
              {currentUser ? currentUser.name : "Sign out"}
            </span>
            <LogOutIcon size={13} />
          </button>

          <button
            type="button"
            className="rail-nav-btn"
            onClick={toggleSidebarCollapsed}
            aria-label={
              sidebarCollapsed
                ? "Expand navigation sidebar"
                : "Collapse navigation sidebar"
            }
            aria-expanded={!sidebarCollapsed}
            title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <span className="rail-nav-btn-inner">
              {sidebarCollapsed ? (
                <PanelLeftOpen
                  size={17}
                  className="rail-nav-icon"
                  aria-hidden="true"
                />
              ) : (
                <PanelLeftClose
                  size={17}
                  className="rail-nav-icon"
                  aria-hidden="true"
                />
              )}
              <span>
                {sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              </span>
            </span>
          </button>

          <ThemeToggle />
        </div>
      </aside>

      {/* Main Content Workspace */}
      <div className="app-main">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setMobileRailOpen(true)}
              aria-label="Open navigation menu"
            >
              <MenuIcon size={18} />
            </button>
            {activeView === "dashboard" ? (
              <span className="topbar-title">
                {VIEW_TITLES[activeView]}
              </span>
            ) : (
              <h1 className="topbar-title">
                {activeView === "workbench" && selectedLead
                  ? `${VIEW_TITLES[activeView]} — ${selectedLead.company_name}`
                  : VIEW_TITLES[activeView]}
              </h1>
            )}
          </div>

          <div className="topbar-actions">
            <div className="command-search-wrap">
              <SearchIcon size={15} className="command-search-icon" />
              <input
                ref={searchInputRef}
                type="search"
                className="command-search-input"
                placeholder="Jump to account..."
                aria-label="Jump to account"
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 160)}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && searchMatches[0]) {
                    openLeadInWorkbench(searchMatches[0].id);
                  }
                }}
              />
              <span className="command-kbd">/</span>

              {searchFocused && searchQuery.trim() && (
                <div className="search-dropdown" role="listbox">
                  {searchMatches.length === 0 ? (
                    <div style={{ padding: "10px 12px", fontSize: "var(--text-xs)", color: "var(--ink-muted)" }}>
                      No matching prospects
                    </div>
                  ) : (
                    searchMatches.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className="search-dropdown-item"
                        onMouseDown={() => openLeadInWorkbench(item.id)}
                      >
                        <span>
                          <strong style={{ display: "block" }}>
                            {item.company_name}
                          </strong>
                          <span style={{ fontSize: "var(--text-xs)", color: "var(--ink-muted)" }}>
                            {item.industry}
                          </span>
                        </span>
                        <span className={`stage-badge stage-${item.status.toLowerCase()}`}>
                          {item.status}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setEditingLead(null);
                setDrawerError(null);
                setDrawerOpen(true);
              }}
            >
              <PlusIcon size={15} />
              Add Prospect
            </button>
          </div>
        </header>

        <main className="page-content">
          {globalError && (
            <div className="alert-banner alert-error" role="alert">
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <AlertIcon size={16} />
                <span>{globalError}</span>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => void refreshWorkspace()}
              >
                Retry
              </button>
            </div>
          )}

          {activeView === "dashboard" && (
            <QueryErrorBoundary title="Dashboard">
              <DashboardView
                leads={leads}
                intelligence={intelligence}
                loading={loading}
                seedingSamples={seedingSamples}
                analyzingLeadIds={analyzingLeadIds}
                onOpenLead={(id) => openLeadInWorkbench(id)}
                onUpdateStage={handleUpdateStage}
                onRunQuickAnalysis={handleRunAnalysis}
                onOpenCreateDrawer={() => {
                  setEditingLead(null);
                  setDrawerError(null);
                  setDrawerOpen(true);
                }}
                onSeedSamples={handleSeedSamples}
                onOpenDirectory={openDirectory}
                onOpenPipelineLedger={openPipelineLedger}
                onNotify={notify}
              />
            </QueryErrorBoundary>
          )}

          {activeView === "pipeline" && (
            <QueryErrorBoundary title="Revenue Ledger">
              <PipelineLedgerView
                initialShowSaleForm={pipelineOpenSaleForm}
                prefillDescription={salePrefillDescription}
                onNotify={notify}
              />
            </QueryErrorBoundary>
          )}

          {activeView === "directory" && (
            <DirectoryView
              leads={leads}
              intelligence={intelligence}
              analyzingLeadIds={analyzingLeadIds}
              initialStageFilter={directoryStage}
              initialDisplayMode={directoryMode}
              onOpenLead={(id) => openLeadInWorkbench(id)}
              onEditLead={(lead) => {
                setEditingLead(lead);
                setDrawerError(null);
                setDrawerOpen(true);
              }}
              onDeleteLead={handleDeleteLead}
              onUpdateStage={handleUpdateStage}
              onRunQuickAnalysis={handleRunAnalysis}
              onLogClosedSale={(lead) =>
                openPipelineLedger({
                  openSaleForm: true,
                  prefillDescription: `${lead.company_name} — ${lead.industry} closed deal`,
                })
              }
              onOpenCreateDrawer={() => {
                setEditingLead(null);
                setDrawerError(null);
                setDrawerOpen(true);
              }}
            />
          )}

          {activeView === "workbench" && (
            <WorkbenchView
              lead={selectedLead}
              leads={leads}
              intel={selectedLead ? intelligence[selectedLead.id] : undefined}
              activeTab={workbenchTab}
              onChangeTab={setWorkbenchTab}
              onSelectLead={(id) => setSelectedLeadId(id)}
              onUpdateStage={handleUpdateStage}
              onEditLead={(lead) => {
                setEditingLead(lead);
                setDrawerError(null);
                setDrawerOpen(true);
              }}
              onDeleteLead={handleDeleteLead}
              onRunAnalysis={handleRunAnalysis}
              onSubmitScore={handleSubmitScore}
              onGenerateEmail={handleGenerateEmail}
              onGenerateRecommendation={handleGenerateRecommendation}
              onQuickSaveEmail={handleQuickSaveEmail}
              onNotify={notify}
            />
          )}

          {activeView === "conversations" && (
            <ConversationUpload
              leads={leads}
              onNotify={notify}
            />
          )}

          {activeView === "crm" && (
            <CRMIntegration
              leads={leads}
              onSyncComplete={refreshWorkspace}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      {/* Prospect Add / Edit Slide-Over Drawer */}
      <LeadFormDrawer
        open={drawerOpen}
        editingLead={editingLead}
        saving={drawerSaving}
        error={drawerError}
        onClose={() => {
          setDrawerOpen(false);
          setEditingLead(null);
        }}
        onSubmit={handleSaveLeadForm}
      />

      {/* Floating Right-Side Lottie Launcher & Curved AI Analyst Sidebar */}
      <FloatingAnalystLauncher
        open={analystOpen}
        activeLeadName={
          activeView === "workbench" && selectedLead
            ? selectedLead.company_name
            : null
        }
        onToggle={() => setAnalystOpen(true)}
      />

      <AnalystSidebar
        open={analystOpen}
        leads={leads}
        selectedLead={selectedLead}
        onClose={() => setAnalystOpen(false)}
        onOpenLead={(leadId, tab) => openLeadInWorkbench(leadId, tab)}
        onNotify={notify}
      />

      {/* Live Toast Feedback */}
      {toasts.length > 0 && (
        <div
          className={`toast-stack ${!analystOpen ? "has-analyst-launcher" : ""}`}
          role="status"
          aria-live="polite"
        >
          {toasts.map((toast) => (
            <div key={toast.id} className="toast-item">
              {toast.text}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
