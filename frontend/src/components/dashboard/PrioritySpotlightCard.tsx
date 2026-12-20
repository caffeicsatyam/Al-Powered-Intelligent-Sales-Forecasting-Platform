import { useEffect, useMemo, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Plus, Sparkles } from "lucide-react";
import type { Lead, LeadIntelligenceBundle } from "../../types/sales";
import { EChartsRadialChart, type ChartConfig } from "../evilcharts/charts/echarts-radial-chart";
import { Card, CardDescription, CardHeader, CardTitle } from "../ui/Card";

interface PrioritySpotlightCardProps {
  leads: Lead[];
  totalLeadsCount: number;
  intelligence: Record<number, LeadIntelligenceBundle>;
  analyzingLeadIds: Record<number, boolean>;
  onOpenLead: (leadId: number) => void;
  onRunQuickAnalysis: (leadId: number) => Promise<void>;
  onOpenCreateDrawer: () => void;
  onResetFilters: () => void;
}

interface SpotlightEntry {
  lead: Lead;
  intel: LeadIntelligenceBundle | undefined;
  probability: number | null;
  heuristicScore: number | null;
  nextMove: string;
  needsBrief: boolean;
}

function getInitials(name: string): string {
  const words = name.trim().split(/\s+/);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

function stageClass(status: string): string {
  return `stage-badge stage-${status.toLowerCase().replace(/\s+/g, "-")}`;
}

const GAUGE_CHART_CONFIG = {
  high: {
    label: "High readiness",
    colors: { light: ["#0F766E", "#1E9E93"], dark: ["#2DD4BF", "#0D9488"] },
  },
  medium: {
    label: "Moderate readiness",
    colors: { light: ["#F26B1D", "#F9904E"], dark: ["#FB7D2E", "#C2410C"] },
  },
  low: {
    label: "Early readiness",
    colors: { light: ["#BE3A2B", "#DA5F50"], dark: ["#F87171", "#B91C1C"] },
  },
} satisfies ChartConfig;

export function PrioritySpotlightCard({
  leads,
  totalLeadsCount,
  intelligence,
  analyzingLeadIds,
  onOpenLead,
  onRunQuickAnalysis,
  onOpenCreateDrawer,
  onResetFilters,
}: PrioritySpotlightCardProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [slideDirection, setSlideDirection] = useState<"next" | "prev">("next");

  const queue = useMemo<SpotlightEntry[]>(() => {
    const active = leads.filter((l) => l.status !== "Lost" && l.status !== "Won");
    const pool = active.length > 0 ? active : leads;

    return [...pool]
      .sort((a, b) => {
        const ia = intelligence[a.id];
        const ib = intelligence[b.id];
        const scoreA =
          (ia?.score?.conversation_probability ?? -1) * 1.5 +
          (ia?.score?.total_score ?? ia?.analysis?.qualification_score ?? 0);
        const scoreB =
          (ib?.score?.conversation_probability ?? -1) * 1.5 +
          (ib?.score?.total_score ?? ib?.analysis?.qualification_score ?? 0);
        return scoreB - scoreA;
      })
      .slice(0, 6)
      .map((lead) => {
        const intel = intelligence[lead.id];
        const probability =
          typeof intel?.score?.conversation_probability === "number"
            ? intel.score.conversation_probability
            : null;
        const heuristicScore =
          intel?.score?.total_score ?? intel?.analysis?.qualification_score ?? null;
        const nextMove =
          intel?.recommendation?.next_action ||
          intel?.analysis?.recommended_action ||
          (intel?.analysis
            ? "Score 5 conversion factors in Workbench to unlock ML probability."
            : "Generate an AI company intelligence brief to qualify this prospect.");

        return {
          lead,
          intel,
          probability,
          heuristicScore,
          nextMove,
          needsBrief: !intel?.analysis,
        };
      });
  }, [leads, intelligence]);

  useEffect(() => {
    if (activeIndex >= queue.length && queue.length > 0) {
      setActiveIndex(0);
    }
  }, [activeIndex, queue.length]);

  const current = queue[activeIndex] ?? null;
  const rawPercent =
    current?.probability ??
    (current?.heuristicScore !== null && current?.heuristicScore !== undefined
      ? current.heuristicScore
      : 0);
  const gaugePercent = Math.max(0, Math.min(100, rawPercent));
  const hasScore =
    current !== null &&
    (current.probability !== null || current.heuristicScore !== null);
  const tier =
    gaugePercent >= 75 ? "high" : gaugePercent >= 40 ? "medium" : "low";
  const gaugeData = useMemo(
    () => [{ tier, value: hasScore ? gaugePercent : 0 }],
    [tier, hasScore, gaugePercent]
  );

  const handleStep = (dir: "prev" | "next") => {
    if (queue.length <= 1) return;
    setSlideDirection(dir);
    setActiveIndex((prev) =>
      dir === "next"
        ? (prev + 1) % queue.length
        : (prev - 1 + queue.length) % queue.length
    );
  };

  return (
    <Card className="talmo-spotlight-card" aria-label="Priority account review">
      <CardHeader className="talmo-card-header">
        <div>
          <CardTitle>Priority account</CardTitle>
          <CardDescription>
            {queue.length > 0
              ? `${activeIndex + 1} of ${queue.length} accounts needing review`
              : "No accounts need review"}
          </CardDescription>
        </div>

        {queue.length > 1 && (
          <div className="talmo-stepper" role="group" aria-label="Cycle priority prospects">
            <button
              type="button"
              className="talmo-icon-btn"
              onClick={() => handleStep("prev")}
              aria-label="Previous priority prospect"
            >
              <ChevronLeft size={14} aria-hidden="true" />
            </button>
            <span className="talmo-stepper-count mono tabular">
              {activeIndex + 1}/{queue.length}
            </span>
            <button
              type="button"
              className="talmo-icon-btn"
              onClick={() => handleStep("next")}
              aria-label="Next priority prospect"
            >
              <ChevronRight size={14} aria-hidden="true" />
            </button>
          </div>
        )}
      </CardHeader>

      {!current ? (
        <div className="talmo-spotlight-empty">
          <p className="talmo-muted-copy">
            {totalLeadsCount > 0
              ? "No prospects match the active stage or search filter."
              : "Add your first prospect to activate priority focus recommendations."}
          </p>
          {totalLeadsCount > 0 ? (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={onResetFilters}
            >
              Reset filters
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={onOpenCreateDrawer}
            >
              <Plus size={14} aria-hidden="true" />
              Add prospect
            </button>
          )}
        </div>
      ) : (
        <div
          key={current.lead.id}
          className={`talmo-spotlight-body ${
            slideDirection === "next" ? "is-slide-next" : "is-slide-prev"
          }`}
        >
          <div className="talmo-spotlight-top">
            <div className="talmo-spotlight-identity">
              <span className="company-monogram talmo-monogram-lg">
                {getInitials(current.lead.company_name)}
              </span>
              <div style={{ minWidth: 0 }}>
                <div className="talmo-spotlight-title-row">
                  <button
                    type="button"
                    className="talmo-spotlight-name"
                    onClick={() => onOpenLead(current.lead.id)}
                  >
                    {current.lead.company_name}
                  </button>
                  <span className={stageClass(current.lead.status)}>
                    {current.lead.status}
                  </span>
                </div>
                <div className="talmo-spotlight-meta">
                  {current.lead.industry}
                  {current.lead.contact_person ? ` · ${current.lead.contact_person}` : ""}
                  {current.lead.location ? ` · ${current.lead.location}` : ""}
                </div>
              </div>
            </div>

            <div
              className="talmo-ring-wrap"
              style={{ width: 88, height: 88 }}
              title={
                current.probability !== null
                  ? "RandomForest conversion probability"
                  : current.heuristicScore !== null
                    ? "Qualification score"
                    : "Not yet scored"
              }
            >
              <EChartsRadialChart
                data={gaugeData}
                config={GAUGE_CHART_CONFIG}
                nameKey="tier"
                variant="full"
                max={100}
                innerRadius="72%"
                outerRadius="100%"
                className="h-[88px] w-[88px]"
              >
                <EChartsRadialChart.RadialBar
                  dataKey="value"
                  cornerRadius={6}
                  barSize={7}
                  showBackground
                />
              </EChartsRadialChart>
              <div className="talmo-ring-label" style={{ zIndex: 20 }}>
                <span className="talmo-ring-value tabular">
                  {hasScore ? `${Math.round(gaugePercent)}%` : "—"}
                </span>
                <span className="talmo-ring-caption">
                  {current.probability !== null ? "ML Prob" : "Qual"}
                </span>
              </div>
            </div>
          </div>

          <div className="talmo-next-move">
            <span className="talmo-next-move-label">Recommended action</span>
            <p className="talmo-next-move-text">{current.nextMove}</p>
          </div>

          <div className="talmo-spotlight-footer">
            <div className="talmo-queue-dots" role="tablist" aria-label="Priority prospects">
              {queue.map((entry, idx) => (
                <button
                  key={entry.lead.id}
                  type="button"
                  role="tab"
                  aria-selected={idx === activeIndex}
                  aria-label={`Focus ${entry.lead.company_name}`}
                  className={`talmo-queue-dot ${idx === activeIndex ? "is-active" : ""}`}
                  onClick={() => {
                    setSlideDirection(idx >= activeIndex ? "next" : "prev");
                    setActiveIndex(idx);
                  }}
                />
              ))}
            </div>

            <div className="talmo-spotlight-actions">
              {current.needsBrief && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={Boolean(analyzingLeadIds[current.lead.id])}
                  onClick={() => void onRunQuickAnalysis(current.lead.id).catch(() => {})}
                >
                  <Sparkles size={13} aria-hidden="true" />
                  {analyzingLeadIds[current.lead.id] ? "Analyzing..." : "Run AI Brief"}
                </button>
              )}
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => onOpenLead(current.lead.id)}
              >
                Open workbench
                <ArrowRight size={13} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}
