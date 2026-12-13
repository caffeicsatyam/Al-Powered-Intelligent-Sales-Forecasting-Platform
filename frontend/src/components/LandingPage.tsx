import { memo, useCallback, useRef, useState } from "react";
import { ArrowRight, Play } from "lucide-react";
import {
  BarChart3,
  Briefcase,
  Layers,
  Mail,
  Mic,
  ShieldCheck,
  TrendingUp,
  User,
  Zap,
} from "lucide-react";
import { BrandEmblem } from "./Icons";
import { ThemeToggle } from "./ThemeToggle";
import type { WorkspaceView } from "../types/sales";

interface LandingPageProps {
  apiStatus: "checking" | "online" | "degraded";
  operatorEmail: string | null;
  onEnterWorkspace: (view?: WorkspaceView, operatorEmail?: string | null) => void;
  onOpenLogin: () => void;
}

const API_STATUS_COPY: Record<LandingPageProps["apiStatus"], string> = {
  online: "API online",
  checking: "Checking API",
  degraded: "Preview mode",
};

const FEATURES = [
  {
    icon: Zap,
    title: "AI Company Analysis",
    desc: "Instant fit summaries, business-need signals, and recommended next moves for every prospect.",
  },
  {
    icon: BarChart3,
    title: "Lead Scoring",
    desc: "Five-factor conversion probabilities that surface the accounts most likely to close.",
  },
  {
    icon: Mail,
    title: "Personalized Outreach",
    desc: "AI-generated cold emails and follow-ups tuned to each account's profile and industry.",
  },
  {
    icon: Mic,
    title: "Conversation Intelligence",
    desc: "Call and meeting summarization that extracts discussion points and action items automatically.",
  },
  {
    icon: ShieldCheck,
    title: "CRM Integration",
    desc: "Seamless two-way sync with your sales stack so the pipeline stays current everywhere.",
  },
  {
    icon: TrendingUp,
    title: "Revenue Forecasting",
    desc: "Project closed revenue from live pipeline signals in one focused operator workspace.",
  },
];

const STEPS = [
  {
    number: "01",
    title: "Add your accounts",
    desc: "Import or create B2B prospects and track them across every sales stage.",
  },
  {
    number: "02",
    title: "Let AI go to work",
    desc: "Run analysis, score conversion likelihood, and generate outreach in seconds.",
  },
  {
    number: "03",
    title: "Close with confidence",
    desc: "Follow AI-recommended next moves and log wins straight to your revenue ledger.",
  },
];

export const LandingPage = memo(function LandingPage({
  apiStatus,
  operatorEmail,
  onEnterWorkspace,
  onOpenLogin,
}: LandingPageProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [videoReady, setVideoReady] = useState(false);
  const [videoError, setVideoError] = useState(false);

  const handleEnter = useCallback(() => onEnterWorkspace("dashboard"), [
    onEnterWorkspace,
  ]);

  return (
    <div className="landing-page">
      <header className="landing-header">
        <div className="landing-container landing-header-inner">
          <button
            type="button"
            className="landing-brand"
            aria-label="SalesGenie AI home"
            onClick={handleEnter}
          >
            <BrandEmblem size={24} />
            <span className="landing-brand-name">SalesGenie AI</span>
          </button>

          <div className="landing-nav-actions">
            <ThemeToggle />
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={onOpenLogin}
            >
              {operatorEmail ? operatorEmail : "Sign In"}
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={handleEnter}
            >
              Open Workspace
            </button>
          </div>
        </div>
      </header>

      <main className="landing-main">
        <div className="landing-container">
          <section className="landing-hero" aria-labelledby="landing-hero-title">
            <div className="landing-hero-grid">
              <div className="landing-hero-content">
                <div className="landing-eyebrow">AI-Powered Sales Intelligence</div>

                <div className="landing-status">
                  <span
                    className={`landing-status-dot is-${apiStatus}`}
                    aria-hidden="true"
                  />
                  <span>{API_STATUS_COPY[apiStatus]}</span>
                  {operatorEmail && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{operatorEmail}</span>
                    </>
                  )}
                </div>

                <h1 id="landing-hero-title" className="landing-title">
                  Forecast revenue with AI-verified pipeline signals.
                </h1>

                <p className="landing-subtitle">
                  Turn prospect research, lead scoring, and personalized outreach into
                  predictable revenue — all inside a focused, operator-first workspace
                  built for modern sales teams.
                </p>

                <div className="landing-cta">
                  <button
                    type="button"
                    className="btn btn-primary landing-cta-primary"
                    onClick={handleEnter}
                  >
                    Open Workspace
                    <ArrowRight size={15} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary landing-cta-secondary"
                    onClick={onOpenLogin}
                  >
                    {operatorEmail ? "Switch Account" : "Sign In"}
                  </button>
                </div>
              </div>

              <div className="landing-hero-media">
                <div className="landing-video-card">
                  <video
                    ref={videoRef}
                    className="landing-video"
                    src="/static/dashboard/gemini_generated_video_4cdededc.mp4"
                    preload="metadata"
                    muted
                    playsInline
                    loop
                    onLoadedData={() => setVideoReady(true)}
                    onError={() => setVideoError(true)}
                  />
                  {!videoError && videoReady && (
                    <div className="landing-video-overlay">
                      <button
                        type="button"
                        className="landing-video-play"
                        onClick={() => {
                          void videoRef.current?.play();
                        }}
                        aria-label="Watch dashboard demo"
                      >
                        <Play size={34} aria-hidden="true" />
                        <span>Watch the dashboard in action</span>
                      </button>
                    </div>
                  )}
                  {videoError && (
                    <div className="landing-video-fallback">
                      <Layers size={40} aria-hidden="true" />
                      <p className="landing-video-caption">
                        SalesGenie AI dashboard — lead intelligence at a glance.
                      </p>
                    </div>
                  )}
                </div>
                {!videoError && (
                  <p className="landing-video-caption">
                    SalesGenie AI dashboard — lead intelligence at a glance.
                  </p>
                )}
              </div>
            </div>
          </section>

          <section className="landing-features" aria-label="Platform capabilities">
            <div className="landing-container">
              <div className="landing-section-head">
                <h2 className="landing-section-title">
                  Everything your pipeline needs
                </h2>
                <p className="landing-section-desc">
                  From first contact to closed deal, every signal is captured, scored,
                  and acted on — no internal dashboards required to get started.
                </p>
              </div>

              <div className="landing-features-grid">
                {FEATURES.map((feature) => {
                  const Icon = feature.icon;
                  return (
                    <div key={feature.title} className="landing-feature-card">
                      <div className="landing-feature-icon">
                        <Icon size={20} aria-hidden="true" />
                      </div>
                      <h3 className="landing-feature-title">
                        {feature.title}
                      </h3>
                      <p className="landing-feature-desc">{feature.desc}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        </div>
      <div className="landing-container">
        <section className="landing-how" aria-label="How it works">
          <div className="landing-section-head">
            <h2 className="landing-section-title">
              From prospect to revenue
            </h2>
            <p className="landing-section-desc">
              Three steps to turn your pipeline into a predictable revenue engine.
            </p>
          </div>

          <div className="landing-steps">
            {STEPS.map((step) => (
              <div key={step.number} className="landing-step">
                <div className="landing-step-number">{step.number}</div>
                <div className="landing-step-icon">
                  {step.number === "01" ? (
                    <User size={18} aria-hidden="true" />
                  ) : step.number === "02" ? (
                    <Zap size={18} aria-hidden="true" />
                  ) : (
                    <Briefcase size={18} aria-hidden="true" />
                  )}
                </div>
                <h3 className="landing-step-title">{step.title}</h3>
                <p className="landing-step-desc">{step.desc}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="landing-band">
          <div className="landing-container">
            <div className="landing-band-copy">
              <h2 className="landing-band-title">
                Ready to run your pipeline?
              </h2>
              <p className="landing-band-desc">
                Open the workspace and start scoring your first accounts in minutes.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-primary landing-band-btn"
              onClick={handleEnter}
            >
              Open Workspace
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          </div>
        </section>
      </div>
      </main>
      <footer className="landing-footer">
        <div className="landing-container landing-footer-inner">
          <span className="landing-footer-note">
            SalesGenie AI · Revenue Forecasting Workspace
          </span>
          <nav className="landing-footer-links" aria-label="Workspace navigation">
            <button
              type="button"
              className="landing-footer-link"
              onClick={() => onEnterWorkspace("dashboard")}
            >
              Dashboard
            </button>
            <button
              type="button"
              className="landing-footer-link"
              onClick={() => onEnterWorkspace("directory")}
            >
              Prospect Directory
            </button>
            <button
              type="button"
              className="landing-footer-link"
              onClick={() => onEnterWorkspace("pipeline")}
            >
              Revenue Ledger
            </button>
            <button
              type="button"
              className="landing-footer-link"
              onClick={() => onEnterWorkspace("crm")}
            >
              CRM Integration
            </button>
          </nav>
        </div>
      </footer>
    </div>
  );
});
