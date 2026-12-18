import { ArrowRight } from "lucide-react";
import { useState } from "react";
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

const STAGE_SEGMENT_TONE: Record<string, string> = {
  New: "var(--border-strong)",
  Contacted: "var(--ink-muted)",
  Qualified: "var(--ink-secondary)",
  Proposal: "var(--ink-primary)",
  Won: "var(--signal-positive)",
  Lost: "var(--bg-surface-active)",
};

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
  const stageBreakdown = LEAD_STATUSES.map((stage) => {
    const count = leads.filter((l) => l.status === stage).length;
    const share = totalLeadsCount > 0 ? (count / totalLeadsCount) * 100 : 0;
    return {
      stage,
      count,
      share,
      tone: STAGE_SEGMENT_TONE[stage] ?? "var(--signal-neutral)",
    };
  });

  const advancedCount = leads.filter(
    (l) => l.status === "Qualified" || l.status === "Proposal" || l.status === "Won"
  ).length;
  const weightedMomentum =
    totalLeadsCount > 0 ? Math.round((advancedCount / totalLeadsCount) * 100) : 0;
  const animatedMomentum = useAnimatedNumber(weightedMomentum, 520) ?? 0;

  const briefCoverage =
    totalMatching > 0 ? Math.round((analyzedCount / totalMatching) * 100) : 0;
  const mlCoverage =
    totalMatching > 0 ? Math.round((scoredCount / totalMatching) * 100) : 0;
  const highPriorityShare =
    totalMatching > 0 ? Math.round((highPriorityCount / totalMatching) * 100) : 0;

  const activeStageMeta = hoveredStage
    ? stageBreakdown.find((s) => s.stage === hoveredStage)
    : activeStageFilter !== "All"
      ? stageBreakdown.find((s) => s.stage === activeStageFilter)
      : null;

  return (
    <Card className="talmo-progress-card" aria-label="Pipeline composition and data readiness">
      <CardHeader className="talmo-card-header">
        <div>
          <CardTitle>Pipeline composition</CardTitle>
          <CardDescription>
            {activeStageMeta
              ? `${activeStageMeta.stage}: ${activeStageMeta.count} accounts (${activeStageMeta.share.toFixed(0)}%)`
              : `${activeCount} active · ${wonCount} won across ${totalLeadsCount} prospects`}
          </CardDescription>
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
        <div className="talmo-momentum-row">
          <div className="talmo-momentum-stat">
            <span className="talmo-momentum-value tabular">
              {Math.round(animatedMomentum)}%
            </span>
            <span className="talmo-momentum-caption">
              Accounts beyond qualification
            </span>
          </div>
        </div>

        {/* Multi-segment interactive stage progress bar */}
        <div
          className="talmo-segmented-bar"
          role="group"
          aria-label="Filter pipeline by stage segment"
        >
          {totalLeadsCount === 0 ? (
            <div className="talmo-segmented-empty" />
          ) : (
            stageBreakdown.map((item) => {
              if (item.count === 0) return null;
              const isSelected = activeStageFilter === item.stage;
              const isDimmed =
                activeStageFilter !== "All" && activeStageFilter !== item.stage;
              return (
                <button
                  key={item.stage}
                  type="button"
                  className={`talmo-segment ${isSelected ? "is-selected" : ""} ${
                    isDimmed ? "is-dimmed" : ""
                  }`}
                  style={{
                    width: `${item.share}%`,
                    backgroundColor: item.tone,
                  }}
                  aria-label={`Filter by ${item.stage}: ${item.count} accounts`}
                  aria-pressed={isSelected}
                  onMouseEnter={() => setHoveredStage(item.stage)}
                  onMouseLeave={() => setHoveredStage(null)}
                  onClick={() =>
                    onSelectStage(isSelected ? "All" : item.stage)
                  }
                />
              );
            })
          )}
        </div>

        {/* Stage legend chips */}
        <div className="talmo-stage-legend">
          {stageBreakdown.map((item) => {
            const isSelected = activeStageFilter === item.stage;
            return (
              <button
                key={item.stage}
                type="button"
                className={`talmo-legend-chip ${isSelected ? "is-selected" : ""}`}
                onMouseEnter={() => setHoveredStage(item.stage)}
                onMouseLeave={() => setHoveredStage(null)}
                onClick={() => onSelectStage(isSelected ? "All" : item.stage)}
              >
                <span
                  className="talmo-legend-dot"
                  style={{ backgroundColor: item.tone }}
                  aria-hidden="true"
                />
                <span>{item.stage}</span>
                <span className="talmo-legend-count tabular">{item.count}</span>
              </button>
            );
          })}
        </div>

        {/* Readiness tracks */}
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
                  backgroundColor: "var(--ink-primary)",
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
                  backgroundColor: "var(--ink-secondary)",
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
                  backgroundColor: "var(--signal-positive)",
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}
