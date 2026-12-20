import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { HStack } from "@astryxdesign/core/HStack";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Text } from "@astryxdesign/core/Text";
import { VisuallyHidden } from "@astryxdesign/core/VisuallyHidden";
import { VStack } from "@astryxdesign/core/VStack";
import {
  EChartsComposedChart,
  type ChartConfig,
} from "@/components/evilcharts/charts/echarts-composed-chart";
import {
  computeSampleForecast,
  formatCompactUsd,
  formatExactUsd,
} from "./landingData";

type SpecimenDatum = {
  monthLabel: string;
  recorded: number | null;
  projected: number | null;
  trend: number;
};

export function ForecastSpecimenCard() {
  const cardRef = useRef<HTMLElement>(null);
  const [horizon, setHorizon] = useState<3 | 6 | 12>(3);
  const [isDarkSurface, setIsDarkSurface] = useState<boolean>(true);

  useLayoutEffect(() => {
    const landingRoot = cardRef.current?.closest(".salesgenie-landing");
    const syncSurfaceTone = () => {
      if (landingRoot) {
        setIsDarkSurface(landingRoot.classList.contains("is-cosmic-dark"));
      } else {
        setIsDarkSurface(document.documentElement.classList.contains("dark"));
      }
    };

    syncSurfaceTone();

    const observer = new MutationObserver(syncSurfaceTone);
    if (landingRoot) {
      observer.observe(landingRoot, { attributes: true, attributeFilter: ["class"] });
    } else {
      observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["class"],
      });
    }

    return () => observer.disconnect();
  }, []);

  const model = useMemo(() => computeSampleForecast(horizon), [horizon]);
  const series = useMemo(
    () => [...model.historical, ...model.forecast],
    [model],
  );
  const historicalCount = model.historical.length;

  const chartData = useMemo<SpecimenDatum[]>(
    () =>
      series.map((pt) => ({
        monthLabel: pt.label,
        recorded: pt.kind === "historical" ? pt.revenue : null,
        projected: pt.kind === "forecast" ? pt.revenue : null,
        trend: pt.revenue,
      })),
    [series],
  );

  const chartConfig = useMemo<ChartConfig>(
    () => ({
      recorded: {
        label: `Recorded (${historicalCount} mo)`,
        colors: {
          light: ["#28334A", "#64748B"],
          dark: ["#94B8CD", "#1C3B4D"],
        },
      },
      projected: {
        label: `Projected (${horizon} mo)`,
        colors: {
          light: ["#114A63", "#1E6B8A"],
          dark: ["#2DD4BF", "#0E7490"],
        },
      },
      trend: {
        label: "Trajectory",
        colors: {
          light: ["#F26B1D"],
          dark: ["#FF8A3D"],
        },
      },
    }),
    // Re-resolve CSS variables inside EChartsComposedChart whenever landing surface tone flips.
    [historicalCount, horizon, isDarkSurface],
  );

  return (
    <aside
      ref={cardRef}
      className="landing-specimen-card"
      aria-label="Interactive revenue forecast specimen"
    >
      <div className="landing-specimen-top">
        <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
          <HStack gap={1} vAlign="center">
            <span className="forecast-status-dot" aria-hidden="true" />
            <Text type="label" weight="semibold" color="primary">
              Revenue trajectory outlook
            </Text>
          </HStack>

          <SegmentedControl
            value={String(horizon)}
            onChange={(val) => {
              const next = Number(val);
              setHorizon(next === 6 || next === 12 ? next : 3);
            }}
            label="Sample forecast horizon"
            size="sm"
          >
            <SegmentedControlItem value="3" label="3M" />
            <SegmentedControlItem value="6" label="6M" />
            <SegmentedControlItem value="12" label="12M" />
          </SegmentedControl>
        </HStack>

        <div className="landing-specimen-summary">
          <VStack gap={0.5}>
            <span className="landing-specimen-caption">
              {horizon}-month modelled revenue
            </span>
            <span className="landing-specimen-figure tabular">
              {formatCompactUsd(model.totalProjected)}
            </span>
          </VStack>

          <dl className="landing-specimen-metrics">
            <div>
              <dt>Closed actuals</dt>
              <dd className="tabular">{formatCompactUsd(model.totalClosed)}</dd>
            </div>
            <div>
              <dt>Monthly slope</dt>
              <dd className="tabular mono">
                +{formatCompactUsd(model.monthlySlope)}/mo
              </dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="landing-specimen-chart-wrap">
        <VStack
          gap={0}
          width="100%"
          role="region"
          aria-label={`Sample ${horizon}-month revenue forecast chart`}
          className={isDarkSurface ? "dark min-w-0" : "min-w-0"}
        >
          <VisuallyHidden>
            {`${horizon}-month modelled revenue ${formatExactUsd(model.totalProjected)} based on ${historicalCount} months of closed actuals (${formatExactUsd(model.totalClosed)} total).`}
          </VisuallyHidden>
          <EChartsComposedChart
            data={chartData}
            config={chartConfig}
            xDataKey="monthLabel"
            className="h-[245px] w-full"
          >
            <EChartsComposedChart.Grid />
            <EChartsComposedChart.XAxis dataKey="monthLabel" />
            <EChartsComposedChart.YAxis tickFormatter={(v) => formatCompactUsd(v)} />
            <EChartsComposedChart.Bar
              dataKey="recorded"
              variant="gradient"
              radius={6}
              isClickable
              barProps={{ stack: "revenue" }}
            />
            <EChartsComposedChart.Bar
              dataKey="projected"
              variant="hatched"
              radius={6}
              isClickable
              barProps={{ stack: "revenue" }}
            />
            <EChartsComposedChart.Line
              dataKey="trend"
              strokeVariant="animated-dashed"
              curveType="monotone"
              connectNulls
              glow
            >
              <EChartsComposedChart.Dot variant="border" />
              <EChartsComposedChart.ActiveDot variant="ping" />
            </EChartsComposedChart.Line>
            <EChartsComposedChart.Legend
              variant="rounded-square"
              align="left"
              verticalAlign="top"
              isClickable
            />
            <EChartsComposedChart.Tooltip
              variant="frosted-glass"
              roundness="lg"
              valueFormatter={(v) => formatExactUsd(v)}
            />
          </EChartsComposedChart>
        </VStack>
      </div>

      <p className="landing-specimen-note">
        Illustrative model fitted to the {model.dealCount}-deal sample sales history (
        {formatCompactUsd(model.totalClosed)} closed).
      </p>
    </aside>
  );
}
