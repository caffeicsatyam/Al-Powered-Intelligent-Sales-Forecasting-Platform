import { useMemo, useState } from "react";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { ArrowRight } from "lucide-react";
import type { WorkspaceView } from "../../types/sales";
import { BrandEmblem } from "../Icons";
import { computeSampleForecast, formatCompactUsd } from "./landingData";

interface WorkspacePreviewSectionProps {
  onOpenView: (view: WorkspaceView) => void;
}

type PreviewTabId = "dashboard" | "workbench" | "conversations" | "analyst";

interface PreviewTabMeta {
  id: PreviewTabId;
  label: string;
  viewTarget: WorkspaceView;
  heading: string;
  caption: string;
}

const PREVIEW_TABS: PreviewTabMeta[] = [
  {
    id: "dashboard",
    label: "Revenue forecast",
    viewTarget: "dashboard",
    heading: "Forecast decision briefing",
    caption: "Closed revenue, Linear Regression horizon, and priority account queue in one ledger.",
  },
  {
    id: "workbench",
    label: "Account workbench",
    viewTarget: "workbench",
    heading: "NovaTech Solutions — Account brief & scoring",
    caption: "Inspect company needs, run 5-factor scoring, and draft tailored outreach.",
  },
  {
    id: "conversations",
    label: "Conversation intel",
    viewTarget: "conversations",
    heading: "Call transcription & action extraction",
    caption: "Upload call audio (.mp3, .wav, .m4a, .flac) to extract speaker context and follow-ups.",
  },
  {
    id: "analyst",
    label: "AI Sales Analyst",
    viewTarget: "dashboard",
    heading: "LangGraph pipeline assistant",
    caption: "Ask natural-language questions grounded in your leads, scores, and closed sales.",
  },
];

export function WorkspacePreviewSection({
  onOpenView,
}: WorkspacePreviewSectionProps) {
  const [activeTab, setActiveTab] = useState<PreviewTabId>("dashboard");
  const sampleModel = useMemo(() => computeSampleForecast(3), []);
  const current =
    PREVIEW_TABS.find((t) => t.id === activeTab) ?? PREVIEW_TABS[0];

  return (
    <section
      id="workspace"
      className="landing-band"
      aria-labelledby="workspace-heading"
    >
      <div className="landing-container">
        <div className="landing-workspace-head">
          <VStack gap={2}>
            <Heading level={2} id="workspace-heading" className="landing-section-title">
              Inside the workspace
            </Heading>
            <Text as="p" color="secondary" className="landing-section-lead">
              Switch between views to inspect how forecasting, account research,
              call summaries, and the LangGraph analyst share one data model.
            </Text>
          </VStack>

          <div
            className="landing-preview-tabs"
            role="tablist"
            aria-label="Workspace modules"
          >
            {PREVIEW_TABS.map((tab) => {
              const selected = tab.id === activeTab;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  className={`landing-preview-tab ${selected ? "is-active" : ""}`}
                  onClick={() => setActiveTab(tab.id)}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="landing-app-frame">
          <div className="landing-app-rail" aria-hidden="true">
            <div className="landing-app-rail-brand">
              <BrandEmblem size={24} />
              <span>SalesGenie AI</span>
            </div>
            <div className="landing-app-rail-items">
              <span className={activeTab === "dashboard" ? "is-active" : ""}>
                Dashboard
              </span>
              <span className={activeTab === "workbench" ? "is-active" : ""}>
                Account Workbench
              </span>
              <span className={activeTab === "conversations" ? "is-active" : ""}>
                Conversations
              </span>
              <span>Revenue Ledger</span>
              <span>CRM Integration</span>
            </div>
          </div>

          <div className="landing-app-body">
            <div className="landing-app-topbar">
              <div>
                <strong>{current.heading}</strong>
                <span>{current.caption}</span>
              </div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => onOpenView(current.viewTarget)}
              >
                Open {current.label.toLowerCase()}
                <ArrowRight size={13} aria-hidden="true" />
              </button>
            </div>

            {activeTab === "dashboard" && (
              <div className="landing-preview-panel-grid">
                <div className="landing-mini-deck">
                  <div className="landing-mini-deck-main">
                    <span>3-month modelled revenue</span>
                    <strong className="tabular">{formatCompactUsd(sampleModel.totalProjected)}</strong>
                    <small>Linear Regression over {sampleModel.historical.length} months of closed deals</small>
                  </div>
                  <div className="landing-mini-deck-cols">
                    <div>
                      <span>Closed revenue</span>
                      <strong className="tabular">{formatCompactUsd(sampleModel.totalClosed)}</strong>
                    </div>
                    <div>
                      <span>Sample deals</span>
                      <strong className="tabular">{sampleModel.dealCount}</strong>
                    </div>
                    <div>
                      <span>Sample accounts</span>
                      <strong className="tabular">6</strong>
                    </div>
                  </div>
                </div>

                <div className="landing-mini-table">
                  <div className="landing-mini-table-head">
                    <span>Account</span>
                    <span>Stage</span>
                    <span>Score</span>
                  </div>
                  <div className="landing-mini-table-row">
                    <span>Meridian Health Group</span>
                    <span><i className="stage-badge stage-proposal">Proposal</i></span>
                    <strong className="tabular">84/100</strong>
                  </div>
                  <div className="landing-mini-table-row">
                    <span>NovaTech Solutions</span>
                    <span><i className="stage-badge stage-qualified">Qualified</i></span>
                    <strong className="tabular">86/100</strong>
                  </div>
                  <div className="landing-mini-table-row">
                    <span>Polaris Manufacturing</span>
                    <span><i className="stage-badge stage-qualified">Qualified</i></span>
                    <strong className="tabular">68/100</strong>
                  </div>
                </div>
              </div>
            )}

            {activeTab === "workbench" && (
              <div className="landing-preview-panel-grid">
                <div className="landing-mini-brief">
                  <strong>Company intelligence brief</strong>
                  <p>
                    NovaTech Solutions builds workflow automation for mid-market
                    engineering teams on Python, React, AWS, and PostgreSQL.
                  </p>
                  <div className="landing-mini-list">
                    <span>Need: Unified data pipeline integration layer</span>
                    <span>Opportunity: Annual platform seat expansion</span>
                  </div>
                </div>
                <div className="landing-mini-brief">
                  <strong>Drafted outreach (consultative)</strong>
                  <p className="landing-mini-email-subj">
                    Subject: Simplifying NovaTech&apos;s pipeline orchestration
                  </p>
                  <p>
                    Hi Arjun — noticed NovaTech is scaling its Kubernetes and
                    PostgreSQL stack. Sharing a two-step telemetry rollout plan
                    for your Q1 review.
                  </p>
                </div>
              </div>
            )}

            {activeTab === "conversations" && (
              <div className="landing-preview-panel-grid">
                <div className="landing-mini-brief">
                  <strong>Uploaded transcript: Meridian discovery call</strong>
                  <p>
                    Audio parsed (.m4a · 18m 40s). Stakeholders confirmed HIPAA
                    scheduling requirements and HL7 FHIR readiness checks.
                  </p>
                </div>
                <div className="landing-mini-brief">
                  <strong>Extracted action items</strong>
                  <div className="landing-mini-list">
                    <span>1. Share SOC 2 &amp; HIPAA architecture appendix</span>
                    <span>2. Confirm outpatient clinic seat count with Dr. Chen</span>
                    <span>3. Schedule technical security review for Thursday</span>
                  </div>
                </div>
              </div>
            )}

            {activeTab === "analyst" && (
              <div className="landing-preview-panel-grid">
                <div className="landing-mini-brief">
                  <strong>Prompt: Which qualified accounts need attention this week?</strong>
                  <p>
                    Based on scored leads, Meridian Health Group (Proposal, 84/100)
                    and NovaTech Solutions (Qualified, 86/100) carry the strongest
                    near-term close signal.
                  </p>
                </div>
                <div className="landing-mini-brief">
                  <strong>Grounded citations</strong>
                  <div className="landing-mini-list">
                    <span>Lead #3 · Meridian Health Group (Proposal)</span>
                    <span>Lead #1 · NovaTech Solutions (Qualified)</span>
                    <span>Revenue model · Linear Regression (3M window)</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

