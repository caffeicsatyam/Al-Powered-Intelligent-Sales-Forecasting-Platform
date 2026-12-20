import { useMemo, type CSSProperties } from "react";
import { AlertCircle, Plus, RotateCcw } from "lucide-react";
import {
  EChartsBarChart,
  type ChartConfig,
} from "@/components/evilcharts/charts/echarts-bar-chart";
import type { SalesPerformanceResponse } from "../../types/sales";
import { Card, CardDescription, CardHeader, CardTitle } from "../ui/Card";
import { Skeleton } from "../ui/Skeleton";

interface SalesLeaderboardPanelProps {
  performance: SalesPerformanceResponse | undefined;
  isLoading: boolean;
  windowLabel: string;
  onOpenLogSale: () => void;
  invalidRange?: boolean;
  onResetRange?: () => void;
}

type LeaderboardBarRow = {
  name: string;
  revenue: number;
};

const LEADERBOARD_CHART_CONFIG: ChartConfig = {
  revenue: {
    label: "Closed revenue",
    colors: {
      light: ["#114A63", "#1E6B8A"],
      dark: ["#2DD4BF", "#0E7490"],
    },
  },
};

function formatCompactCurrency(value: number): string {
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1_000) return `$${(value / 1_000).toFixed(1)}k`;
  return `$${value.toFixed(0)}`;
}

function formatFullCurrency(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
}

function isInvertedDateRangeLabel(label: string): boolean {
  const match = /^(\d{4}-\d{2}-\d{2})\s+[–-]\s+(\d{4}-\d{2}-\d{2})$/.exec(
    label.trim()
  );
  if (!match) return false;
  return match[1] > match[2];
}

export function SalesLeaderboardPanel({
  performance,
  isLoading,
  windowLabel,
  onOpenLogSale,
  invalidRange,
  onResetRange,
}: SalesLeaderboardPanelProps) {
  const hasInvalidRange =
    invalidRange ?? isInvertedDateRangeLabel(windowLabel);

  const chartData = useMemo<LeaderboardBarRow[]>(() => {
    if (!performance || performance.rankings.length === 0) return [];
    return performance.rankings.map((rep) => ({
      name: rep.salesperson_name,
      revenue: rep.total_revenue,
    }));
  }, [performance]);

  return (
    <Card
      className="talmo-leaderboard-card"
      aria-label="Team revenue performance"
    >
      <CardHeader className="talmo-card-header">
        <div>
          <CardTitle>Team revenue</CardTitle>
          <CardDescription>
            {hasInvalidRange
              ? `Invalid custom date window · ${windowLabel}`
              : performance
                ? `${performance.total_salespeople} active rep${
                    performance.total_salespeople === 1 ? "" : "s"
                  } · ${windowLabel}`
                : `Closed revenue ranked by rep · ${windowLabel}`}
          </CardDescription>
        </div>
      </CardHeader>

      {hasInvalidRange ? (
        <div className="p-5" role="alert">
          <div
            className="flex flex-col items-start gap-3 rounded-lg border p-4 text-sm"
            style={{
              backgroundColor: "var(--signal-critical-bg)",
              borderColor: "var(--signal-critical-border)",
              color: "var(--signal-critical)",
            }}
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle
                size={16}
                className="mt-0.5 shrink-0"
                aria-hidden="true"
              />
              <div>
                <p className="m-0 font-semibold">Invalid date range selected</p>
                <p
                  className="m-0 mt-1 text-xs"
                  style={{ color: "var(--ink-secondary)" }}
                >
                  Start date must be on or before end date to rank team closed
                  revenue.
                </p>
              </div>
            </div>

            {onResetRange && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={onResetRange}
              >
                <RotateCcw size={13} aria-hidden="true" />
                Reset date range
              </button>
            )}
          </div>
        </div>
      ) : isLoading ? (
        <div className="flex flex-col gap-3.5 p-5">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} style={{ height: 42, width: "100%" }} />
          ))}
        </div>
      ) : !performance || performance.rankings.length === 0 ? (
        <div
          className="px-5 py-6 text-sm"
          style={{ color: "var(--ink-secondary)" }}
        >
          <p className="m-0 mb-3">No closed sales logged in this timeframe.</p>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onOpenLogSale}
          >
            <Plus size={13} aria-hidden="true" />
            Record closed sale
          </button>
        </div>
      ) : (
        <div className="panel-body">
          <div className="forecast-team-grid">
            <div className="min-w-0">
              <EChartsBarChart
                data={chartData}
                config={LEADERBOARD_CHART_CONFIG}
                layout="horizontal"
                enableMaxValueHighlight
                className="h-[240px] w-full"
              >
                <EChartsBarChart.Grid />
                <EChartsBarChart.XAxis
                  tickFormatter={(v) => formatCompactCurrency(Number(v))}
                />
                <EChartsBarChart.YAxis
                  dataKey="name"
                  tickFormatter={(name) =>
                    name.length > 18 ? `${name.slice(0, 17)}…` : name
                  }
                />
                <EChartsBarChart.Bar
                  dataKey="revenue"
                  variant="gradient"
                  radius={6}
                  isClickable
                />
                <EChartsBarChart.Tooltip
                  variant="frosted-glass"
                  roundness="lg"
                  valueFormatter={(v) => formatFullCurrency(v)}
                />
              </EChartsBarChart>
            </div>

            <div
              className="ledger-rows min-w-0 overflow-hidden rounded-lg border"
              style={{ borderColor: "var(--border-hairline)" }}
            >
              {performance.rankings.map((rep, index) => {
                const totalShare =
                  performance.total_revenue > 0
                    ? Math.round(
                        (rep.total_revenue / performance.total_revenue) * 100
                      )
                    : 0;
                const rowStyle = {
                  "--stagger-delay": `${Math.min(index, 6) * 45}ms`,
                } as CSSProperties;

                return (
                  <div
                    key={rep.salesperson_name}
                    className="leaderboard-row talmo-leaderboard-row"
                    style={rowStyle}
                  >
                    <div className="talmo-leaderboard-inner">
                      <div className="leaderboard-row-top">
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className={`mono leaderboard-rank ${
                              rep.rank === 1 ? "is-leader" : ""
                            }`}
                          >
                            #{rep.rank}
                          </span>
                          <span className="talmo-rep-name">
                            {rep.salesperson_name}
                          </span>
                        </div>
                        <span
                          className="tabular shrink-0 font-bold"
                          style={{
                            fontSize: "var(--text-sm)",
                            color: "var(--ink-primary)",
                          }}
                        >
                          {formatFullCurrency(rep.total_revenue)}
                        </span>
                      </div>

                      <div className="leaderboard-row-sub tabular">
                        <span>
                          {rep.total_sales} closed deal
                          {rep.total_sales === 1 ? "" : "s"} · {totalShare}%
                          share
                        </span>
                        <span>
                          Avg {formatCompactCurrency(rep.average_sale_value)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}
