import { useMemo } from "react";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import {
  EChartsRadialChart,
  type ChartConfig,
} from "@/components/evilcharts/charts/echarts-radial-chart";

interface QualificationArcGaugeProps {
  score: number;
  label?: string;
}

type GaugeDatum = {
  name: string;
  value: number;
};

type QualificationTier = {
  bandLabel: string;
  colors: { light: string[]; dark: string[] };
};

const TIER_STRONG_FIT: QualificationTier = {
  bandLabel: "Strong fit",
  colors: { light: ["#0F766E", "#1E9E93"], dark: ["#2DD4BF", "#0D9488"] },
};

const TIER_QUALIFIED: QualificationTier = {
  bandLabel: "Qualified prospect",
  colors: { light: ["#1E6B8A", "#3891B3"], dark: ["#38BDF8", "#0284C7"] },
};

const TIER_NEEDS_DISCOVERY: QualificationTier = {
  bandLabel: "Needs discovery",
  colors: { light: ["#F26B1D", "#F9904E"], dark: ["#FB7D2E", "#C2410C"] },
};

const TIER_EARLY_STAGE: QualificationTier = {
  bandLabel: "Early stage",
  colors: { light: ["#BE3A2B", "#DA5F50"], dark: ["#F87171", "#B91C1C"] },
};

function getQualificationTier(score: number): QualificationTier {
  if (score >= 75) return TIER_STRONG_FIT;
  if (score >= 50) return TIER_QUALIFIED;
  if (score >= 35) return TIER_NEEDS_DISCOVERY;
  return TIER_EARLY_STAGE;
}

export function QualificationArcGauge({
  score,
  label = "Qualification",
}: QualificationArcGaugeProps) {
  const safeScore = Number.isFinite(score) ? score : 0;
  const clamped = Math.max(0, Math.min(100, safeScore));
  const tier = getQualificationTier(clamped);

  const data = useMemo<GaugeDatum[]>(
    () => [{ name: "score", value: clamped }],
    [clamped],
  );

  const config = useMemo<ChartConfig>(
    () => ({
      score: {
        label,
        colors: tier.colors,
      },
    }),
    [label, tier.colors],
  );

  return (
    <VStack
      gap={0}
      hAlign="center"
      width="100%"
      className="relative"
      role="img"
      aria-label={`${label} score ${clamped} out of 100 (${tier.bandLabel})`}
    >
      <EChartsRadialChart
        data={data}
        config={config}
        nameKey="name"
        variant="semi"
        max={100}
        innerRadius="68%"
        outerRadius="100%"
        className="h-[195px] w-full"
      >
        <EChartsRadialChart.RadialBar
          dataKey="value"
          cornerRadius={10}
          barSize={16}
          showBackground
        />
        <EChartsRadialChart.Tooltip
          variant="frosted-glass"
          roundness="lg"
          valueFormatter={(v) => `${v}/100`}
        />
      </EChartsRadialChart>

      <VStack
        gap={0.5}
        hAlign="center"
        className="pointer-events-none absolute inset-x-0 bottom-[31%] z-[5] select-none"
        aria-hidden="true"
      >
        <Text
          size="3xl"
          weight="bold"
          hasTabularNumbers
          style={{ color: "var(--ink-primary)", lineHeight: 1 }}
        >
          {clamped}
        </Text>
        <Text
          type="supporting"
          size="sm"
          weight="semibold"
          justify="center"
          style={{ color: "var(--chart-axis)" }}
        >
          of 100 · {tier.bandLabel}
        </Text>
      </VStack>

      <HStack
        hAlign="between"
        vAlign="center"
        width="100%"
        maxWidth={184}
        className="pointer-events-none absolute left-1/2 top-[77%] z-[5] -translate-x-1/2 select-none"
        aria-hidden="true"
      >
        <Text
          type="supporting"
          size="sm"
          weight="semibold"
          hasTabularNumbers
          style={{ color: "var(--chart-axis)" }}
        >
          0
        </Text>
        <Text
          type="supporting"
          size="sm"
          weight="semibold"
          hasTabularNumbers
          style={{ color: "var(--chart-axis)" }}
        >
          50
        </Text>
        <Text
          type="supporting"
          size="sm"
          weight="semibold"
          hasTabularNumbers
          style={{ color: "var(--chart-axis)" }}
        >
          100
        </Text>
      </HStack>
    </VStack>
  );
}
