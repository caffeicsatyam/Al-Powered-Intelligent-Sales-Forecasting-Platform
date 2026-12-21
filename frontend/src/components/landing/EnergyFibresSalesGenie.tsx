import "@fontsource/geist/400.css";
import "@fontsource/geist/500.css";
import "@fontsource/geist/600.css";
import { useEffect, useRef, useState } from "react";
import type { WorkspaceView } from "../../types/sales";
import opsAvatarUrl from "../../assets/energy-fibres/ops-avatar.svg";
import signalSparkUrl from "../../assets/energy-fibres/signal-spark.svg";
import fallbackFibresUrl from "../../assets/energy-fibres/fallback-fibres.svg";
import moduleScoringUrl from "../../assets/energy-fibres/module-scoring.jpg";
import moduleCallsUrl from "../../assets/energy-fibres/module-calls.jpg";
import moduleCrmUrl from "../../assets/energy-fibres/module-crm.jpg";
import moduleCopilotUrl from "../../assets/energy-fibres/module-copilot.jpg";
import {
  EnergyFibresEngine,
  checkIsPortrait,
  type EngineFrameState,
} from "./energy-fibres/EnergyFibresEngine";
import {
  SCROLL_FACTOR,
  STORY_END,
  TR,
  clamp,
  createScrambler,
  eo,
  lerp,
  seg,
} from "./energy-fibres/storyTracks";
import "./energy-fibres/energyFibres.css";

export interface EnergyFibresSalesGenieProps {
  operatorEmail: string | null;
  onEnterWorkspace: (view?: WorkspaceView, operatorEmail?: string | null) => void;
  onOpenLogin: () => void;
}

const NAV_LINKS: ReadonlyArray<{ label: string; plus?: boolean; storyS: number }> = [
  { label: "PRODUCT", storyS: 0 },
  { label: "FEATURES", plus: true, storyS: 2.0 },
  { label: "SOLUTIONS", storyS: 10.5 },
  { label: "WORKFLOW", storyS: STORY_END },
];

const FUNNEL_BARS: ReadonlyArray<{ height: string; label: string }> = [
  { height: "86%", label: "New" },
  { height: "58%", label: "Contact" },
  { height: "36%", label: "Qualify" },
  { height: "24%", label: "Proposal" },
  { height: "14%", label: "Won" },
];

const MODULE_TILES: ReadonlyArray<{
  title: string;
  metric: string;
  img: string;
  view: WorkspaceView;
}> = [
  { title: "Lead Scoring", metric: "ML Ranked", img: moduleScoringUrl, view: "workbench" },
  { title: "Call Analysis", metric: "AI Transcripts", img: moduleCallsUrl, view: "conversations" },
  { title: "CRM Sync", metric: "Live Ledger", img: moduleCrmUrl, view: "crm" },
  { title: "Genie Copilot", metric: "LangGraph AI", img: moduleCopilotUrl, view: "dashboard" },
];

function BrandMark({ gradId }: { gradId: string }) {
  return (
    <svg viewBox="0 0 28 18" aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#f4d898" />
          <stop offset="1" stopColor="#c8913f" />
        </linearGradient>
      </defs>
      <path
        d="M3 17 9 1h3L6 17zM10 17 16 1h3l-6 16zM17 17 23 1h3l-6 16z"
        fill={`url(#${gradId})`}
      />
    </svg>
  );
}

export function EnergyFibresSalesGenie({
  operatorEmail,
  onEnterWorkspace,
  onOpenLogin,
}: EnergyFibresSalesGenieProps) {
  const [webglFallback, setWebglFallback] = useState(false);

  const trackRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const navRef = useRef<HTMLElement>(null);

  const heroRef = useRef<HTMLElement>(null);
  const heroEyeRef = useRef<HTMLDivElement>(null);
  const heroEyeSpanRef = useRef<HTMLSpanElement>(null);
  const heroHRef = useRef<HTMLHeadingElement>(null);
  const heroL1Ref = useRef<HTMLSpanElement>(null);
  const heroL2Ref = useRef<HTMLSpanElement>(null);
  const heroPRef = useRef<HTMLParagraphElement>(null);
  const priRef = useRef<HTMLButtonElement>(null);
  const secRef = useRef<HTMLButtonElement>(null);

  const secBRef = useRef<HTMLElement>(null);
  const bEyeRef = useRef<HTMLDivElement>(null);
  const bEyeSpanRef = useRef<HTMLSpanElement>(null);
  const bHRef = useRef<HTMLHeadingElement>(null);
  const bL1Ref = useRef<HTMLSpanElement>(null);
  const bL2Ref = useRef<HTMLSpanElement>(null);
  const bPRef = useRef<HTMLParagraphElement>(null);

  const secCRef = useRef<HTMLElement>(null);
  const cEyeRef = useRef<HTMLDivElement>(null);
  const cEyeSpanRef = useRef<HTMLSpanElement>(null);
  const cHRef = useRef<HTMLHeadingElement>(null);
  const cL1Ref = useRef<HTMLSpanElement>(null);
  const cL2Ref = useRef<HTMLSpanElement>(null);

  const dashWrapRef = useRef<HTMLDivElement>(null);
  const dashRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.body.classList.add("ef-active");
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const prevThemeColor = meta?.getAttribute("content") ?? null;
    meta?.setAttribute("content", "#0e0904");

    return () => {
      document.body.classList.remove("ef-active");
      if (meta && prevThemeColor !== null) {
        meta.setAttribute("content", prevThemeColor);
      }
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const trackEl = trackRef.current;
    if (!canvas || !trackEl) return;

    const sizeTrack = (): void => {
      const k = window.innerHeight * SCROLL_FACTOR;
      trackEl.style.height = `${STORY_END * k + window.innerHeight}px`;
    };
    sizeTrack();

    const heroH = createScrambler(
      heroHRef.current,
      [heroL1Ref.current, heroL2Ref.current],
      ["Next-Generation", "Sales Forecasting"],
      [0, 0.27]
    );
    const heroE = createScrambler(
      heroEyeRef.current,
      [heroEyeSpanRef.current],
      ["REVENUE INTELLIGENCE"],
      [0]
    );
    const bH = createScrambler(
      bHRef.current,
      [bL1Ref.current, bL2Ref.current],
      ["One Platform.", "Endless Pipeline Clarity."],
      [0, 0.27]
    );
    const bE = createScrambler(
      bEyeRef.current,
      [bEyeSpanRef.current],
      ["ABOUT THE PLATFORM"],
      [0]
    );
    const cH = createScrambler(
      cHRef.current,
      [cL1Ref.current, cL2Ref.current],
      ["The Future of Forecasting", "Starts Here"],
      [0, 0.27]
    );
    const cE = createScrambler(
      cEyeRef.current,
      [cEyeSpanRef.current],
      ["THE SOLUTION"],
      [0]
    );

    const scramblers = [heroH, heroE, bH, bE, cH, cE];
    scramblers.forEach((s) => s.reset());

    const navEls = navRef.current
      ? Array.from(navRef.current.children).filter(
          (el): el is HTMLElement => el instanceof HTMLElement
        )
      : [];

    let heroPlayed = false;
    let bOn = false;
    let cOn = false;
    let introFinished = false;

    const finishIntro = (): void => {
      if (introFinished) return;
      introFinished = true;
      navEls.forEach((e) => {
        e.style.opacity = "1";
      });
      heroE.done();
      heroH.done();
      if (priRef.current) {
        priRef.current.style.opacity = "1";
        priRef.current.style.clipPath = "none";
      }
      if (heroPRef.current) heroPRef.current.style.opacity = "1";
      if (secRef.current) secRef.current.style.opacity = "1";
    };

    const runIntro = (introT: number, nowMs: number): void => {
      const navAlpha = clamp((introT - 0.067) / 0.067);
      navEls.forEach((e) => {
        e.style.opacity = `${navAlpha}`;
      });
      if (introT >= 0.13 && !heroPlayed) {
        heroPlayed = true;
        heroE.play(nowMs);
        heroH.play(nowMs);
      }
      const pg = eo(clamp((introT - 0.83) / 0.3));
      if (priRef.current) {
        priRef.current.style.opacity = pg > 0 ? "1" : "0";
        priRef.current.style.clipPath = `inset(0 ${(1 - pg) * 100}% 0 0 round 999px)`;
      }
      if (heroPRef.current) {
        heroPRef.current.style.opacity = `${clamp((introT - 0.97) / 0.33)}`;
      }
      if (secRef.current) {
        secRef.current.style.opacity = `${clamp((introT - 1.17) / 0.13)}`;
      }
    };

    const updateDom = (state: EngineFrameState): void => {
      const { tau, introT, nowMs, reducedMotion } = state;
      if (reducedMotion) {
        finishIntro();
      } else {
        runIntro(introT, nowMs);
      }

      scramblers.forEach((s) => s.tick(nowMs));

      const vh = window.innerHeight;
      if (heroRef.current) {
        const op = 1 - seg(tau, 3.6, 3.95);
        heroRef.current.style.transform = `translate3d(0,${-TR.heroUp(tau) * vh * 0.75}px,0)`;
        heroRef.current.style.opacity = `${op}`;
        heroRef.current.style.pointerEvents = op > 0.1 ? "auto" : "none";
      }

      if (tau >= 4.8 && !bOn) {
        bOn = true;
        if (reducedMotion) {
          bE.done();
          bH.done();
          bH.t0 = -1e9;
        } else {
          bE.play(nowMs);
          bH.play(nowMs);
          bH.t0 = nowMs + 250;
        }
      }
      if (tau < 4.7 && bOn) {
        bOn = false;
        bE.reset();
        bH.reset();
      }
      if (secBRef.current) {
        secBRef.current.style.transform = `translate3d(0,${-TR.bUp(tau) * vh * 0.75}px,0)`;
        secBRef.current.style.opacity = bOn ? `${1 - seg(tau, 7.6, 7.95)}` : "0";
      }
      if (bPRef.current) {
        bPRef.current.style.opacity = bOn
          ? reducedMotion
            ? "1"
            : `${clamp((nowMs - bH.t0) / 350)}`
          : "0";
      }

      if (tau >= 14.0 && !cOn) {
        cOn = true;
        if (reducedMotion) {
          cE.done();
          cH.done();
        } else {
          cE.play(nowMs);
          cH.play(nowMs);
        }
      }
      if (tau < 13.9 && cOn) {
        cOn = false;
        cE.reset();
        cH.reset();
      }
      if (secCRef.current) {
        secCRef.current.style.transform = `translate3d(0,${-TR.cUp(tau) * vh * 0.6}px,0)`;
        secCRef.current.style.opacity = cOn ? `${1 - seg(tau, 16.2, 16.45)}` : "0";
      }

      const dInVal = TR.dIn(tau);
      if (dashWrapRef.current) {
        dashWrapRef.current.style.opacity = `${dInVal}`;
        dashWrapRef.current.style.pointerEvents = dInVal > 0.25 ? "auto" : "none";
      }
      if (dashRef.current && dashWrapRef.current) {
        const dUp = TR.dRise(tau);
        const endY = checkIsPortrait()
          ? Math.max(
              76 - dashWrapRef.current.offsetTop,
              Math.min(0, vh - 16 - dashWrapRef.current.offsetTop - dashRef.current.offsetHeight)
            )
          : 0;
        dashRef.current.style.transform = `translate3d(0,${lerp(vh * 0.62, endY, dUp)}px,0) rotateX(${lerp(48, 0, dUp)}deg)`;
      }
    };

    const engine = new EnergyFibresEngine({ canvas, onFrame: updateDom });
    if (!engine.isWebGLAvailable) {
      setWebglFallback(true);
    }

    window.addEventListener("resize", sizeTrack, { passive: true });
    return () => {
      window.removeEventListener("resize", sizeTrack);
      engine.dispose();
    };
  }, []);

  const enterWorkspace = (view: WorkspaceView = "dashboard"): void => {
    if (operatorEmail) {
      onEnterWorkspace(view);
    } else {
      onOpenLogin();
    }
  };

  const scrollToStory = (storyS: number): void => {
    const k = window.innerHeight * SCROLL_FACTOR;
    window.scrollTo({
      top: storyS * k,
      behavior: "smooth",
    });
  };

  return (
    <div className="ef-root">
      <div ref={trackRef} className="ef-track" aria-hidden="true" />
      <div
        className="ef-stage"
        style={
          webglFallback
            ? { backgroundImage: `url(${fallbackFibresUrl})` }
            : undefined
        }
      >
        <canvas ref={canvasRef} className="ef-gl" aria-hidden="true" />

        <section
          ref={heroRef}
          className="ef-blk ef-hero"
          aria-labelledby="ef-hero-title"
        >
          <div ref={heroEyeRef} className="ef-eyebrow ef-hide">
            <i aria-hidden="true" />
            <span ref={heroEyeSpanRef}>REVENUE INTELLIGENCE</span>
          </div>
          <h1 ref={heroHRef} id="ef-hero-title" className="ef-h">
            <span ref={heroL1Ref} className="ln">
              Next-Generation
            </span>
            <span ref={heroL2Ref} className="ln">
              Sales Forecasting
            </span>
          </h1>
          <p ref={heroPRef} className="ef-p ef-hide">
            A unified platform for lead scoring, pipeline routing and revenue
            forecasting in real time.
            <br />
            Plan, monitor and scale conversion without limits.
          </p>
          <div className="ef-btns">
            <button
              ref={priRef}
              type="button"
              className="ef-btn pri ef-hide"
              onClick={() => enterWorkspace("dashboard")}
            >
              <span>{operatorEmail ? "OPEN DASHBOARD" : "GET STARTED"}</span>
              <b aria-hidden="true">+</b>
            </button>
            <button
              ref={secRef}
              type="button"
              className="ef-btn sec ef-hide"
              onClick={() => scrollToStory(STORY_END)}
            >
              VIEW FORECAST
            </button>
          </div>
        </section>

        <section
          ref={secBRef}
          className="ef-blk ef-secB ef-hide"
          aria-labelledby="ef-secB-title"
        >
          <div ref={bEyeRef} className="ef-eyebrow">
            <i aria-hidden="true" />
            <span ref={bEyeSpanRef}>ABOUT THE PLATFORM</span>
          </div>
          <h2 ref={bHRef} id="ef-secB-title" className="ef-h">
            <span ref={bL1Ref} className="ln">
              One Platform.
            </span>
            <span ref={bL2Ref} className="ln">
              Endless Pipeline Clarity.
            </span>
          </h2>
          <p ref={bPRef} className="ef-p">
            We unify lead scoring, call insights and forecasting into a single
            solution —
            <br />
            so you can focus on closing, not maintaining spreadsheets.
          </p>
        </section>

        <section
          ref={secCRef}
          className="ef-blk ef-secC ef-hide"
          aria-labelledby="ef-secC-title"
        >
          <div ref={cEyeRef} className="ef-eyebrow">
            <i aria-hidden="true" />
            <span ref={cEyeSpanRef}>THE SOLUTION</span>
          </div>
          <h2 ref={cHRef} id="ef-secC-title" className="ef-h">
            <span ref={cL1Ref} className="ln">
              The Future of Forecasting
            </span>
            <span ref={cL2Ref} className="ln">
              Starts Here
            </span>
          </h2>
        </section>

        <div ref={dashWrapRef} className="ef-dashWrap">
          <div
            ref={dashRef}
            className="ef-dash"
            role="region"
            aria-label="SalesGenie AI workspace preview"
          >
            <aside className="ef-side">
              <div className="ef-logo">
                <BrandMark gradId="ef-mark-dash" />
                SalesGenie AI
              </div>
              <button
                type="button"
                className="ef-mi on"
                onClick={() => enterWorkspace("dashboard")}
              >
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <rect x="2" y="2" width="5" height="5" rx="1" />
                  <rect x="9" y="2" width="5" height="5" rx="1" />
                  <rect x="2" y="9" width="5" height="5" rx="1" />
                  <rect x="9" y="9" width="5" height="5" rx="1" />
                </svg>
                Dashboard
              </button>
              <button
                type="button"
                className="ef-mi"
                onClick={() => enterWorkspace("pipeline")}
              >
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M9 1 3 9h5l-1 6 6-8H8z" />
                </svg>
                Pipeline
              </button>
              <button
                type="button"
                className="ef-mi"
                onClick={() => enterWorkspace("workbench")}
              >
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <rect x="3" y="3" width="10" height="11" rx="1.5" />
                  <path d="M6 1.5h4" />
                </svg>
                Scoring
              </button>
              <button
                type="button"
                className="ef-mi"
                onClick={() => enterWorkspace("conversations")}
              >
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M8 1v14M3 5h10M4 10h8M2 5l2 5M14 5l-2 5" />
                </svg>
                Call Intel
              </button>
              <button
                type="button"
                className="ef-mi"
                onClick={() => enterWorkspace("crm")}
              >
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <circle cx="8" cy="8" r="2.5" />
                  <path d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M3.4 12.6l1.4-1.4M11.2 4.8l1.4-1.4" />
                </svg>
                CRM Sync
              </button>
            </aside>

            <div className="ef-main">
              <div className="ef-kpis">
                <div className="ef-kpi">
                  <small>Modelled Rev.</small>
                  <strong>
                    274.5 <em>K</em>
                  </strong>
                </div>
                <div className="ef-kpi">
                  <small>Closed Won</small>
                  <strong>
                    329.5 <em>K</em>
                  </strong>
                </div>
                <div className="ef-kpi">
                  <small>Active Deals</small>
                  <strong>
                    24 <em>open</em>
                  </strong>
                </div>
                <div className="ef-kpi">
                  <small>Win Score</small>
                  <strong>78.4%</strong>
                </div>
                <div className="ef-tools">
                  <span className="ef-chip">
                    <span className="ef-dot" aria-hidden="true" />
                    97%
                  </span>
                  <span className="ef-chip">
                    <img className="ef-av" src={opsAvatarUrl} alt="" />
                    RevOps
                  </span>
                </div>
              </div>

              <div className="ef-pay">
                <span className="ic" aria-hidden="true">
                  <img src={signalSparkUrl} alt="" />
                </span>
                <span className="t">
                  Weighted Pipeline<small>next 90 days</small>
                </span>
                <span className="amt">$148,920.00</span>
                <button
                  type="button"
                  className="rq"
                  onClick={() => enterWorkspace("dashboard")}
                >
                  Open Forecast →
                </button>
              </div>

              <div className="ef-row">
                <div className="ef-card">
                  <h5>
                    Conversion Funnel <span aria-hidden="true">↗</span>
                  </h5>
                  <h6>Stage Retention (%)</h6>
                  <div className="ef-chart">
                    <div className="ax" aria-hidden="true">
                      <span>100%</span>
                      <span>60%</span>
                      <span>30%</span>
                      <span>0</span>
                    </div>
                    <div className="ef-bars" aria-hidden="true">
                      {FUNNEL_BARS.map((bar) => (
                        <i key={bar.label} style={{ height: bar.height }} />
                      ))}
                    </div>
                    <div className="xl" aria-hidden="true">
                      <span>New</span>
                      <span>Contact</span>
                      <span>Qualify</span>
                      <span>Proposal</span>
                      <span>Commit</span>
                      <span>Won</span>
                    </div>
                  </div>
                </div>

                <div className="ef-card">
                  <h5>
                    Latest Signals <span aria-hidden="true">↗</span>
                  </h5>
                  <div className="ef-news">
                    <div>
                      <b aria-hidden="true" />
                      <p>
                        Enterprise Deal Scored
                        <small>
                          Top account crossed 84% conversion readiness with
                          verified buyer intent.
                        </small>
                      </p>
                      <span>2h ago</span>
                    </div>
                    <div>
                      <b aria-hidden="true" />
                      <p>
                        Forecast Model Updated
                        <small>
                          Rolling six-month regression lifted Q3 accuracy by 18%
                          across regions.
                        </small>
                      </p>
                      <span>5h ago</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="ef-card">
                <h5>
                  Intelligence Modules{" "}
                  <button
                    type="button"
                    className="ef-vall"
                    onClick={() => enterWorkspace("directory")}
                  >
                    View All ↗
                  </button>
                </h5>
                <div className="ef-opp">
                  {MODULE_TILES.map((tile) => (
                    <button
                      key={tile.title}
                      type="button"
                      className="ef-opp-tile"
                      onClick={() => enterWorkspace(tile.view)}
                    >
                      <span className="th">
                        <img src={tile.img} alt="" />
                      </span>
                      <p>
                        {tile.title}
                        <small>{tile.metric}</small>
                      </p>
                      <em aria-hidden="true">→</em>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <nav ref={navRef} className="ef-nav" aria-label="Primary navigation">
        <button
          type="button"
          className="ef-logo ef-hide"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        >
          <BrandMark gradId="ef-mark-nav" />
          SalesGenie AI
        </button>
        <div className="ef-links ef-hide">
          {NAV_LINKS.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => scrollToStory(item.storyS)}
            >
              {item.label}
              {item.plus ? <span className="ef-plus">+</span> : null}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="ef-navcta ef-hide"
          onClick={() => enterWorkspace("dashboard")}
        >
          {operatorEmail ? "OPEN DASHBOARD" : "GET STARTED"}
        </button>
      </nav>
    </div>
  );
}
