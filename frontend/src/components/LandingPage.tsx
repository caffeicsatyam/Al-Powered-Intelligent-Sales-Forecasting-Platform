import { useEffect, useState } from "react";
import {
  ArrowRight,
  BarChart3,
  BrainCircuit,
  Building2,
  Check,
  ChevronRight,
  Clock3,
  CloudCog,
  Menu,
  MessageSquareText,
  MousePointerClick,
  Sparkles,
  Target,
  TrendingUp,
  Users,
  X,
  Zap,
} from "lucide-react";
import { BrandEmblem } from "./Icons";
import type { WorkspaceView } from "../types/sales";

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

export function LandingPage({
  apiStatus,
  operatorEmail,
  onEnterWorkspace,
  onOpenLogin,
}: LandingPageProps) {
  const [menuOpen, setMenuOpen] = useState(false);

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

  const highlights = [
    {
      icon: BrainCircuit,
      title: "AI Lead Intelligence",
      text: "Turn scattered prospect information into clear, actionable account insights.",
    },
    {
      icon: Zap,
      title: "Smart Sales Automation",
      text: "Reduce repetitive work with intelligent outreach and follow-up recommendations.",
    },
    {
      icon: TrendingUp,
      title: "Intelligent Forecasting",
      text: "Understand revenue trends and make decisions from a more complete view.",
    },
    {
      icon: Building2,
      title: "Centralized CRM Insights",
      text: "Keep account signals, conversations, and sales activity organized in one place.",
    },
  ];

  const features = [
    {
      icon: BrainCircuit,
      title: "AI Lead Intelligence",
      text: "Analyze prospects and generate actionable insights.",
    },
    {
      icon: Target,
      title: "Smart Lead Scoring",
      text: "Identify promising prospects through intelligent qualification.",
    },
    {
      icon: MousePointerClick,
      title: "Automated Email Outreach",
      text: "Generate personalized sales emails.",
    },
    {
      icon: MessageSquareText,
      title: "Sales Conversation Intelligence",
      text: "Summarize conversations and extract useful information.",
    },
    {
      icon: Clock3,
      title: "Intelligent Follow-ups",
      text: "Receive actionable follow-up recommendations.",
    },
    {
      icon: BarChart3,
      title: "Sales Forecasting & Analytics",
      text: "Understand sales trends and make informed decisions.",
    },
  ];

  const steps = [
    { number: "01", icon: Users, title: "Add Your Leads", text: "Bring prospects and account context into one workspace." },
    { number: "02", icon: BrainCircuit, title: "Analyze with AI", text: "Qualify accounts and uncover practical next steps." },
    { number: "03", icon: Zap, title: "Automate Engagement", text: "Create personalized outreach and timely follow-ups." },
    { number: "04", icon: TrendingUp, title: "Track Performance", text: "Monitor pipeline signals and revenue trends." },
  ];

  const benefits = [
    "Reduce repetitive manual work.",
    "Improve lead qualification.",
    "Personalize customer communication.",
    "Make data-driven decisions.",
    "Organize sales activities.",
    "Improve team productivity.",
  ];

  return (
    <div className="salesgenie-landing">
      <header className="landing-nav">
        <div className="landing-container landing-nav-inner">
          <button
            type="button"
            className="landing-brand"
            onClick={() => scrollToSection("home")}
            aria-label="SalesGenie AI home"
          >
            <BrandEmblem size={34} />
            <span>SalesGenie <strong>AI</strong></span>
          </button>

          <nav className="landing-nav-links" aria-label="Primary navigation">
            <button type="button" className="is-active" onClick={() => scrollToSection("home")}>Home</button>
            <button type="button" onClick={() => scrollToSection("features")}>Features</button>
            <button type="button" onClick={() => scrollToSection("how-it-works")}>How It Works</button>
            <button type="button" onClick={() => scrollToSection("benefits")}>Benefits</button>
            <button type="button" onClick={() => scrollToSection("about")}>About</button>
          </nav>

          <div className="landing-nav-actions">
            <button
              type="button"
              className="landing-login"
              onClick={onOpenLogin}
            >
              {operatorEmail ? "Workspace" : "Login"}
            </button>
            <button
              type="button"
              className="landing-primary-btn landing-nav-cta"
              onClick={onOpenLogin}
            >
              Get Started
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            className="landing-menu-btn"
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>

        {menuOpen && (
          <nav className="landing-mobile-menu" aria-label="Mobile navigation">
            <button type="button" onClick={() => scrollToSection("home")}>Home</button>
            <button type="button" onClick={() => scrollToSection("features")}>Features</button>
            <button type="button" onClick={() => scrollToSection("how-it-works")}>How It Works</button>
            <button type="button" onClick={() => scrollToSection("benefits")}>Benefits</button>
            <button type="button" onClick={() => scrollToSection("about")}>About</button>
            <button type="button" onClick={onOpenLogin}>Login</button>
            <button type="button" className="landing-primary-btn" onClick={onOpenLogin}>Get Started</button>
          </nav>
        )}
      </header>

      <main>
        <section id="home" className="landing-hero" aria-labelledby="landing-hero-title">
          <div className="landing-hero-glow" aria-hidden="true" />
          <div className="landing-container landing-hero-grid">
            <div className="landing-hero-copy">
              <div className="landing-eyebrow">
                <Sparkles size={14} aria-hidden="true" />
                AI-POWERED SALES INTELLIGENCE
              </div>
              <h1 id="landing-hero-title">
                Turn Every Lead Into Your <span>Next Opportunity.</span>
              </h1>
              <p>
                Meet SalesGenie AI — your intelligent sales assistant that simplifies lead management,
                automates outreach, and transforms sales data into smarter business decisions.
              </p>
              <div className="landing-hero-actions">
                <button type="button" className="landing-primary-btn" onClick={onOpenLogin}>
                  Get Started
                  <ArrowRight size={16} aria-hidden="true" />
                </button>
                <button type="button" className="landing-secondary-btn" onClick={() => scrollToSection("features")}>
                  Explore Features
                </button>
              </div>
              <p className="landing-supporting">Smarter Leads. Better Conversations. Higher Conversions.</p>
            </div>

            <div className="landing-dashboard-wrap" aria-label="SalesGenie dashboard preview">
              <div className="landing-float-card landing-float-score">
                <span>Lead score</span>
                <strong>92</strong>
              </div>
              <div className="landing-float-card landing-float-crm">
                <CloudCog size={16} />
                <span>CRM synced</span>
              </div>
              <div className="landing-dashboard">
                <div className="landing-dashboard-topbar">
                  <div className="landing-window-dots"><i /><i /><i /></div>
                  <span>Sales Intelligence</span>
                  <div className="landing-avatar">SG</div>
                </div>
                <div className="landing-dashboard-body">
                  <aside>
                    <div className="landing-side-logo"><BrandEmblem size={24} /></div>
                    <i className="is-active" /><i /><i /><i />
                  </aside>
                  <div className="landing-dashboard-content">
                    <div className="landing-dashboard-heading">
                      <div><small>SALES OVERVIEW</small><strong>Good morning, Alex</strong></div>
                      <button type="button">This month</button>
                    </div>
                    <div className="landing-kpis">
                      <div><span>Pipeline</span><strong>$284K</strong><small>Sample data</small></div>
                      <div><span>Win rate</span><strong>68%</strong><small>Sample data</small></div>
                      <div><span>New leads</span><strong>124</strong><small>Sample data</small></div>
                    </div>
                    <div className="landing-chart">
                      <div className="landing-chart-head"><span>Revenue forecast</span><strong>+18.4%</strong></div>
                      <svg viewBox="0 0 420 150" role="img" aria-label="Sample revenue trend">
                        <defs>
                          <linearGradient id="landing-chart-fill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#C1165A" stopOpacity=".36" />
                            <stop offset="100%" stopColor="#C1165A" stopOpacity=".02" />
                          </linearGradient>
                        </defs>
                        <path d="M0 150V124 C50 118 62 92 102 96 C145 100 160 74 200 79 C244 84 258 48 300 55 C346 62 368 24 420 18 V150Z" fill="url(#landing-chart-fill)" />
                        <path d="M0 124 C50 118 62 92 102 96 C145 100 160 74 200 79 C244 84 258 48 300 55 C346 62 368 24 420 18" fill="none" stroke="#C1165A" strokeWidth="4" strokeLinecap="round" />
                      </svg>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="landing-highlights" aria-labelledby="highlights-title">
          <div className="landing-container">
            <div className="landing-section-heading">
              <div>
                <span className="landing-section-kicker">PLATFORM HIGHLIGHTS</span>
                <h2 id="highlights-title">Smarter Sales Starts Here.</h2>
              </div>
            </div>
            <div className="landing-highlight-grid">
              {highlights.map(({ icon: Icon, title, text }) => (
                <article className="landing-highlight-card" key={title}>
                  <div className="landing-feature-icon"><Icon size={22} /></div>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="features" className="landing-section" aria-labelledby="features-title">
          <div className="landing-container">
            <div className="landing-section-heading landing-centered-heading">
              <span className="landing-section-kicker">CAPABILITIES</span>
              <h2 id="features-title">Everything You Need to Sell Smarter.</h2>
              <p>One intelligent workspace for prospect research, engagement, and sales performance.</p>
            </div>
            <div className="landing-feature-grid">
              {features.map(({ icon: Icon, title, text }) => (
                <article className="landing-feature-card" key={title}>
                  <div className="landing-feature-icon"><Icon size={21} /></div>
                  <h3>{title}</h3>
                  <p>{text}</p>
                  <button type="button" onClick={onOpenLogin} aria-label={`Explore ${title}`}>
                    Explore <ChevronRight size={14} />
                  </button>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="how-it-works" className="landing-section landing-workflow-section" aria-labelledby="workflow-title">
          <div className="landing-container">
            <div className="landing-section-heading landing-centered-heading">
              <span className="landing-section-kicker">HOW IT WORKS</span>
              <h2 id="workflow-title">Your Sales Workflow, Powered by AI.</h2>
            </div>
            <div className="landing-workflow">
              {steps.map(({ number, icon: Icon, title, text }, index) => (
                <div className="landing-workflow-step" key={title}>
                  <article>
                    <div className="landing-step-top">
                      <div className="landing-feature-icon"><Icon size={21} /></div>
                      <span>{number}</span>
                    </div>
                    <h3>{title}</h3>
                    <p>{text}</p>
                  </article>
                  {index < steps.length - 1 && <div className="landing-workflow-line" aria-hidden="true"><ChevronRight size={16} /></div>}
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="landing-section" aria-labelledby="preview-title">
          <div className="landing-container">
            <div className="landing-section-heading landing-centered-heading">
              <span className="landing-section-kicker">PRODUCT WORKSPACE</span>
              <h2 id="preview-title">Meet Your Intelligent Sales Workspace.</h2>
              <p>A connected view of pipeline activity, lead readiness, forecasting, and outreach.</p>
            </div>
            <div className="landing-product-preview">
              <div className="landing-preview-rail">
                <BrandEmblem size={30} />
                <i className="is-active" /><i /><i /><i /><i />
              </div>
              <div className="landing-preview-main">
                <div className="landing-preview-header">
                  <div><small>WORKSPACE</small><strong>Sales Overview</strong></div>
                  <div className="landing-preview-status"><span /> CRM synchronized</div>
                </div>
                <div className="landing-preview-grid">
                  <div className="landing-preview-panel landing-preview-chart">
                    <div className="landing-preview-panel-title"><span>Revenue Forecast</span><strong>3 months</strong></div>
                    <svg viewBox="0 0 520 210" role="img" aria-label="Sample product revenue forecast">
                      <g className="landing-preview-grid-lines">
                        <line x1="0" y1="40" x2="520" y2="40" /><line x1="0" y1="100" x2="520" y2="100" /><line x1="0" y1="160" x2="520" y2="160" />
                      </g>
                      <path d="M0 175 C65 168 75 142 130 150 C190 158 205 118 260 126 C320 135 340 82 400 94 C450 103 475 54 520 44" fill="none" stroke="#C1165A" strokeWidth="5" strokeLinecap="round" />
                      <path d="M0 175 C65 168 75 142 130 150 C190 158 205 118 260 126 C320 135 340 82 400 94 C450 103 475 54 520 44 L520 210 L0 210Z" fill="rgba(193,22,90,.12)" />
                    </svg>
                  </div>
                  <div className="landing-preview-panel landing-preview-score">
                    <span>Lead readiness</span>
                    <div className="landing-score-ring"><strong>78</strong><small>Sample</small></div>
                  </div>
                  <div className="landing-preview-panel landing-preview-table">
                    <div className="landing-preview-panel-title"><span>Lead Management</span><strong>View all</strong></div>
                    <div className="landing-table-row landing-table-head"><span>Account</span><span>Stage</span><span>Score</span></div>
                    <div className="landing-table-row"><span>Northstar Labs</span><span><i className="stage is-pink">Qualified</i></span><strong>92</strong></div>
                    <div className="landing-table-row"><span>Vertex Systems</span><span><i className="stage">Proposal</i></span><strong>84</strong></div>
                    <div className="landing-table-row"><span>Atlas Commerce</span><span><i className="stage is-blue">Discovery</i></span><strong>76</strong></div>
                  </div>
                  <div className="landing-preview-panel landing-preview-outreach">
                    <div className="landing-preview-panel-title"><span>Outreach Activity</span><strong>Recent</strong></div>
                    <div><Check size={14} /><p><strong>Email sent</strong><small>Northstar Labs · 10:24</small></p></div>
                    <div><Check size={14} /><p><strong>Follow-up scheduled</strong><small>Vertex Systems · Today</small></p></div>
                  </div>
                </div>
              </div>
            </div>
            <p className="landing-preview-disclaimer">Visual demonstration using realistic sample data. No values represent actual company performance.</p>
          </div>
        </section>

        <section id="benefits" className="landing-section landing-benefits" aria-labelledby="benefits-title">
          <div className="landing-container landing-benefits-grid">
            <div className="landing-benefits-copy">
              <span className="landing-section-kicker">WHY SALESGENIE AI</span>
              <h2 id="benefits-title">Everything Your Sales Team Needs, In One Place.</h2>
              <p>Replace disconnected workflows with a focused platform that helps your team act with clarity.</p>
              <div className="landing-benefit-list">
                {benefits.map((benefit) => (
                  <div key={benefit}><span><Check size={14} /></span>{benefit}</div>
                ))}
              </div>
            </div>
            <div className="landing-pipeline-illustration" aria-label="AI sales pipeline illustration">
              <div className="landing-pipeline-orbit orbit-one" />
              <div className="landing-pipeline-orbit orbit-two" />
              <div className="landing-pipeline-core">
                <Sparkles size={28} />
                <span>AI Sales<br />Pipeline</span>
              </div>
              {[
                ["Lead", "01", 0],
                ["Analyze", "02", 1],
                ["Engage", "03", 2],
                ["Convert", "04", 3],
              ].map(([label, number, position]) => (
                <div className={`landing-pipeline-node pipeline-node-${position}`} key={String(label)}>
                  <span>{number}</span>
                  <strong>{label}</strong>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="about" className="landing-section landing-cta-section">
          <div className="landing-container">
            <div className="landing-cta-card">
              <div className="landing-cta-glow" aria-hidden="true" />
              <div>
                <span className="landing-section-kicker">START SELLING SMARTER</span>
                <h2>Ready to Make Every Sales Opportunity Count?</h2>
                <p>Bring intelligence, automation, and clarity to your sales workflow with SalesGenie AI.</p>
              </div>
              <button type="button" className="landing-primary-btn" onClick={onOpenLogin}>
                Get Started Today
                <ArrowRight size={16} />
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-container landing-footer-grid">
          <div className="landing-footer-brand">
            <div className="landing-brand landing-footer-logo">
              <BrandEmblem size={36} />
              <span>SalesGenie <strong>AI</strong></span>
            </div>
            <p>AI-powered lead intelligence and sales workflow automation for modern teams.</p>
          </div>
          <div className="landing-footer-column">
            <strong>Product</strong>
            <button type="button" onClick={() => scrollToSection("features")}>Features</button>
            <button type="button" onClick={() => onEnterWorkspace("dashboard")}>Dashboard</button>
            <button type="button" onClick={() => onEnterWorkspace("directory")}>Lead Management</button>
          </div>
          <div className="landing-footer-column">
            <strong>Company</strong>
            <button type="button" onClick={() => scrollToSection("about")}>About</button>
            <button type="button" onClick={() => scrollToSection("how-it-works")}>How It Works</button>
            <button type="button" onClick={() => onOpenLogin}>Contact</button>
          </div>
          <div className="landing-footer-column">
            <strong>Legal</strong>
            <button type="button" onClick={() => scrollToSection("about")}>Privacy Policy</button>
            <button type="button" onClick={() => scrollToSection("about")}>Terms of Service</button>
          </div>
        </div>
        <div className="landing-container landing-footer-bottom">
          <span>© {new Date().getFullYear()} SalesGenie AI. All rights reserved.</span>
          <span className="mono">
            <i className={`landing-status-dot is-${apiStatus}`} aria-hidden="true" />
            {API_STATUS_COPY[apiStatus]}
          </span>
        </div>
      </footer>
    </div>
  );
}
