import { memo, useState, type CSSProperties } from "react";
import {
  LEAD_STATUSES,
  type Lead,
  type LeadIntelligenceBundle,
} from "../types/sales";

interface PipelineForecastChartProps {
  leads: Lead[];
  intelligence: Record<number, LeadIntelligenceBundle>;
  activeStageFilter: string;
  onSelectStage: (stage: string) => void;
  onOpenLead: (leadId: number) => void;
}

const STAGE_COLOR: Record<string, string> = {
  New: "var(--border-strong)",
  Contacted: "var(--ink-muted)",
  Qualified: "var(--ink-secondary)",
  Proposal: "var(--ink-primary)",
  Won: "var(--signal-positive)",
  Lost: "var(--signal-critical)",
};

export const PipelineForecastChart = memo(function PipelineForecastChart({
  leads,
  intelligence,
  activeStageFilter,
  onSelectStage,
  onOpenLead,
}: PipelineForecastChartProps) {
  const [hoveredLeadId, setHoveredLeadId] = useState<number | null>(null);

  const stageRows = LEAD_STATUSES.map((stage) => {
    const group = leads.filter((l) => l.status === stage);
    const probs = group
      .map((l) => intelligence[l.id]?.score?.conversation_probability)
      .filter((v): v is number => typeof v === "number");
    const avgProb =
      probs.length > 0
        ? probs.reduce((acc, v) => acc + v, 0) / probs.length
        : null;
    return {
      stage,
      count: group.length,
      avgProb,
      color: STAGE_COLOR[stage] ?? "var(--signal-neutral)",
    };
  });

  const maxStageCount = Math.max(1, ...stageRows.map((r) => r.count));

  // Build points for the Calibration Matrix (X = heuristic total_score or qualification_score, Y = ML conversion probability)
  const plottedPoints = leads
    .map((lead) => {
      const intel = intelligence[lead.id];
      const score = intel?.score;
      const analysis = intel?.analysis;
      if (!score && !analysis) return null;
      const xScore = score?.total_score ?? analysis?.qualification_score ?? 0;
      const yProb =
        score?.conversation_probability ??
        Math.round((analysis?.qualification_score ?? 50) * 0.72);
      const isMlBacked = typeof score?.conversation_probability === "number";
      return {
        lead,
        xScore,
        yProb,
        isMlBacked,
        color: STAGE_COLOR[lead.status] ?? "var(--signal-neutral)",
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  const hoveredPoint =
    plottedPoints.find((p) => p.lead.id === hoveredLeadId) ?? null;

  const plotLeft = 48;
  const plotRight = 540;
  const plotTop = 20;
  const plotBottom = 186;
  const plotW = plotRight - plotLeft;
  const plotH = plotBottom - plotTop;

  const mapX = (val: number) =>
    plotLeft + (Math.max(0, Math.min(100, val)) / 100) * plotW;
  const mapY = (val: number) =>
    plotBottom - (Math.max(0, Math.min(100, val)) / 100) * plotH;

  return (
    <div className="forecast-chart-layout">
      {/* Left: Stage Distribution Funnel Bars */}
      <div className="forecast-stage-col">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontSize: "var(--text-xs)",
            fontWeight: 600,
            color: "var(--ink-muted)",
          }}
        >
          <span>Stage distribution</span>
          <span>Click to filter</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {stageRows.map((row) => {
            const isSelected = activeStageFilter === row.stage;
            const barWidth = Math.max(
              row.count > 0 ? 12 : 0,
              Math.round((row.count / maxStageCount) * 100)
            );
            return (
              <button
                key={row.stage}
                type="button"
                className={`talmo-stage-row ${isSelected ? "is-selected" : ""}`}
                aria-pressed={isSelected}
                onClick={() =>
                  onSelectStage(isSelected ? "All" : row.stage)
                }
              >
                <div className="talmo-stage-row-inner">
                  <div
                    style={{
                      display: "flex",
                      alignItems: "baseline",
                      justifyContent: "space-between",
                      fontSize: "var(--text-xs)",
                    }}
                  >
                    <span style={{ fontWeight: 600, color: "var(--ink-primary)" }}>
                      {row.stage}
                    </span>
                    <span className="tabular" style={{ color: "var(--ink-secondary)" }}>
                      {row.count}
                      {row.avgProb !== null ? ` · ${row.avgProb.toFixed(0)}%` : ""}
                    </span>
                  </div>
                  <div className="talmo-stage-bar-track" aria-hidden="true">
                    {barWidth > 0 && (
                      <div
                        className="talmo-stage-bar-fill"
                        style={{
                          width: `${barWidth}%`,
                          backgroundColor: row.color,
                        }}
                      />
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right: SVG Probability Calibration & Deal Matrix */}
      <div style={{ position: "relative", minWidth: 0 }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 6,
            fontSize: "var(--text-xs)",
            color: "var(--ink-muted)",
            flexWrap: "wrap",
            gap: 8,
          }}
        >
          <span>Score vs. RandomForest conversion probability</span>
          <span style={{ display: "inline-flex", gap: 12 }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
              <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                <circle cx="5" cy="5" r="4" fill="var(--chart-forecast)" />
              </svg>
              ML scored
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
              <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                <circle cx="5" cy="5" r="3.5" fill="var(--bg-surface)" stroke="var(--ink-muted)" strokeWidth="1.5" />
              </svg>
              AI intel only
            </span>
          </span>
        </div>

        <svg
          width="100%"
          viewBox="0 0 564 218"
          role="img"
          aria-label="Scatter plot comparing lead heuristic qualification score against RandomForest conversion probability"
          style={{ display: "block", overflow: "visible" }}
        >
          {/* High-priority quadrant wash */}
          <rect
            x={mapX(80)}
            y={mapY(100)}
            width={mapX(100) - mapX(80)}
            height={mapY(70) - mapY(100)}
            fill="var(--bg-surface-subtle)"
            stroke="var(--border-hairline)"
            strokeWidth="1"
          />

          {/* Gridlines */}
          {[0, 25, 50, 75, 100].map((val) => (
            <g key={`y-${val}`}>
              <line
                x1={plotLeft}
                y1={mapY(val)}
                x2={plotRight}
                y2={mapY(val)}
                stroke={val === 50 ? "var(--border-strong)" : "var(--chart-grid)"}
                strokeDasharray={val === 50 ? "3 3" : undefined}
                strokeWidth="1"
              />
              <text
                x={plotLeft - 8}
                y={mapY(val) + 3.5}
                textAnchor="end"
                fontSize="10"
                fill="var(--chart-axis)"
                style={{ fontVariantNumeric: "tabular-nums" }}
              >
                {val}%
              </text>
            </g>
          ))}

          {[0, 25, 50, 80, 100].map((val) => (
            <g key={`x-${val}`}>
              <line
                x1={mapX(val)}
                y1={plotTop}
                x2={mapX(val)}
                y2={plotBottom}
                stroke={val === 80 ? "var(--border-strong)" : "var(--chart-grid)"}
                strokeDasharray={val === 80 ? "4 3" : undefined}
                strokeWidth="1"
              />
              <text
                x={mapX(val)}
                y={plotBottom + 15}
                textAnchor="middle"
                fontSize="10"
                fill="var(--chart-axis)"
                style={{ fontVariantNumeric: "tabular-nums" }}
              >
                {val}
              </text>
            </g>
          ))}

          {/* Axis Baseline */}
          <line
            x1={plotLeft}
            y1={plotBottom}
            x2={plotRight}
            y2={plotBottom}
            stroke="var(--border-strong)"
            strokeWidth="1.2"
          />
          <line
            x1={plotLeft}
            y1={plotTop}
            x2={plotLeft}
            y2={plotBottom}
            stroke="var(--border-strong)"
            strokeWidth="1.2"
          />

          <text
            x={mapX(90)}
            y={plotTop + 13}
            textAnchor="middle"
            fontSize="9.5"
            fontWeight="600"
            fill="var(--ink-secondary)"
          >
            Priority zone
          </text>

          <text
            x={(plotLeft + plotRight) / 2}
            y={214}
            textAnchor="middle"
            fontSize="10.5"
            fontWeight="600"
            fill="var(--chart-axis)"
          >
            Weighted Lead Score (0–100)
          </text>

          {/* Plotted prospect nodes */}
          {plottedPoints.map((pt, idx) => {
            const cx = mapX(pt.xScore);
            const cy = mapY(pt.yProb);
            const isHovered = hoveredLeadId === pt.lead.id;
            const dotStyle = {
              "--dot-delay": `${Math.min(idx, 12) * 24}ms`,
            } as CSSProperties;
            return (
              <g
                key={pt.lead.id}
                role="button"
                tabIndex={0}
                aria-label={`${pt.lead.company_name}: score ${pt.xScore}, probability ${pt.yProb.toFixed(0)}%. Click to open workbench.`}
                style={{ cursor: "pointer" }}
                onMouseEnter={() => setHoveredLeadId(pt.lead.id)}
                onMouseLeave={() => setHoveredLeadId(null)}
                onFocus={() => setHoveredLeadId(pt.lead.id)}
                onBlur={() => setHoveredLeadId(null)}
                onClick={() => onOpenLead(pt.lead.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onOpenLead(pt.lead.id);
                  }
                }}
              >
                {isHovered && (
                  <>
                    <line
                      x1={cx}
                      y1={plotTop}
                      x2={cx}
                      y2={plotBottom}
                      stroke="var(--chart-forecast)"
                      strokeDasharray="2 2"
                      strokeWidth="1"
                    />
                    <line
                      x1={plotLeft}
                      y1={cy}
                      x2={plotRight}
                      y2={cy}
                      stroke="var(--chart-forecast)"
                      strokeDasharray="2 2"
                      strokeWidth="1"
                    />
                    <circle
                      cx={cx}
                      cy={cy}
                      r={13}
                      fill="none"
                      stroke={pt.color}
                      strokeWidth="1.3"
                      opacity="0.35"
                    />
                  </>
                )}
                <circle
                  cx={cx}
                  cy={cy}
                  r={isHovered ? 8.5 : 6.5}
                  className="talmo-chart-dot talmo-scatter-circle"
                  style={dotStyle}
                  fill={pt.isMlBacked ? pt.color : "var(--bg-surface)"}
                  stroke={pt.isMlBacked ? "var(--bg-surface)" : pt.color}
                  strokeWidth={pt.isMlBacked ? 2 : 2.2}
                />
              </g>
            );
          })}

          {plottedPoints.length === 0 && (
            <text
              x={(plotLeft + plotRight) / 2}
              y={(plotTop + plotBottom) / 2}
              textAnchor="middle"
              fontSize="12"
              fill="var(--chart-axis)"
            >
              Score or analyze any lead below to plot its forecast position
            </text>
          )}
        </svg>

        {hoveredPoint && (
          <div
            className="talmo-chart-tooltip"
            style={{
              position: "absolute",
              right: 8,
              top: 28,
              background: "var(--chart-tooltip-bg)",
              color: "var(--chart-tooltip-fg)",
              border: "1px solid var(--border-strong)",
              padding: "8px 11px",
              borderRadius: "var(--radius-md)",
              fontSize: "var(--text-xs)",
              pointerEvents: "none",
              boxShadow: "var(--shadow-popover)",
              maxWidth: 230,
            }}
          >
            <div style={{ fontWeight: 700 }}>{hoveredPoint.lead.company_name}</div>
            <div style={{ opacity: 0.78, marginTop: 2 }}>
              Stage: {hoveredPoint.lead.status}
            </div>
            <div className="tabular" style={{ marginTop: 4 }}>
              Score: {hoveredPoint.xScore}/100 ·{" "}
              {hoveredPoint.isMlBacked
                ? `ML Prob: ${hoveredPoint.yProb.toFixed(1)}%`
                : `Intel Est: ${hoveredPoint.yProb}%`}
            </div>
          </div>
        )}
      </div>
    </div>
  );
});
