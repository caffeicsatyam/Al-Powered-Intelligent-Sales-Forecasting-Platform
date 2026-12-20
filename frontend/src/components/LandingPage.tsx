import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Divider } from "@astryxdesign/core/Divider";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import {
  ArrowRight,
  Home,
  Layers,
  LayoutGrid,
  Menu,
  Moon,
  SlidersHorizontal,
  Sun,
  TrendingUp,
  User,
  X,
} from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import type { WorkspaceView } from "../types/sales";
import { BrandEmblem } from "./Icons";
import { ForecastSpecimenCard } from "./landing/ForecastSpecimenCard";
import { HeroSection } from "./landing/HeroSection";
import { ScoringCalibrationSection } from "./landing/ScoringCalibrationSection";
import { WorkspacePreviewSection } from "./landing/WorkspacePreviewSection";
import {
  PLATFORM_CAPABILITIES,
  WORKFLOW_STAGES,
  computeSampleForecast,
} from "./landing/landingData";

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
  online: "Workspace ready",
  checking: "Preparing workspace",
  degraded: "Interactive preview",
};

const NAV_LINKS: Array<{
  id: string;
  label: string;
  Icon: typeof Home;
}> = [
  { id: "home", label: "Overview", Icon: Home },
  { id: "forecast", label: "Forecast", Icon: TrendingUp },
  { id: "scoring", label: "Scoring", Icon: SlidersHorizontal },
  { id: "workflow", label: "Workflow", Icon: Layers },
  { id: "workspace", label: "Workspace", Icon: LayoutGrid },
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
  const { setThemeMode } = useTheme();
  const [landingTone, setLandingTone] = useState<"dark" | "light">("dark");
  const [activeNavId, setActiveNavId] = useState<string>("home");
  const [menuOpen, setMenuOpen] = useState(false);
  const [workEmail, setWorkEmail] = useState(operatorEmail ?? "");
  const [emailError, setEmailError] = useState<string | null>(null);

  const sampleForecast = useMemo(() => computeSampleForecast(3), []);

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, []);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const sectionIds = NAV_LINKS.map((item) => item.id);
    const elements = sectionIds
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target.id) {
          setActiveNavId(visible[0].target.id);
        }
      },
      { rootMargin: "-20% 0px -55% 0px", threshold: [0.15, 0.4] }
    );
    for (const el of elements) observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const scrollToSection = (sectionId: string) => {
    setMenuOpen(false);
    setActiveNavId(sectionId);
    document.getElementById(sectionId)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  const toggleLandingTheme = () => {
    const nextTone = landingTone === "dark" ? "light" : "dark";
    setLandingTone(nextTone);
    setThemeMode(nextTone);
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
      setEmailError(
        "Enter a valid work email address, or leave blank to open sign-in."
      );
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
    <div
      className={`salesgenie-landing ${
        landingTone === "light" ? "is-daylight" : "is-cosmic-dark"
      }`}
    >
      <header className="landing-masthead">
        <div className="landing-container landing-masthead-inner">
          <button
            type="button"
            className="landing-brand"
            onClick={() => scrollToSection("home")}
            aria-label="SalesGenie AI home"
          >
            <BrandEmblem size={30} variant="cosmic" />
            <span className="landing-brand-name">SalesGenie AI</span>
          </button>

          <nav className="landing-nav-links" aria-label="Primary navigation">
            {NAV_LINKS.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                className={activeNavId === id ? "is-active" : ""}
                onClick={() => scrollToSection(id)}
              >
                <Icon size={14} aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </nav>

          <div className="landing-nav-actions">
            <button
              type="button"
              className="landing-login-link"
              onClick={() =>
                operatorEmail ? onEnterWorkspace("dashboard") : onOpenLogin()
              }
            >
              Open dashboard
            </button>

            <button
              type="button"
              className="landing-theme-circle"
              onClick={toggleLandingTheme}
              aria-label={
                landingTone === "dark"
                  ? "Switch to light surface"
                  : "Switch to dark cosmic surface"
              }
              title={
                landingTone === "dark"
                  ? "Switch to light surface"
                  : "Switch to dark cosmic surface"
              }
            >
              {landingTone === "dark" ? (
                <Sun size={15} aria-hidden="true" />
              ) : (
                <Moon size={15} aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              className="landing-signin-pill"
              onClick={onOpenLogin}
            >
              <User size={14} aria-hidden="true" />
              <span>{operatorEmail ? operatorEmail : "Sign in"}</span>
            </button>
          </div>

          <HStack gap={2} vAlign="center" className="landing-mobile-controls">
            <button
              type="button"
              className="landing-theme-circle"
              onClick={toggleLandingTheme}
              aria-label={
                landingTone === "dark"
                  ? "Switch to light surface"
                  : "Switch to dark cosmic surface"
              }
            >
              {landingTone === "dark" ? (
                <Sun size={15} aria-hidden="true" />
              ) : (
                <Moon size={15} aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              className="landing-menu-btn"
              aria-label={
                menuOpen ? "Close navigation menu" : "Open navigation menu"
              }
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </HStack>
        </div>

        {menuOpen && (
          <nav className="landing-mobile-menu" aria-label="Mobile navigation">
            {NAV_LINKS.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                onClick={() => scrollToSection(id)}
              >
                {label}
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
        <HeroSection
          apiStatus={apiStatus}
          leadCount={leadCount}
          scoredCount={scoredCount}
          totalClosedSample={sampleForecast.totalClosed}
          operatorEmail={operatorEmail}
          workEmail={workEmail}
          emailError={emailError}
          onWorkEmailChange={setWorkEmail}
          onClearEmailError={() => setEmailError(null)}
          onSubmitEmail={handleHeroSubmit}
          onEnterWorkspace={onEnterWorkspace}
          onOpenLogin={onOpenLogin}
          onScrollToSection={scrollToSection}
        />

        <section
          id="forecast"
          className="landing-band"
          aria-labelledby="forecast-heading"
        >
          <div className="landing-container landing-forecast-grid">
            <VStack gap={4} className="landing-hero-copy">
              <div className="landing-status-line" role="status" aria-live="polite">
                <i className={`landing-status-dot is-${apiStatus}`} aria-hidden="true" />
                <span className="mono tabular">{statusMeta}</span>
              </div>

              <Heading level={2} id="forecast-heading" className="landing-section-title">
                Call the quarter from closed revenue, not pipeline guesswork
              </Heading>

              <Text as="p" color="secondary" className="landing-section-lead">
                SalesGenie AI pairs closed-deal revenue forecasting with
                5-factor conversion scoring, company intelligence briefs, call
                transcription, and HubSpot sync.
              </Text>

              <HStack gap={3} vAlign="center" wrap="wrap">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() =>
                    operatorEmail ? onEnterWorkspace("dashboard") : onOpenLogin()
                  }
                >
                  Open revenue forecast
                  <ArrowRight size={14} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="landing-text-action"
                  onClick={() => scrollToSection("scoring")}
                >
                  Try the 5-factor scorer
                </button>
              </HStack>
            </VStack>

            <ForecastSpecimenCard />
          </div>
        </section>

        <ScoringCalibrationSection
          onOpenWorkbench={() => onEnterWorkspace("workbench")}
        />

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
                Four connected modules keep every prospect record, call note,
                and forecast aligned—without spreadsheet exports between stages.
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
                    <span className="landing-ledger-endpoint">
                      {item.moduleTag}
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
          id="capabilities"
          className="landing-band landing-band-alt"
          aria-labelledby="capabilities-heading"
        >
          <div className="landing-container landing-arch-grid">
            <VStack gap={3} className="landing-copy-col">
              <Heading
                level={2}
                id="capabilities-heading"
                className="landing-section-title"
              >
                Built for transparent scoring, CRM alignment, and team control
              </Heading>
              <Text as="p" color="secondary" className="landing-section-lead">
                Every deal score, call summary, and monthly revenue projection
                stays inspectable inside one unified workspace for sales reps and
                revenue leaders.
              </Text>
              <div>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => onEnterWorkspace("crm")}
                >
                  Explore CRM integration
                  <ArrowRight size={14} aria-hidden="true" />
                </button>
              </div>
            </VStack>

            <dl className="landing-spec-ledger">
              {PLATFORM_CAPABILITIES.map((item) => (
                <div key={item.pillar} className="landing-spec-row">
                  <dt>{item.pillar}</dt>
                  <dd>{item.detail}</dd>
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
              <BrandEmblem
                size={28}
                variant={landingTone === "light" ? "default" : "cosmic"}
              />
              <span className="landing-brand-name">SalesGenie AI</span>
            </div>
            <p>
              AI lead intelligence, deal conversion scoring, and revenue
              forecasting for modern B2B sales teams.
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
