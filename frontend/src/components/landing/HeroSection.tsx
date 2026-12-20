import { useEffect, useState, type FormEvent } from "react";
import {
  ArrowRight,
  Award,
  Bot,
  Building2,
  Mail,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import type { WorkspaceView } from "../../types/sales";
import heroHorizonEarth from "../../assets/hero-horizon-earth.jpg";
import { formatCompactUsd } from "./landingData";

interface HeroSectionProps {
  apiStatus: "checking" | "online" | "degraded";
  leadCount: number;
  scoredCount: number;
  totalClosedSample: number;
  operatorEmail: string | null;
  workEmail: string;
  emailError: string | null;
  onWorkEmailChange: (value: string) => void;
  onClearEmailError: () => void;
  onSubmitEmail: (event: FormEvent<HTMLFormElement>) => void;
  onEnterWorkspace: (view?: WorkspaceView, email?: string | null) => void;
  onOpenLogin: () => void;
  onScrollToSection: (sectionId: string) => void;
}

const ROTATING_TERMS = [
  "enterprise",
  "qualified",
  "quarterly",
  "inbound",
] as const;

const API_BADGE_COPY: Record<HeroSectionProps["apiStatus"], string> = {
  online: "Live workspace ready",
  checking: "Workspace warming up",
  degraded: "Interactive preview",
};

export function HeroSection({
  apiStatus,
  leadCount,
  scoredCount,
  totalClosedSample,
  operatorEmail,
  workEmail,
  emailError,
  onWorkEmailChange,
  onClearEmailError,
  onSubmitEmail,
  onEnterWorkspace,
  onOpenLogin,
  onScrollToSection,
}: HeroSectionProps) {
  const [termIndex, setTermIndex] = useState(0);
  const [emailLauncherOpen, setEmailLauncherOpen] = useState(false);

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    const timer = window.setInterval(() => {
      setTermIndex((prev) => (prev + 1) % ROTATING_TERMS.length);
    }, 2800);
    return () => window.clearInterval(timer);
  }, []);

  const primaryHeadlineStat =
    leadCount > 0 ? `${leadCount}+` : formatCompactUsd(totalClosedSample);
  const primaryHeadlineCaption =
    leadCount > 0
      ? `${scoredCount} AI-scored accounts`
      : "closed deal baseline";

  return (
    <section
      id="home"
      className="landing-hero-cosmic"
      aria-labelledby="landing-hero-title"
    >
      <div className="landing-cosmic-glows" aria-hidden="true" />

      <div className="landing-horizon-backdrop" aria-hidden="true">
        <img
          src={heroHorizonEarth}
          alt=""
          className="landing-horizon-img"
          loading="eager"
          decoding="async"
        />
        <div className="landing-horizon-vignette" />
      </div>

      <div className="landing-container landing-hero-stage">
        <div className="landing-hero-center">
          <h1 id="landing-hero-title" className="landing-cosmic-title">
            <span>Smartest platform to score</span>
            <span>and forecast your</span>
            <span className="landing-title-rotator-line">
              <span className="landing-rotator-slot" aria-live="off">
                {ROTATING_TERMS.map((term, idx) => {
                  const prevIdx =
                    (termIndex - 1 + ROTATING_TERMS.length) %
                    ROTATING_TERMS.length;
                  const stateClass =
                    idx === termIndex
                      ? "is-current"
                      : idx === prevIdx
                        ? "is-previous"
                        : "is-idle";
                  return (
                    <span
                      key={term}
                      className={`landing-rotator-word ${stateClass}`}
                      aria-hidden={idx !== termIndex}
                    >
                      {term}
                    </span>
                  );
                })}
              </span>{" "}
              <span>pipeline</span>
            </span>
          </h1>

          <div className="landing-hero-cta-row">
            <button
              type="button"
              className="landing-pill-cta"
              onClick={() =>
                operatorEmail ? onEnterWorkspace("dashboard") : onOpenLogin()
              }
            >
              <span className="landing-pill-cta-icon">
                <TrendingUp size={18} aria-hidden="true" />
              </span>
              <span className="landing-pill-cta-text">
                <small>
                  {operatorEmail ? "Continue session" : "Live AI Workspace"}
                </small>
                <strong>
                  {operatorEmail ? "Open Dashboard" : "Enter Workspace"}
                </strong>
              </span>
            </button>

            <button
              type="button"
              className="landing-pill-cta"
              onClick={() => onScrollToSection("scoring")}
            >
              <span className="landing-pill-cta-icon">
                <SlidersHorizontal size={18} aria-hidden="true" />
              </span>
              <span className="landing-pill-cta-text">
                <small>5-Factor Deal Scorer</small>
                <strong>Calibrate Leads</strong>
              </span>
            </button>

            <button
              type="button"
              className={`landing-icon-cta ${emailLauncherOpen ? "is-open" : ""}`}
              aria-label="Quick launch workspace with work email"
              aria-expanded={emailLauncherOpen}
              title="Quick launch with work email"
              onClick={() => setEmailLauncherOpen((open) => !open)}
            >
              <Mail size={18} aria-hidden="true" />
            </button>
          </div>

          {emailLauncherOpen && (
            <div className="landing-quick-email-wrap">
              <form
                className="landing-cosmic-email-form"
                onSubmit={onSubmitEmail}
                noValidate
              >
                <input
                  type="email"
                  className="landing-cosmic-email-input"
                  aria-label="Work email to launch workspace"
                  placeholder="name@company.com"
                  value={workEmail}
                  onChange={(event) => {
                    onWorkEmailChange(event.target.value);
                    if (emailError) onClearEmailError();
                  }}
                />
                <button type="submit" className="landing-cosmic-email-submit">
                  Launch
                  <ArrowRight size={14} aria-hidden="true" />
                </button>
              </form>
              {emailError && (
                <p className="landing-cosmic-email-error" role="alert">
                  {emailError}
                </p>
              )}
            </div>
          )}

          <button
            type="button"
            className="landing-analyst-inline"
            onClick={() =>
              operatorEmail ? onEnterWorkspace("dashboard") : onOpenLogin()
            }
          >
            <span className="landing-analyst-badge" aria-hidden="true">
              <Bot size={13} />
            </span>
            <span>Ask SalesGenie AI Analyst · {API_BADGE_COPY[apiStatus]}</span>
          </button>

          <div className="landing-proof-strip">
            <div className="landing-proof-stat">
              <strong className="tabular">{primaryHeadlineStat}</strong>
              <span>{primaryHeadlineCaption}</span>
            </div>

            <button
              type="button"
              className="landing-credential-badge"
              onClick={() => onScrollToSection("forecast")}
            >
              <span className="landing-credential-medal" aria-hidden="true">
                <Award size={18} />
              </span>
              <span className="landing-credential-copy">
                <small>REVENUE INTELLIGENCE</small>
                <strong>AI Forecast &amp; Deal Scoring</strong>
              </span>
            </button>

            <div className="landing-proof-stat">
              <strong className="tabular">5 Factors</strong>
              <span
                className="landing-signal-dots"
                role="img"
                aria-label="5 buyer qualification dimensions"
              >
                <Sparkles size={12} aria-hidden="true" />
                <Sparkles size={12} aria-hidden="true" />
                <Sparkles size={12} aria-hidden="true" />
                <Sparkles size={12} aria-hidden="true" />
                <Sparkles size={12} aria-hidden="true" />
              </span>
            </div>
          </div>
        </div>

        <div className="landing-horizon-cards">
          <button
            type="button"
            className="landing-deal-float is-left"
            onClick={() => onScrollToSection("scoring")}
          >
            <div className="landing-deal-float-top">
              <span className="landing-deal-chip">
                <Building2 size={12} aria-hidden="true" />
                SF · Enterprise
              </span>
              <ArrowRight size={12} aria-hidden="true" />
              <span className="landing-deal-score tabular">86/100</span>
            </div>
            <strong>NovaTech Solutions</strong>
            <span>Qualified · 81% conversion band</span>
          </button>

          <button
            type="button"
            className="landing-deal-float is-right"
            onClick={() => onScrollToSection("workspace")}
          >
            <div className="landing-deal-float-top">
              <span className="landing-deal-chip">
                <Building2 size={12} aria-hidden="true" />
                NY · Healthcare
              </span>
              <ArrowRight size={12} aria-hidden="true" />
              <span className="landing-deal-score tabular">84/100</span>
            </div>
            <strong>Meridian Health Group</strong>
            <span>Proposal · HIPAA &amp; HL7 FHIR</span>
          </button>
        </div>
      </div>
    </section>
  );
}
