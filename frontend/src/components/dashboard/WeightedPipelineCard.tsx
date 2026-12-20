import { ArrowRight } from "lucide-react";
import { useMemo, useState } from "react";
import {
  EChartsPieChart,
  type ChartConfig,
} from "@/components/evilcharts/charts/echarts-pie-chart";
import { useAnimatedNumber } from "../../hooks/useAnimatedNumber";
import { LEAD_STATUSES, type Lead } from "../../types/sales";
import { Card, CardDescription, CardHeader, CardTitle } from "../ui/Card";

interface WeightedPipelineCardProps {
  leads: Lead[];
  activeStageFilter: string;
  totalMatching: number;
  activeCount: number;
  wonCount: number;
  scoredCount: number;
  analyzedCount: number;
  highPriorityCount: number;
  meanScore: number | null;
  onSelectStage: (stage: string) => void;
  onOpenStageBoard: () => void;
}

type PipelineStageSlice = {
  stage: string;
  count: number;
  share: number;
  dotTone: string;
};

const PIPELINE_STAGE_CONFIG: ChartConfig = {
  New: {
    label: "New",
    colors: {
      light: ["#7E91A4", "#9FB0C0"],
      dark: ["#5B7687", "#344C5C"],
    },
  },
  Contacted: {
    label: "Contacted",
    colors: {
      light: ["#28334A", "#4A5C75"],
      dark: ["#94B8CD", "#4A728A"],
    },
  },
  Qualified: {
    label: "Qualified",
    colors: {
      light: ["#1E6B8A", "#3891B3"],
      dark: ["#38BDF8", "#0284C7"],
    },
  },
  Proposal: {
    label: "Proposal",
    colors: {
      light: ["#F26B1D", "#F9904E"],
      dark: ["#FB7D2E", "#C2410C"],
    },
  },
  Won: {
    label: "Won",
    colors: {
      light: ["#0F766E", "#1C9B91"],
      dark: ["#2DD4BF", "#0D9488"],
    },
  },
  Lost: {
    label: "Lost",
    colors: {
      light: ["#BE3A2B", "#DA5F50"],
      dark: ["#F87171", "#B91C1C"],
    },
  },
};

const STAGE_DOT_TONE: Record<string, string> = {
  New: "var(--stage-new-dot)",
  Contacted: "var(--stage-contacted-dot)",
  Qualified: "var(--stage-qualified-dot)",
  Proposal: "var(--stage-proposal-dot)",
  Won: "var(--stage-won-dot)",
  Lost: "var(--stage-lost-dot)",
};

function clampPct(value: number): number {
  return Math.min(100, Math.max(0, value));
}

export function WeightedPipelineCard({
  leads,
  activeStageFilter,
  totalMatching,
  activeCount,
  wonCount,
  scoredCount,
  analyzedCount,
  highPriorityCount,
  meanScore,
  onSelectStage,
  onOpenStageBoard,
}: WeightedPipelineCardProps) {
  const [hoveredStage, setHoveredStage] = useState<string | null>(null);

  const totalLeadsCount = leads.length;

  const stageBreakdown = useMemo<PipelineStageSlice[]>(
    () =>
      LEAD_STATUSES.map((stage) => {
        const count = leads.filter((l) => l.status === stage).length;
        const share = totalLeadsCount > 0 ? (count / totalLeadsCount) * 100 : 0;
        return {
          stage,
          count,
          share,
          dotTone: STAGE_DOT_TONE[stage] ?? "var(--signal-neutral)",
        };
      }),
    [leads, totalLeadsCount]
  );

  const activeSlices = useMemo(
    () => stageBreakdown.filter((item) => item.count > 0),
    [stageBreakdown]
  );

  const advancedCount = useMemo(
    () =>
      leads.filter(
        (l) =>
          l.status === "Qualified" ||
          l.status === "Proposal" ||
          l.status === "Won"
      ).length,
    [leads]
  );

  const weightedMomentum =
    totalLeadsCount > 0 ? Math.round((advancedCount / totalLeadsCount) * 100) : 0;
  const animatedMomentum = useAnimatedNumber(weightedMomentum, 520) ?? 0;

  const briefCoverage =
    totalMatching > 0 ? clampPct(Math.round((analyzedCount / totalMatching) * 100)) : 0;
  const mlCoverage =
    totalMatching > 0 ? clampPct(Math.round((scoredCount / totalMatching) * 100)) : 0;
  const highPriorityShare =
    totalMatching > 0
      ? clampPct(Math.round((highPriorityCount / totalMatching) * 100))
      : 0;

  const activeStageMeta = hoveredStage
    ? stageBreakdown.find((s) => s.stage === hoveredStage) ?? null
    : activeStageFilter !== "All"
      ? stageBreakdown.find((s) => s.stage === activeStageFilter) ?? null
      : null;

  const isScoped = totalMatching !== totalLeadsCount;
  const headerDescription = activeStageMeta
    ? `${activeStageMeta.stage}: ${activeStageMeta.count} account${
        activeStageMeta.count === 1 ? "" : "s"
      } (${activeStageMeta.share.toFixed(0)}%)`
    : isScoped
      ? `${activeCount} active · ${wonCount} won in ${totalMatching} matching (${totalLeadsCount} total)`
      : `${activeCount} active · ${wonCount} won across ${totalLeadsCount} prospects`;

  return (
    <Card
      className="talmo-progress-card"
      aria-label="Pipeline composition and data readiness"
    >
      <CardHeader className="talmo-card-header">
        <div>
          <CardTitle>Pipeline composition</CardTitle>
          <CardDescription>{headerDescription}</CardDescription>
        </div>

        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={onOpenStageBoard}
        >
          View stages
          <ArrowRight size={13} aria-hidden="true" />
        </button>
      </CardHeader>

      <div className="talmo-progress-body">
        {totalLeadsCount === 0 || activeSlices.length === 0 ? (
          <div
            className="flex h-[220px] w-full flex-col items-center justify-center rounded-lg border border-dashed px-4 text-center"
            style={{
              borderColor: "var(--border-hairline)",
              backgroundColor: "var(--bg-surface-subtle)",
            }}
          >
            <div
              className="flex h-28 w-28 flex-col items-center justify-center rounded-full border-4 border-dashed"
              style={{ borderColor: "var(--border-strong)" }}
            >
              <span
                className="tabular-nums text-xl font-bold"
                style={{ color: "var(--ink-primary)" }}
              >
                0%
              </span>
              <span
                className="text-[11px] font-medium"
                style={{ color: "var(--ink-muted)" }}
              >
                beyond qual.
              </span>
            </div>
            <span
              className="mt-2.5 text-xs"
              style={{ color: "var(--ink-secondary)" }}
            >
              Add prospects to view pipeline stage distribution
            </span>
          </div>
        ) : (
          <div className="relative h-[220px] w-full">
            <EChartsPieChart
              data={activeSlices}
              config={PIPELINE_STAGE_CONFIG}
              dataKey="count"
              nameKey="stage"
              selectedSector={
                activeStageFilter === "All" ? null : activeStageFilter
              }
              onSelectionChange={(sel) =>
                onSelectStage(sel ? sel.dataKey : "All")
              }
              className="h-[220px] w-full"
            >
              <EChartsPieChart.Pie
                innerRadius="62%"
                outerRadius="88%"
                cornerRadius={8}
                paddingAngle={5}
                isClickable
              />
              <EChartsPieChart.Tooltip
                variant="frosted-glass"
                roundness="lg"
                valueFormatter={(val) =>
                  `${val} account${val === 1 ? "" : "s"}`
                }
              />
            </EChartsPieChart>

            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
              {activeStageMeta ? (
                <>
                  <span
                    className="tabular-nums font-bold leading-none tracking-tight"
                    style={{
                      fontSize: "var(--text-2xl)",
                      color: "var(--ink-primary)",
                    }}
                  >
                    {activeStageMeta.count}
                  </span>
                  <span
                    className="mt-1 font-semibold leading-tight"
                    style={{
                      fontSize: "var(--text-xs)",
                      color: "var(--ink-muted)",
                    }}
                  >
                    {activeStageMeta.stage}
                  </span>
                </>
              ) : (
                <>
                  <span
                    className="tabular-nums font-bold leading-none tracking-tight"
                    style={{
                      fontSize: "var(--text-2xl)",
                      color: "var(--ink-primary)",
                    }}
                  >
                    {Math.round(animatedMomentum)}%
                  </span>
                  <span
                    className="mt-1 font-semibold leading-tight"
                    style={{
                      fontSize: "var(--text-xs)",
                      color: "var(--ink-muted)",
                    }}
                  >
                    beyond qual.
                  </span>
                </>
              )}
            </div>
          </div>
        )}

        <div
          className="talmo-stage-legend"
          role="group"
          aria-label="Filter pipeline by stage"
        >
          {stageBreakdown.map((item) => {
            const isSelected = activeStageFilter === item.stage;
            return (
              <button
                key={item.stage}
                type="button"
                className={`talmo-legend-chip ${isSelected ? "is-selected" : ""}`}
                aria-pressed={isSelected}
                onMouseEnter={() => setHoveredStage(item.stage)}
                onMouseLeave={() => setHoveredStage(null)}
                onClick={() => onSelectStage(isSelected ? "All" : item.stage)}
              >
                <span
                  className="talmo-legend-dot"
                  style={{ backgroundColor: item.dotTone }}
                  aria-hidden="true"
                />
                <span>{item.stage}</span>
                <span className="talmo-legend-count tabular">{item.count}</span>
              </button>
            );
          })}
        </div>

        <div className="talmo-readiness-tracks">
          <div className="talmo-track-row">
            <div className="talmo-track-meta">
              <span>AI intelligence coverage</span>
              <span className="tabular mono">
                {analyzedCount}/{totalMatching} ({briefCoverage}%)
              </span>
            </div>
            <div className="talmo-track-rail" aria-hidden="true">
              <div
                className="talmo-track-fill"
                style={{
                  width: `${briefCoverage}%`,
                  background: "linear-gradient(90deg, var(--signal-info) 0%, var(--stage-contacted-dot) 100%)",
                }}
              />
            </div>
          </div>

          <div className="talmo-track-row">
            <div className="talmo-track-meta">
              <span>ML conversion scoring</span>
              <span className="tabular mono">
                {scoredCount}/{totalMatching} ({mlCoverage}%)
              </span>
            </div>
            <div className="talmo-track-rail" aria-hidden="true">
              <div
                className="talmo-track-fill"
                style={{
                  width: `${mlCoverage}%`,
                  background: "linear-gradient(90deg, #0E7490 0%, var(--signal-info) 100%)",
                }}
              />
            </div>
          </div>

          <div className="talmo-track-row">
            <div className="talmo-track-meta">
              <span>
                High-priority queue (≥ 80)
                {meanScore !== null ? ` · avg ${meanScore.toFixed(0)}/100` : ""}
              </span>
              <span className="tabular mono">
                {highPriorityCount} ({highPriorityShare}%)
              </span>
            </div>
            <div className="talmo-track-rail" aria-hidden="true">
              <div
                className="talmo-track-fill"
                style={{
                  width: `${highPriorityShare}%`,
                  background: "linear-gradient(90deg, #0F766E 0%, var(--signal-positive) 100%)",
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}
