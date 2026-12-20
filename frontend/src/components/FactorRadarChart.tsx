import { useMemo } from "react";
import { VisuallyHidden } from "@astryxdesign/core/VisuallyHidden";
import { VStack } from "@astryxdesign/core/VStack";
import {
  EChartsRadarChart,
  type ChartConfig,
} from "@/components/evilcharts/charts/echarts-radar-chart";
import type { ScoreRequest } from "../types/sales";

interface FactorRadarChartProps {
  draft: ScoreRequest;
  baseline?: ScoreRequest | null;
}

type RadarDatum = {
  factor: string;
  draft: number;
  baseline?: number;
};

const AXES: Array<{ key: keyof ScoreRequest; label: string }> = [
  { key: "company_growth", label: "Growth" },
  { key: "industry_match", label: "Industry Fit" },
  { key: "technology_alignment", label: "Tech Align" },
  { key: "business_need", label: "Need" },
  { key: "engagement_level", label: "Engagement" },
];

const RADAR_CHART_CONFIG: ChartConfig = {
  draft: {
    label: "Current sliders",
    colors: {
      light: ["#F26B1D", "#F9904E"],
      dark: ["#FF8A3D", "#E05A10"],
    },
  },
  baseline: {
    label: "Saved ML baseline",
    colors: {
      light: ["#0F766E", "#1E6B8A"],
      dark: ["#2DD4BF", "#0E7490"],
    },
  },
};

export function FactorRadarChart({ draft, baseline }: FactorRadarChartProps) {
  const data = useMemo<RadarDatum[]>(
    () =>
      AXES.map((axis) => ({
        factor: axis.label,
        draft: draft[axis.key],
        ...(baseline ? { baseline: baseline[axis.key] } : {}),
      })),
    [draft, baseline],
  );

  const srSummary = useMemo(() => {
    const draftSummary = AXES.map(
      (axis) => `${axis.label} ${draft[axis.key]} out of 10`,
    ).join(", ");
    if (!baseline) {
      return `Current sliders: ${draftSummary}.`;
    }
    const baselineSummary = AXES.map(
      (axis) => `${axis.label} ${baseline[axis.key]} out of 10`,
    ).join(", ");
    return `Current sliders: ${draftSummary}. Saved ML baseline: ${baselineSummary}.`;
  }, [draft, baseline]);

  return (
    <VStack
      gap={0}
      width="100%"
      role="region"
      aria-label="Five-factor lead scoring footprint comparison"
    >
      <VisuallyHidden>{srSummary}</VisuallyHidden>
      <EChartsRadarChart
        data={data}
        config={RADAR_CHART_CONFIG}
        indicatorMax={10}
        className="h-[300px] w-full"
      >
        <EChartsRadarChart.PolarGrid gridType="polygon" />
        <EChartsRadarChart.PolarAngleAxis dataKey="factor" />
        <EChartsRadarChart.PolarRadiusAxis />
        {baseline && (
          <EChartsRadarChart.Radar dataKey="baseline" variant="lines" isClickable />
        )}
        <EChartsRadarChart.Radar
          dataKey="draft"
          variant="filled"
          fillOpacity={0.28}
          isClickable
        >
          <EChartsRadarChart.Dot variant="border" />
          <EChartsRadarChart.ActiveDot variant="colored-border" />
        </EChartsRadarChart.Radar>
        <EChartsRadarChart.Tooltip
          variant="frosted-glass"
          roundness="lg"
          valueFormatter={(v) => `${v}/10`}
        />
        <EChartsRadarChart.Legend
          variant="rounded-square"
          align="center"
          verticalAlign="bottom"
          isClickable
        />
      </EChartsRadarChart>
    </VStack>
  );
}
