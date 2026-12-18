import { useEffect, useState, type FormEvent } from "react";
import { Divider } from "@astryxdesign/core/Divider";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { ArrowRight, Menu, X } from "lucide-react";
import type { WorkspaceView } from "../types/sales";
import { BrandEmblem } from "./Icons";
import { ThemeToggle } from "./ThemeToggle";
import { ForecastSpecimenCard } from "./landing/ForecastSpecimenCard";
import { ScoringCalibrationSection } from "./landing/ScoringCalibrationSection";
import { WorkspacePreviewSection } from "./landing/WorkspacePreviewSection";
import { ARCHITECTURE_SPECS, WORKFLOW_STAGES } from "./landing/landingData";

interface LandingPageProps {
  apiStatus: "checking" | "online" | "degraded";
  leadCount: number;
  scoredCount: number;
  analyzedCount: number;
  operatorEmail: string | null;
  onEnterWorkspace: (view?: WorkspaceView, operatorEmail?: string | null) => void;
  onOpenLogin: () => void;
}

const API_STATUS_COPY: Record<LandingPageProps["apiStatus"], string> = {
  online: "API online",
  checking: "Checking API",
  degraded: "Preview mode",
};

const NAV_LINKS: Array<{ id: string; label: string }> = [
  { id: "scoring", label: "Scoring" },
  { id: "workflow", label: "Workflow" },
  { id: "workspace", label: "Workspace" },
  { id: "architecture", label: "Architecture" },
];

export function LandingPage({
  apiStatus,
  leadCount,
  scoredCount,
  analyzedCount,
  operatorEmail,
  onEnterWorkspace,
  onOpenLogin,
}: LandingPageProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [workEmail, setWorkEmail] = useState(operatorEmail ?? "");
  const [emailError, setEmailError] = useState<string | null>(null);

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, []);

  const scrollToSection = (sectionId: string) => {
    setMenuOpen(false);
    document.getElementById(sectionId)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  const handleHeroSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = workEmail.trim();
    if (!trimmed) {
      if (operatorEmail) {
        onEnterWorkspace("dashboard");
      } else {
        onOpenLogin();
      }
      return;
    }
    if (!trimmed.includes("@") || !trimmed.includes(".")) {
      setEmailError("Enter a valid work email address, or leave blank to open sign-in.");
      return;
    }
    setEmailError(null);
    onEnterWorkspace("dashboard", trimmed);
  };

  const statusMeta =
    leadCount > 0
      ? `${API_STATUS_COPY[apiStatus]} · ${leadCount} accounts · ${scoredCount} scored · ${analyzedCount} briefed`
      : `${API_STATUS_COPY[apiStatus]} · Sample dataset ready`;

  return (
    <div className="salesgenie-landing">
      <header className="landing-masthead">
        <div className="landing-container landing-masthead-inner">
          <button
            type="button"
            className="landing-brand"
            onClick={() => scrollToSection("home")}
            aria-label="SalesGenie AI home"
          >
            <BrandEmblem size={30} />
            <span className="landing-brand-name">SalesGenie AI</span>
          </button>

          <nav className="landing-nav-links" aria-label="Primary navigation">
            {NAV_LINKS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="landing-nav-actions">
            <ThemeToggle compact />
            <button
              type="button"
              className="landing-login-link"
              onClick={onOpenLogin}
            >
              {operatorEmail ? operatorEmail : "Sign in"}
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() =>
                operatorEmail ? onEnterWorkspace("dashboard") : onOpenLogin()
              }
            >
              Open workspace
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          </div>

          <HStack gap={2} vAlign="center" className="landing-mobile-controls">
            <ThemeToggle compact />
            <button
              type="button"
              className="landing-menu-btn"
              aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </HStack>
        </div>

        {menuOpen && (
          <nav className="landing-mobile-menu" aria-label="Mobile navigation">
            {NAV_LINKS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
              >
                {item.label}
              </button>
            ))}
            <Divider variant="subtle" />
            <button type="button" onClick={onOpenLogin}>
              {operatorEmail ? `Signed in as ${operatorEmail}` : "Sign in"}
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() =>
                operatorEmail ? onEnterWorkspace("dashboard") : onOpenLogin()
              }
            >
              Open workspace
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          </nav>
        )}
      </header>

      <main>
        <section id="home" className="landing-hero" aria-labelledby="landing-hero-title">
          <div className="landing-container landing-hero-grid">
            <VStack gap={4} className="landing-hero-copy">
              <div className="landing-status-line" role="status" aria-live="polite">
                <i className={`landing-status-dot is-${apiStatus}`} aria-hidden="true" />
                <span className="mono tabular">{statusMeta}</span>
              </div>

              <Heading level={1} id="landing-hero-title" className="landing-hero-title">
                Call the quarter from closed revenue, not pipeline guesswork
              </Heading>

              <Text as="p" color="secondary" className="landing-hero-sub">
                SalesGenie AI pairs Linear Regression revenue modelling with
                5-factor RandomForest conversion scoring, company intelligence
                briefs, call transcription, and HubSpot sync.
              </Text>

              <form
                className="landing-email-launcher"
                onSubmit={handleHeroSubmit}
                noValidate
              >
                <input
                  type="email"
                  className="landing-email-input"
                  aria-label="Work email to launch workspace"
                  placeholder="name@company.com"
                  value={workEmail}
                  onChange={(event) => {
                    setWorkEmail(event.target.value);
                    if (emailError) setEmailError(null);
                  }}
                />
                <button type="submit" className="btn btn-primary landing-hero-submit">
                  {operatorEmail ? "Continue to workspace" : "Enter workspace"}
                  <ArrowRight size={15} aria-hidden="true" />
                </button>
              </form>

              {emailError ? (
                <p className="landing-email-error" role="alert">
                  {emailError}
                </p>
              ) : (
                <HStack gap={3} vAlign="center" wrap="wrap" className="landing-hero-links">
                  <button
                    type="button"
                    className="landing-text-action"
                    onClick={() => scrollToSection("scoring")}
                  >
                    Try the 5-factor scorer
                  </button>
                  <span aria-hidden="true" className="landing-sep">·</span>
                  <button
                    type="button"
                    className="landing-text-action"
                    onClick={() => scrollToSection("workspace")}
                  >
                    Inspect workspace views
                  </button>
                </HStack>
              )}
            </VStack>

            <ForecastSpecimenCard />
          </div>
        </section>

        <ScoringCalibrationSection onOpenWorkbench={() => onEnterWorkspace("workbench")} />

        <section
          id="workflow"
          className="landing-band"
          aria-labelledby="workflow-heading"
        >
          <div className="landing-container">
            <VStack gap={2} className="landing-band-intro">
              <Heading level={2} id="workflow-heading" className="landing-section-title">
                From prospect record to defended revenue call
              </Heading>
              <Text as="p" color="secondary" className="landing-section-lead">
                Four connected modules share one PostgreSQL database and FastAPI
                service layer—without spreadsheet exports between stages.
              </Text>
            </VStack>

            <div className="landing-ledger-list">
              {WORKFLOW_STAGES.map((item) => (
                <article key={item.step} className="landing-ledger-row">
                  <span className="landing-ledger-num mono tabular">
                    0{item.step}
                  </span>
                  <div className="landing-ledger-main">
                    <h3>{item.title}</h3>
                    <p>{item.summary}</p>
                  </div>
                  <div className="landing-ledger-meta">
                    <span className="landing-ledger-endpoint mono">
                      {item.endpoint}
                    </span>
                    <span className="landing-ledger-outcome">{item.outcome}</span>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <WorkspacePreviewSection onOpenView={(view) => onEnterWorkspace(view)} />

        <section
          id="architecture"
          className="landing-band landing-band-alt"
          aria-labelledby="architecture-heading"
        >
          <div className="landing-container landing-arch-grid">
            <VStack gap={3} className="landing-copy-col">
              <Heading level={2} id="architecture-heading" className="landing-section-title">
                Inspectable models, typed contracts, and local control
              </Heading>
              <Text as="p" color="secondary" className="landing-section-lead">
                Every score, transcript summary, and monthly forecast runs on
                documented Python and TypeScript modules you can verify in tests
                and inspect through OpenAPI at /docs.
              </Text>
              <div>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => onEnterWorkspace("crm")}
                >
                  Inspect CRM integration
                  <ArrowRight size={14} aria-hidden="true" />
                </button>
              </div>
            </VStack>

            <dl className="landing-spec-ledger">
              {ARCHITECTURE_SPECS.map((spec) => (
                <div key={spec.layer} className="landing-spec-row">
                  <dt>{spec.layer}</dt>
                  <dd>{spec.detail}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="landing-band" aria-labelledby="closing-heading">
          <div className="landing-container">
            <div className="landing-closing-desk">
              <VStack gap={2}>
                <Heading level={2} id="closing-heading" className="landing-closing-title">
                  Open the forecast desk
                </Heading>
                <Text as="p" color="secondary" className="landing-section-lead">
                  Sign in with a work email to inspect sample accounts, log
                  closed deals, or query the AI Sales Analyst.
                </Text>
              </VStack>
              <HStack gap={2} wrap="wrap">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() =>
                    operatorEmail ? onEnterWorkspace("dashboard") : onOpenLogin()
                  }
                >
                  Open workspace
                  <ArrowRight size={14} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => onEnterWorkspace("directory")}
                >
                  Browse prospects
                </button>
              </HStack>
            </div>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-container landing-footer-grid">
          <div className="landing-footer-brand">
            <div className="landing-brand">
              <BrandEmblem size={28} />
              <span className="landing-brand-name">SalesGenie AI</span>
            </div>
            <p>
              Lead intelligence, ML conversion scoring, and revenue forecasting
              built on FastAPI, scikit-learn, and LangGraph.
            </p>
          </div>

          <div className="landing-footer-col">
            <strong>Workspace</strong>
            <button type="button" onClick={() => onEnterWorkspace("dashboard")}>
              Revenue forecast
            </button>
            <button type="button" onClick={() => onEnterWorkspace("directory")}>
              Prospect directory
            </button>
            <button type="button" onClick={() => onEnterWorkspace("pipeline")}>
              Revenue ledger
            </button>
            <button type="button" onClick={() => onEnterWorkspace("crm")}>
              CRM integration
            </button>
          </div>

          <div className="landing-footer-col">
            <strong>Overview</strong>
            {NAV_LINKS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="landing-container landing-footer-bottom">
          <span>© {new Date().getFullYear()} SalesGenie AI</span>
          <span className="landing-status-line mono">
            <i className={`landing-status-dot is-${apiStatus}`} aria-hidden="true" />
            {API_STATUS_COPY[apiStatus]}
          </span>
        </div>
      </footer>
    </div>
  );
}
