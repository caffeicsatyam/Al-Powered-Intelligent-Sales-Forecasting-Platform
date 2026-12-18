import type { CSSProperties } from "react";
import { Plus } from "lucide-react";
import type { SalesPerformanceResponse } from "../../types/sales";
import { Card, CardDescription, CardHeader, CardTitle } from "../ui/Card";
import { Skeleton } from "../ui/Skeleton";

interface SalesLeaderboardPanelProps {
  performance: SalesPerformanceResponse | undefined;
  isLoading: boolean;
  windowLabel: string;
  onOpenLogSale: () => void;
}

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

export function SalesLeaderboardPanel({
  performance,
  isLoading,
  windowLabel,
  onOpenLogSale,
}: SalesLeaderboardPanelProps) {
  const maxRevenue =
    performance && performance.rankings.length > 0
      ? Math.max(1, ...performance.rankings.map((r) => r.total_revenue))
      : 1;

  return (
    <Card className="talmo-leaderboard-card" aria-label="Team revenue performance">
      <CardHeader className="talmo-card-header">
        <div>
          <CardTitle>Team revenue</CardTitle>
          <CardDescription>
            {performance
              ? `${performance.total_salespeople} active rep${
                  performance.total_salespeople === 1 ? "" : "s"
                } · ${windowLabel}`
              : `Closed revenue ranked by rep · ${windowLabel}`}
          </CardDescription>
        </div>
      </CardHeader>

      {isLoading ? (
        <div style={{ padding: 20, display: "flex", flexDirection: "column", gap: 14 }}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} style={{ height: 42, width: "100%" }} />
          ))}
        </div>
      ) : !performance || performance.rankings.length === 0 ? (
        <div
          style={{
            padding: "24px 20px",
            fontSize: "var(--text-sm)",
            color: "var(--ink-secondary)",
          }}
        >
          <p style={{ margin: "0 0 12px" }}>
            No closed sales logged in this timeframe.
          </p>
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
        <div className="ledger-rows">
          {performance.rankings.map((rep, index) => {
            const sharePct = Math.max(
              6,
              Math.round((rep.total_revenue / maxRevenue) * 100)
            );
            const totalShare =
              performance.total_revenue > 0
                ? Math.round((rep.total_revenue / performance.total_revenue) * 100)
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
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        minWidth: 0,
                      }}
                    >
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
                      className="tabular"
                      style={{
                        fontWeight: 700,
                        fontSize: "var(--text-sm)",
                        color: "var(--ink-primary)",
                      }}
                    >
                      {formatFullCurrency(rep.total_revenue)}
                    </span>
                  </div>

                  <div className="talmo-rep-bar-track" aria-hidden="true">
                    <div
                      className="talmo-rep-bar-fill"
                      style={{
                        width: `${sharePct}%`,
                        backgroundColor:
                          rep.rank === 1 ? "var(--ink-primary)" : "var(--border-strong)",
                      }}
                    />
                  </div>

                  <div className="leaderboard-row-sub tabular">
                    <span>
                      {rep.total_sales} closed deal
                      {rep.total_sales === 1 ? "" : "s"} · {totalShare}% share
                    </span>
                    <span>Avg {formatCompactCurrency(rep.average_sale_value)}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
