import { memo, useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { ScatterChart, type ScatterSeriesOption } from "echarts/charts";
import {
  GridComponent,
  MarkAreaComponent,
  MarkLineComponent,
  TooltipComponent,
  type GridComponentOption,
  type MarkAreaComponentOption,
  type MarkLineComponentOption,
  type TooltipComponentOption,
} from "echarts/components";
import * as echarts from "echarts/core";
import type { ComposeOption } from "echarts/core";
import { CanvasRenderer, SVGRenderer } from "echarts/renderers";
import { useReducedMotion } from "motion/react";
import {
  DEFAULT_ECHARTS_RENDERER,
  buildChartCss,
  getColorsCount,
  resolveColors,
  withAlpha,
  type ChartConfig,
  type ResolvedColors,
} from "@/components/evilcharts/ui/echarts-chart";
import {
  tooltipIndicatorHtml,
  tooltipRow,
  tooltipShell,
} from "@/components/evilcharts/ui/echarts-tooltip";
import {
  LEAD_STATUSES,
  type Lead,
  type LeadIntelligenceBundle,
} from "../types/sales";

echarts.use([
  ScatterChart,
  GridComponent,
  TooltipComponent,
  MarkAreaComponent,
  MarkLineComponent,
  CanvasRenderer,
  SVGRenderer,
]);

type EChartsInstance = ReturnType<typeof echarts.init>;
type EChartsOption = ComposeOption<
  | ScatterSeriesOption
  | GridComponentOption
  | TooltipComponentOption
  | MarkAreaComponentOption
  | MarkLineComponentOption
>;

interface PipelineForecastChartProps {
  leads: Lead[];
  intelligence: Record<number, LeadIntelligenceBundle>;
  activeStageFilter: string;
  onSelectStage: (stage: string) => void;
  onOpenLead: (leadId: number) => void;
}

interface PlottedLead {
  lead: Lead;
  stageKey: string;
  xScore: number;
  yProb: number;
  isMlBacked: boolean;
}

interface JitteredLead extends PlottedLead {
  plotX: number;
  plotY: number;
}

interface ScatterDatum {
  value: [number, number];
  leadId: number;
  companyName: string;
  stage: string;
  stageKey: string;
  xScore: number;
  yProb: number;
  isMlBacked: boolean;
  symbolSize: number;
  itemStyle: {
    color: string;
    borderColor: string;
    borderWidth: number;
    opacity: number;
  };
  emphasis: {
    scale: number;
    itemStyle: {
      opacity: number;
      borderWidth: number;
    };
  };
}

const STAGE_CONFIG: ChartConfig = {
  New: {
    label: "New",
    colors: { light: ["#7E91A4"], dark: ["#5B7687"] },
  },
  Contacted: {
    label: "Contacted",
    colors: { light: ["#28334A"], dark: ["#94B8CD"] },
  },
  Qualified: {
    label: "Qualified",
    colors: { light: ["#1E6B8A"], dark: ["#38BDF8"] },
  },
  Proposal: {
    label: "Proposal",
    colors: { light: ["#F26B1D"], dark: ["#FB7D2E"] },
  },
  Won: {
    label: "Won",
    colors: { light: ["#0F766E"], dark: ["#2DD4BF"] },
  },
  Lost: {
    label: "Lost",
    colors: { light: ["#BE3A2B"], dark: ["#F87171"] },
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

const STAGE_KEYS = [...LEAD_STATUSES];
const REVEAL_DURATION = 520;

export const PipelineForecastChart = memo(function PipelineForecastChart({
  leads,
  intelligence,
  activeStageFilter,
  onSelectStage,
  onOpenLead,
}: PipelineForecastChartProps) {
  const rawId = useId();
  const chartId = `chart-${rawId.replace(/:/g, "")}`;

  const [showEstimates, setShowEstimates] = useState(true);

  const containerRef = useRef<HTMLDivElement>(null);
  const mountRef = useRef<HTMLDivElement>(null);
  const echartsRef = useRef<EChartsInstance | null>(null);
  const shouldReduceMotion = useReducedMotion();

  const live = useRef<{
    resolved: ResolvedColors | null;
    hasRevealed: boolean;
    onOpenLead: (leadId: number) => void;
    repush: () => void;
  }>({
    resolved: null,
    hasRevealed: false,
    onOpenLead,
    repush: () => {},
  }).current;

  live.onOpenLead = onOpenLead;

  const rawPoints = useMemo<PlottedLead[]>(() => {
    return leads
      .map((lead) => {
        const intel = intelligence[lead.id];
        const score = intel?.score;
        const analysis = intel?.analysis;
        if (!score && !analysis) return null;
        const xScore = score?.total_score ?? analysis?.qualification_score ?? 0;
        const isMlBacked = typeof score?.conversation_probability === "number";
        const yProb = isMlBacked
          ? (score?.conversation_probability ?? 0)
          : Math.round((analysis?.qualification_score ?? 50) * 0.72);
        const stageKey = STAGE_CONFIG[lead.status] ? lead.status : "New";
        return {
          lead,
          stageKey,
          xScore,
          yProb,
          isMlBacked,
        };
      })
      .filter((item): item is PlottedLead => item !== null);
  }, [leads, intelligence]);

  const mlScoredCount = useMemo(
    () => rawPoints.filter((pt) => pt.isMlBacked).length,
    [rawPoints]
  );
  const aiEstimateCount = rawPoints.length - mlScoredCount;

  const modeFilteredPoints = useMemo(
    () =>
      showEstimates ? rawPoints : rawPoints.filter((pt) => pt.isMlBacked),
    [rawPoints, showEstimates]
  );

  const plottedPoints = useMemo<JitteredLead[]>(() => {
    const groups = new Map<string, PlottedLead[]>();
    for (const pt of modeFilteredPoints) {
      const key = `${pt.xScore.toFixed(1)}:${pt.yProb.toFixed(1)}`;
      const bucket = groups.get(key);
      if (bucket) bucket.push(pt);
      else groups.set(key, [pt]);
    }

    const result: JitteredLead[] = [];
    for (const bucket of groups.values()) {
      if (bucket.length === 1) {
        const only = bucket[0];
        result.push({ ...only, plotX: only.xScore, plotY: only.yProb });
        continue;
      }
      const sorted = [...bucket].sort((a, b) => a.lead.id - b.lead.id);
      const n = sorted.length;
      const radius = Math.min(1.2, 0.7 + Math.min(n - 2, 3) * 0.15);
      sorted.forEach((pt, idx) => {
        const angle = (2 * Math.PI * idx) / n + (pt.lead.id % 5) * 0.18;
        const dx = Math.max(-1.2, Math.min(1.2, Math.cos(angle) * radius));
        const dy = Math.max(-1.2, Math.min(1.2, Math.sin(angle) * radius));
        result.push({
          ...pt,
          plotX: Math.max(0, Math.min(100, pt.xScore + dx)),
          plotY: Math.max(0, Math.min(100, pt.yProb + dy)),
        });
      });
    }
    return result;
  }, [modeFilteredPoints]);

  const stageCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const stage of LEAD_STATUSES) counts[stage] = 0;
    for (const pt of plottedPoints) {
      counts[pt.stageKey] = (counts[pt.stageKey] ?? 0) + 1;
    }
    return counts;
  }, [plottedPoints]);

  const priorityZoneLeads = useMemo(
    () =>
      plottedPoints
        .filter(
          (pt) =>
            pt.xScore >= 80 &&
            pt.yProb >= 70 &&
            (activeStageFilter === "All" || pt.lead.status === activeStageFilter)
        )
        .sort((a, b) => b.yProb - a.yProb || b.xScore - a.xScore)
        .slice(0, 6),
    [plottedPoints, activeStageFilter]
  );

  const css = useMemo(() => buildChartCss(chartId, STAGE_CONFIG), [chartId]);

  const buildOption = useCallback((): EChartsOption => {
    const resolved = live.resolved;
    if (!resolved) return {};
    const { tokens } = resolved;

    const gridColor = withAlpha(tokens.border, 0.75);
    const axisColor = tokens.mutedForeground;
    const priorityColor =
      resolved.series.Won?.[0] ??
      resolved.series.Qualified?.[0] ??
      tokens.foreground;

    const makeDatum = (pt: JitteredLead): ScatterDatum => {
      const stageColor =
        resolved.series[pt.stageKey]?.[0] ?? "rgba(120, 120, 120, 1)";
      const isDimmed =
        activeStageFilter !== "All" && pt.lead.status !== activeStageFilter;
      const opacity = isDimmed ? 0.16 : 0.94;

      return {
        value: [pt.plotX, pt.plotY],
        leadId: pt.lead.id,
        companyName: pt.lead.company_name,
        stage: pt.lead.status,
        stageKey: pt.stageKey,
        xScore: pt.xScore,
        yProb: pt.yProb,
        isMlBacked: pt.isMlBacked,
        symbolSize: isDimmed ? 9 : pt.isMlBacked ? 12 : 11,
        itemStyle: pt.isMlBacked
          ? {
              color: stageColor,
              borderColor: tokens.background,
              borderWidth: 1.75,
              opacity,
            }
          : {
              color: tokens.background,
              borderColor: stageColor,
              borderWidth: 2.2,
              opacity,
            },
        emphasis: {
          scale: 1.35,
          itemStyle: {
            opacity: 1,
            borderWidth: 2.5,
          },
        },
      };
    };

    const sortedDatums = [...plottedPoints]
      .sort((a, b) => {
        const aDimmed =
          activeStageFilter !== "All" && a.lead.status !== activeStageFilter;
        const bDimmed =
          activeStageFilter !== "All" && b.lead.status !== activeStageFilter;
        if (aDimmed !== bDimmed) return aDimmed ? -1 : 1;
        return a.lead.id - b.lead.id;
      })
      .map(makeDatum);

    const series: ScatterSeriesOption = {
      id: "calibration-matrix",
      type: "scatter",
      symbol: "circle",
      cursor: "pointer",
      data: sortedDatums,
      markArea: {
        silent: true,
        itemStyle: {
          color: withAlpha(priorityColor, 0.08),
          borderColor: withAlpha(priorityColor, 0.28),
          borderWidth: 1,
        },
        label: {
          show: true,
          position: "insideTopRight",
          formatter: "Priority zone",
          color: axisColor,
          fontSize: 10,
          fontWeight: 600,
          distance: 8,
        },
        data: [
          [
            { xAxis: 80, yAxis: 70 },
            { xAxis: 100, yAxis: 100 },
          ],
        ],
      },
      markLine: {
        silent: true,
        symbol: ["none", "none"],
        lineStyle: {
          color: withAlpha(tokens.border, 1),
          type: [4, 3],
          width: 1,
        },
        label: {
          show: true,
          color: axisColor,
          fontSize: 10,
        },
        data: [
          {
            xAxis: 80,
            label: { position: "insideStartTop", formatter: "Score 80", distance: 6 },
          },
          {
            yAxis: 70,
            label: { position: "insideStartTop", formatter: "70% prob", distance: 6 },
          },
        ],
      },
    };

    return {
      animation: false,
      grid: {
        left: 48,
        right: 20,
        top: 22,
        bottom: 40,
      },
      xAxis: {
        type: "value",
        min: 0,
        max: 100,
        interval: 20,
        name: "Weighted Lead Score (0–100)",
        nameLocation: "middle",
        nameGap: 25,
        nameTextStyle: {
          color: axisColor,
          fontSize: 10,
          fontWeight: 600,
        },
        axisLine: {
          show: true,
          lineStyle: { color: tokens.border, width: 1 },
        },
        axisTick: { show: false },
        splitLine: {
          show: true,
          lineStyle: { color: gridColor, type: [3, 3], width: 1 },
        },
        axisLabel: {
          color: axisColor,
          fontSize: 10,
          margin: 8,
        },
      },
      yAxis: {
        type: "value",
        min: 0,
        max: 100,
        interval: 25,
        axisLine: {
          show: true,
          lineStyle: { color: tokens.border, width: 1 },
        },
        axisTick: { show: false },
        splitLine: {
          show: true,
          lineStyle: { color: gridColor, type: [3, 3], width: 1 },
        },
        axisLabel: {
          color: axisColor,
          fontSize: 10,
          margin: 8,
          formatter: (val: number) => `${val}%`,
        },
      },
      tooltip: {
        show: plottedPoints.length > 0,
        trigger: "item",
        confine: true,
        displayTransition: false,
        backgroundColor: "transparent",
        borderWidth: 0,
        padding: 0,
        extraCssText: "box-shadow:none;",
        axisPointer: {
          type: "cross",
          lineStyle: {
            color: withAlpha(tokens.border, 1),
            width: 1,
            type: [3, 3],
          },
          label: { show: false },
        },
        formatter: (params: unknown): string => {
          const p = (Array.isArray(params) ? params[0] : params) as {
            data?: ScatterDatum;
          } | null;
          const datum = p?.data;
          if (!datum) return "";

          const item = STAGE_CONFIG[datum.stageKey];
          const colorsCount = item ? getColorsCount(item) : 1;
          const stageIndicator = tooltipIndicatorHtml(
            datum.stageKey,
            colorsCount
          );
          const scoreIndicator =
            '<div class="h-2.5 w-2.5 shrink-0 rounded-[2px] border border-border bg-muted"></div>';
          const probIndicator = datum.isMlBacked
            ? stageIndicator
            : `<div class="h-2.5 w-2.5 shrink-0 rounded-full border-2 bg-background" style="border-color:var(--color-${datum.stageKey}-0)"></div>`;

          const body = [
            tooltipRow({
              indicatorHtml: stageIndicator,
              labelText: "Stage",
              valueText: datum.stage,
              dimmed: "",
            }),
            tooltipRow({
              indicatorHtml: scoreIndicator,
              labelText: "Weighted score",
              valueText: `${datum.xScore}/100`,
              dimmed: "",
            }),
            tooltipRow({
              indicatorHtml: probIndicator,
              labelText: datum.isMlBacked ? "ML probability" : "AI Intel est.",
              valueText: datum.isMlBacked
                ? `${datum.yProb.toFixed(1)}%`
                : `${Math.round(datum.yProb)}%`,
              dimmed: "",
            }),
          ].join("");

          return tooltipShell({
            label: datum.companyName,
            body,
            roundness: "lg",
            variant: "frosted-glass",
          });
        },
      },
      series: [series],
    };
  }, [live, plottedPoints, activeStageFilter]);

  useEffect(() => {
    const mount = mountRef.current;
    const container = containerRef.current;
    if (!mount || !container) return;

    const chart = echarts.init(mount, null, {
      renderer: DEFAULT_ECHARTS_RENDERER,
    });
    echartsRef.current = chart;

    const resizeObserver = new ResizeObserver(() => {
      if (
        mount.clientWidth === chart.getWidth() &&
        mount.clientHeight === chart.getHeight()
      ) {
        return;
      }
      chart.resize();
    });
    resizeObserver.observe(mount);

    const themeObserver = new MutationObserver(() => {
      live.repush();
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    chart.on("click", (params) => {
      const datum = (params as { data?: ScatterDatum }).data;
      if (datum && typeof datum.leadId === "number") {
        live.onOpenLead(datum.leadId);
      }
    });

    return () => {
      resizeObserver.disconnect();
      themeObserver.disconnect();
      chart.dispose();
      echartsRef.current = null;
      live.hasRevealed = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const chart = echartsRef.current;
    const container = containerRef.current;
    if (!chart || !container) return;

    live.resolved = resolveColors(container, STAGE_CONFIG, STAGE_KEYS);

    const push = (withEntrance: boolean) => {
      const option = buildOption();
      Object.assign(option, {
        animation: withEntrance,
        animationDuration: REVEAL_DURATION,
        animationDurationUpdate: 0,
      });
      chart.setOption(option, { notMerge: true });
    };

    const shouldReveal = !live.hasRevealed;
    if (shouldReveal) live.hasRevealed = true;
    push(shouldReveal && !shouldReduceMotion);

    live.repush = () => {
      live.resolved = resolveColors(container, STAGE_CONFIG, STAGE_KEYS);
      push(false);
    };
  }, [live, buildOption, shouldReduceMotion]);

  return (
    <div className="flex flex-col gap-3">
      {/* Header controls: interactive stage filter chips + ML vs AI Intel est. toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div
          className="talmo-stage-legend"
          role="group"
          aria-label="Filter calibration matrix by pipeline stage"
        >
          <button
            type="button"
            className={`talmo-legend-chip ${
              activeStageFilter === "All" ? "is-selected" : ""
            }`}
            aria-pressed={activeStageFilter === "All"}
            onClick={() => onSelectStage("All")}
          >
            <span>All</span>
            <span className="talmo-legend-count tabular">
              {plottedPoints.length}
            </span>
          </button>

          {LEAD_STATUSES.map((stage) => {
            const isSelected = activeStageFilter === stage;
            return (
              <button
                key={stage}
                type="button"
                className={`talmo-legend-chip ${isSelected ? "is-selected" : ""}`}
                aria-pressed={isSelected}
                onClick={() => onSelectStage(isSelected ? "All" : stage)}
              >
                <span
                  className="talmo-legend-dot"
                  style={{
                    backgroundColor:
                      STAGE_DOT_TONE[stage] ?? "var(--signal-neutral)",
                  }}
                  aria-hidden="true"
                />
                <span>{stage}</span>
                <span className="talmo-legend-count tabular">
                  {stageCounts[stage] ?? 0}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <div
            className="flex items-center gap-3"
            style={{ color: "var(--ink-muted)" }}
          >
            <span className="inline-flex items-center gap-1.5">
              <span
                className="inline-block h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: "var(--chart-forecast)" }}
                aria-hidden="true"
              />
              <span>ML scored ({mlScoredCount})</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="inline-block h-2.5 w-2.5 rounded-full border-2"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  borderColor: "var(--ink-muted)",
                }}
                aria-hidden="true"
              />
              <span>AI Intel est. ({aiEstimateCount})</span>
            </span>
          </div>

          <button
            type="button"
            className={`talmo-legend-chip ${showEstimates ? "is-selected" : ""}`}
            aria-pressed={showEstimates}
            onClick={() => setShowEstimates((prev) => !prev)}
          >
            {showEstimates ? "Showing AI Intel est." : "AI Intel est. hidden"}
          </button>
        </div>
      </div>

      {/* Full-width 2D Calibration Matrix */}
      <div
        ref={containerRef}
        data-chart={chartId}
        className="relative flex h-[320px] w-full flex-col text-xs"
      >
        <style dangerouslySetInnerHTML={{ __html: css }} />
        <div className="relative min-h-0 w-full flex-1">
          <div
            ref={mountRef}
            className="h-full min-h-0 w-full"
            role="img"
            aria-label="Scatter plot comparing weighted lead score against RandomForest conversion probability and AI Intel estimates"
          />
          {plottedPoints.length === 0 && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-6 text-center">
              <span
                className="rounded-md border px-3 py-1.5 text-xs"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  borderColor: "var(--border-hairline)",
                  color: "var(--ink-secondary)",
                }}
              >
                {rawPoints.length > 0 && !showEstimates
                  ? "No ML-scored accounts yet. Toggle AI Intel est. to inspect heuristic positions."
                  : "Score or analyze any lead below to plot its forecast position."}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Accessible keyboard quick-jump pills for top Priority Zone leads */}
      <div
        className="flex flex-wrap items-center gap-2 border-t pt-2.5 text-xs"
        style={{
          borderColor: "var(--border-hairline)",
          color: "var(--ink-secondary)",
        }}
        aria-label="Priority zone quick-open accounts"
      >
        <span className="font-semibold" style={{ color: "var(--ink-muted)" }}>
          Priority zone (Score ≥ 80, Prob ≥ 70%):
        </span>
        {priorityZoneLeads.length === 0 ? (
          <span style={{ color: "var(--ink-muted)" }}>
            No accounts in this view meet both thresholds yet.
          </span>
        ) : (
          priorityZoneLeads.map((pt) => (
            <button
              key={pt.lead.id}
              type="button"
              className="talmo-legend-chip"
              onClick={() => onOpenLead(pt.lead.id)}
            >
              <span
                className="talmo-legend-dot"
                style={{
                  backgroundColor:
                    STAGE_DOT_TONE[pt.stageKey] ?? "var(--signal-neutral)",
                }}
                aria-hidden="true"
              />
              <span className="font-semibold" style={{ color: "var(--ink-primary)" }}>
                {pt.lead.company_name}
              </span>
              <span className="tabular-nums" style={{ color: "var(--ink-muted)" }}>
                {pt.xScore} ·{" "}
                {pt.isMlBacked
                  ? `${pt.yProb.toFixed(0)}%`
                  : `${Math.round(pt.yProb)}% est.`}
              </span>
            </button>
          ))
        )}
      </div>
    </div>
  );
});
