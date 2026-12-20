import { memo, useMemo, useState } from "react";
import {
  EChartsAreaChart,
} from "@/components/evilcharts/charts/echarts-area-chart";
import {
  EChartsComposedChart,
  type ChartConfig,
  type EChartsRenderer,
} from "@/components/evilcharts/charts/echarts-composed-chart";
import type { RevenueForecastResponse } from "../types/sales";
import { PlusIcon } from "./Icons";

interface RevenueForecastChartProps {
  forecast: RevenueForecastResponse | null;
  forecastError: string | null;
  loading: boolean;
  months: number;
  loggedMonthsCount: number;
  seedingSamples: boolean;
  onChangeMonths: (months: number) => void;
  onSeedSamples: () => Promise<void>;
  onOpenLogSale: () => void;
}

interface PlottedMonth {
  month: string;
  revenue: number;
  kind: "historical" | "forecast";
}

type RevenueChartRow = {
  monthLabel: string;
  isoMonth: string;
  recorded: number | null;
  projected: number | null;
  trend: number;
};

type RevenueViewMode = "composed" | "area";

const SHORT_MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

function formatAxisCurrency(value: number): string {
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `$${Math.round(value / 1_000)}k`;
  return `$${Math.round(value)}`;
}

function formatExactCurrency(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatShortMonth(ym: string): string {
  const [year, month] = ym.split("-");
  const idx = Number(month) - 1;
  if (!Number.isFinite(idx) || idx < 0 || idx > 11 || !year) return ym;
  return `${SHORT_MONTH_NAMES[idx]} '${year.slice(-2)}`;
}

export const RevenueForecastChart = memo(function RevenueForecastChart({
  forecast,
  forecastError,
  loading,
  months,
  loggedMonthsCount,
  seedingSamples,
  onChangeMonths,
  onSeedSamples,
  onOpenLogSale,
}: RevenueForecastChartProps) {
  const [viewMode, setViewMode] = useState<RevenueViewMode>("composed");
  const [renderer, setRenderer] = useState<EChartsRenderer>("canvas");

  const series = useMemo<PlottedMonth[]>(() => {
    if (!forecast) return [];
    return [
      ...forecast.historical_data.map((pt) => ({
        ...pt,
        kind: "historical" as const,
      })),
      ...forecast.forecast_data.map((pt) => ({
        ...pt,
        kind: "forecast" as const,
      })),
    ];
  }, [forecast]);

  const chartData = useMemo<RevenueChartRow[]>(
    () =>
      series.map((pt) => ({
        monthLabel: formatShortMonth(pt.month),
        isoMonth: pt.month,
        recorded: pt.kind === "historical" ? pt.revenue : null,
        projected: pt.kind === "forecast" ? pt.revenue : null,
        trend: pt.revenue,
      })),
    [series]
  );

  const historicalTotal = useMemo(() => {
    if (!forecast) return 0;
    return forecast.historical_data.reduce((sum, pt) => sum + pt.revenue, 0);
  }, [forecast]);

  const forecastLabel = forecast
    ? `${forecast.model} (${forecast.forecast_months}M)`
    : `Forecast (${months}M)`;

  const composedConfig = useMemo<ChartConfig>(
    () => ({
      recorded: {
        label: "Recorded revenue",
        colors: {
          light: ["#28334A", "#64748B"],
          dark: ["#94B8CD", "#1C3B4D"],
        },
      },
      projected: {
        label: forecastLabel,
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
    [forecastLabel]
  );

  const areaConfig = useMemo<ChartConfig>(
    () => ({
      recorded: {
        label: "Recorded revenue",
        colors: {
          light: ["#28334A", "#64748B"],
          dark: ["#38BDF8", "#0E7490"],
        },
      },
      projected: {
        label: forecastLabel,
        colors: {
          light: ["#114A63", "#1E6B8A"],
          dark: ["#2DD4BF", "#0F766E"],
        },
      },
    }),
    [forecastLabel]
  );

  if (!loading && (!forecast || series.length === 0)) {
    return (
      <div className="revenue-empty-box">
        <div className="max-w-[480px]">
          <h3
            className="m-0 mb-1.5 font-semibold"
            style={{
              fontSize: "var(--text-md)",
              color: "var(--ink-primary)",
            }}
          >
            {loggedMonthsCount === 0
              ? "No historical sales recorded yet"
              : `${loggedMonthsCount} of 3 required months logged`}
          </h3>
          <p
            className="m-0 mb-4 leading-relaxed"
            style={{
              fontSize: "var(--text-sm)",
              color: "var(--ink-secondary)",
            }}
          >
            {forecastError ||
              "Linear Regression revenue forecasting unlocks automatically once sales records span at least 3 calendar months."}
          </p>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={onOpenLogSale}
            >
              <PlusIcon size={14} />
              Record closed sale
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={seedingSamples}
              onClick={() => void onSeedSamples()}
            >
              {seedingSamples
                ? "Loading sample history..."
                : "Load 6-month sample sales history"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex flex-col gap-3">
      <div className="revenue-chart-meta mb-0">
        <div className="flex flex-wrap items-center gap-2">
          <div className="panel-tabs" role="group" aria-label="Chart view mode">
            <button
              type="button"
              className={`panel-tab ${viewMode === "composed" ? "is-active" : ""}`}
              aria-pressed={viewMode === "composed"}
              style={{ height: 26, padding: "0 10px" }}
              onClick={() => setViewMode("composed")}
            >
              Bars + Trend
            </button>
            <button
              type="button"
              className={`panel-tab ${viewMode === "area" ? "is-active" : ""}`}
              aria-pressed={viewMode === "area"}
              style={{ height: 26, padding: "0 10px" }}
              onClick={() => setViewMode("area")}
            >
              Area Trajectory
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="panel-tabs" role="group" aria-label="Chart renderer">
            <button
              type="button"
              className={`panel-tab ${renderer === "canvas" ? "is-active" : ""}`}
              aria-pressed={renderer === "canvas"}
              style={{ height: 26, padding: "0 9px" }}
              onClick={() => setRenderer("canvas")}
            >
              Canvas
            </button>
            <button
              type="button"
              className={`panel-tab ${renderer === "svg" ? "is-active" : ""}`}
              aria-pressed={renderer === "svg"}
              style={{ height: 26, padding: "0 9px" }}
              onClick={() => setRenderer("svg")}
            >
              SVG
            </button>
          </div>

          <div className="panel-tabs" role="group" aria-label="Forecast horizon">
            {[3, 6, 12].map((horizon) => (
              <button
                key={horizon}
                type="button"
                className={`panel-tab ${months === horizon ? "is-active" : ""}`}
                aria-pressed={months === horizon}
                style={{ height: 26, padding: "0 10px" }}
                onClick={() => onChangeMonths(horizon)}
              >
                {horizon}M
              </button>
            ))}
          </div>
        </div>
      </div>

      {viewMode === "composed" ? (
        <EChartsComposedChart
          data={chartData}
          config={composedConfig}
          renderer={renderer}
          xDataKey="monthLabel"
          curveType="monotone"
          isLoading={loading}
          className="h-[310px] w-full"
        >
          <EChartsComposedChart.Grid />
          <EChartsComposedChart.XAxis dataKey="monthLabel" />
          <EChartsComposedChart.YAxis tickFormatter={formatAxisCurrency} />
          <EChartsComposedChart.Legend
            variant="rounded-square"
            align="left"
            verticalAlign="top"
            isClickable
          />
          <EChartsComposedChart.Tooltip
            variant="frosted-glass"
            roundness="lg"
            valueFormatter={(v) => formatExactCurrency(v)}
          />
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
          {series.length > 8 && (
            <EChartsComposedChart.Brush
              height={32}
              formatLabel={(val) => val}
            />
          )}
        </EChartsComposedChart>
      ) : (
        <EChartsAreaChart
          data={chartData}
          config={areaConfig}
          renderer={renderer}
          xDataKey="monthLabel"
          curveType="monotone"
          enableHoverReveal
          isLoading={loading}
          className="h-[300px] w-full"
        >
          <EChartsAreaChart.Grid />
          <EChartsAreaChart.XAxis dataKey="monthLabel" />
          <EChartsAreaChart.YAxis tickFormatter={formatAxisCurrency} />
          <EChartsAreaChart.Legend
            variant="rounded-square"
            align="left"
            verticalAlign="top"
            isClickable
          />
          <EChartsAreaChart.Tooltip
            variant="frosted-glass"
            roundness="lg"
            valueFormatter={(v) => formatExactCurrency(v)}
          />
          <EChartsAreaChart.Area
            dataKey="recorded"
            variant="gradient"
            strokeVariant="solid"
            strokeWidth={2}
            connectNulls={false}
          />
          <EChartsAreaChart.Area
            dataKey="projected"
            variant="hatched"
            strokeVariant="dashed"
            strokeWidth={2}
            connectNulls={false}
          />
          {series.length > 8 && (
            <EChartsAreaChart.Brush
              height={32}
              formatLabel={(val) => val}
            />
          )}
        </EChartsAreaChart>
      )}

      {!loading && forecast && (
        <div
          className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t pt-3 text-xs"
          style={{
            borderColor: "var(--border-hairline)",
            color: "var(--ink-secondary)",
          }}
        >
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
            <span className="inline-flex items-baseline gap-1.5">
              <span>Historical total</span>
              <strong
                className="tabular-nums font-semibold"
                style={{ color: "var(--ink-primary)" }}
              >
                {formatExactCurrency(historicalTotal)}
              </strong>
            </span>
            <span className="inline-flex items-baseline gap-1.5">
              <span>Projected ({forecast.forecast_months}M)</span>
              <strong
                className="tabular-nums font-semibold"
                style={{ color: "var(--accent-ink)" }}
              >
                {formatExactCurrency(forecast.total_predicted_revenue)}
              </strong>
            </span>
          </div>
          <span className="tabular-nums" style={{ color: "var(--ink-muted)" }}>
            Model: {forecast.model}
          </span>
        </div>
      )}
    </div>
  );
});
