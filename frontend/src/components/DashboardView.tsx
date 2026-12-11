import { useCallback, useEffect, useMemo, useState } from "react";
import { api, ApiError } from "../api/client";
import { SAMPLE_SALES_RECORDS } from "../data/sampleSales";
import type {
  Lead,
  LeadIntelligenceBundle,
  RevenueForecastResponse,
  SalesPerformanceResponse,
  SalesRecord,
} from "../types/sales";
import {
  ArrowRightIcon,
  EmptySignalIllustration,
  PlusIcon,
} from "./Icons";
import type { DirectoryDisplayMode } from "./DirectoryView";
import { PipelineForecastChart } from "./PipelineForecastChart";
import type { PipelineLedgerTab } from "./PipelineLedgerView";
import { RevenueForecastChart } from "./RevenueForecastChart";

interface DashboardViewProps {
  leads: Lead[];
  intelligence: Record<number, LeadIntelligenceBundle>;
  loading: boolean;
  seedingSamples: boolean;
  onOpenLead: (leadId: number) => void;
  onOpenCreateDrawer: () => void;
  onSeedSamples: () => Promise<void>;
  onOpenDirectory: (opts?: {
    stage?: string;
    mode?: DirectoryDisplayMode;
  }) => void;
  onOpenPipelineLedger: (opts?: {
    tab?: PipelineLedgerTab;
    stage?: string;
    openSaleForm?: boolean;
  }) => void;
  onNotify: (msg: string) => void;
}

type PerformanceWindow = "all" | "90d" | "30d";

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

function isoDateDaysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function DashboardView({
  leads,
  intelligence,
  loading,
  seedingSamples,
  onOpenLead,
  onOpenCreateDrawer,
  onSeedSamples,
  onOpenDirectory,
  onOpenPipelineLedger,
  onNotify,
}: DashboardViewProps) {
  const [forecastMonths, setForecastMonths] = useState<number>(3);
  const [perfWindow, setPerfWindow] = useState<PerformanceWindow>("all");

  const [salesRecords, setSalesRecords] = useState<SalesRecord[]>([]);
  const [forecast, setForecast] = useState<RevenueForecastResponse | null>(null);
  const [forecastError, setForecastError] = useState<string | null>(null);
  const [performance, setPerformance] = useState<SalesPerformanceResponse | null>(
    null
  );
  const [analyticsLoading, setAnalyticsLoading] = useState<boolean>(true);
  const [seedingSales, setSeedingSales] = useState<boolean>(false);

  const loadAnalytics = useCallback(async () => {
    setAnalyticsLoading(true);
    setForecastError(null);

    const perfParams =
      perfWindow === "all"
        ? { top_n: 8 }
        : {
            start_date: isoDateDaysAgo(perfWindow === "30d" ? 30 : 90),
            end_date: todayIsoDate(),
            top_n: 8,
          };

    const [recordsRes, forecastRes, perfRes] = await Promise.allSettled([
      api.listSalesRecords(200),
      api.getRevenueForecast(forecastMonths),
      api.getSalesPerformance(perfParams),
    ]);

    if (recordsRes.status === "fulfilled") {
      setSalesRecords(recordsRes.value);
    }

    if (forecastRes.status === "fulfilled") {
      setForecast(forecastRes.value);
      setForecastError(null);
    } else {
      setForecast(null);
      const err = forecastRes.reason;
      if (err instanceof ApiError && err.status === 400) {
        setForecastError(err.detail);
      } else if (err instanceof Error) {
        setForecastError(err.message);
      }
    }

    if (perfRes.status === "fulfilled") {
      setPerformance(perfRes.value);
    }

    setAnalyticsLoading(false);
  }, [forecastMonths, perfWindow]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  const loggedMonthsCount = useMemo(() => {
    return new Set(salesRecords.map((r) => r.sale_date.slice(0, 7))).size;
  }, [salesRecords]);

  const stats = useMemo(() => {
    const activeLeads = leads.filter((l) => l.status !== "Lost");
    const scored = leads.filter(
      (l) => typeof intelligence[l.id]?.score?.conversation_probability === "number"
    );
    const analyzed = leads.filter((l) => Boolean(intelligence[l.id]?.analysis));
    const highPriority = leads.filter(
      (l) => (intelligence[l.id]?.score?.total_score ?? 0) >= 80
    );
    const meanProb =
      scored.length > 0
        ? scored.reduce(
            (sum, l) =>
              sum + (intelligence[l.id]?.score?.conversation_probability ?? 0),
            0
          ) / scored.length
        : null;
    const meanScore =
      scored.length > 0
        ? scored.reduce(
            (sum, l) => sum + (intelligence[l.id]?.score?.total_score ?? 0),
            0
          ) / scored.length
        : null;
    const wonCount = leads.filter((l) => l.status === "Won").length;
    const unscoredCount = leads.length - scored.length;

    return {
      total: leads.length,
      activeCount: activeLeads.length,
      scoredCount: scored.length,
      analyzedCount: analyzed.length,
      highPriorityCount: highPriority.length,
      meanProb,
      meanScore,
      wonCount,
      unscoredCount,
    };
  }, [leads, intelligence]);

  const handleSeedSampleSales = async () => {
    setSeedingSales(true);
    try {
      for (const sample of SAMPLE_SALES_RECORDS) {
        await api.createSalesRecord(sample);
      }
      await loadAnalytics();
      onNotify("Loaded 6 months of sample revenue records.");
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : "Failed to load sample sales records."
      );
    } finally {
      setSeedingSales(false);
    }
  };

  if (loading && analyticsLoading) {
    return (
      <div>
        <div className="panel" style={{ marginBottom: 18 }}>
          <div className="dashboard-kpi-strip">
            {[0, 1, 2, 3].map((idx) => (
              <div key={idx} className="dashboard-kpi-cell">
                <div className="skeleton" style={{ height: 14, width: "55%", marginBottom: 10 }} />
                <div className="skeleton" style={{ height: 28, width: "45%" }} />
              </div>
            ))}
          </div>
        </div>
        <div className="forecast-hero-grid">
          <div className="panel panel-body">
            <div className="skeleton" style={{ height: 22, width: "42%", marginBottom: 16 }} />
            <div className="skeleton" style={{ height: 220, width: "100%" }} />
          </div>
          <div className="panel panel-body">
            <div className="skeleton" style={{ height: 22, width: "55%", marginBottom: 18 }} />
            <div className="skeleton" style={{ height: 48, marginBottom: 14 }} />
            <div className="skeleton" style={{ height: 48, marginBottom: 14 }} />
            <div className="skeleton" style={{ height: 48 }} />
          </div>
        </div>
      </div>
    );
  }

  if (leads.length === 0 && salesRecords.length === 0 && !analyticsLoading) {
    return (
      <div className="panel">
        <div className="empty-state">
          <EmptySignalIllustration />
          <h2 className="empty-state-title">Your sales intelligence dashboard is ready</h2>
          <p className="empty-state-desc">
            Add prospects to unlock AI briefings and RandomForest conversion scoring, or
            record closed sales to activate Linear Regression revenue forecasting and team
            performance rankings.
          </p>
          <div className="empty-state-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={onOpenCreateDrawer}
            >
              <PlusIcon size={16} />
              Add first prospect
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={seedingSamples}
              onClick={() => void onSeedSamples()}
            >
              {seedingSamples ? "Adding sample accounts..." : "Load 6 sample B2B accounts"}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={seedingSales}
              onClick={() => void handleSeedSampleSales()}
            >
              {seedingSales
                ? "Loading sample sales..."
                : "Load 6-month sample sales history"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const maxRepRevenue =
    performance && performance.rankings.length > 0
      ? Math.max(1, ...performance.rankings.map((r) => r.total_revenue))
      : 1;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      {/* Executive KPI Ledger Strip */}
      <section className="panel" aria-label="Dashboard summary metrics">
        <div className="dashboard-kpi-strip">
          <div className="dashboard-kpi-cell">
            <div className="dashboard-kpi-label">
              Projected revenue ({forecastMonths}M)
            </div>
            <div className="dashboard-kpi-value is-accent tabular">
              {forecast
                ? formatCompactCurrency(forecast.total_predicted_revenue)
                : "—"}
            </div>
            <div className="dashboard-kpi-sub">
              {forecast
                ? `${forecast.model} · ${forecast.historical_data.length} mo history`
                : `${loggedMonthsCount}/3 months logged for forecast`}
            </div>
          </div>

          <div className="dashboard-kpi-cell">
            <div className="dashboard-kpi-label">Closed revenue</div>
            <div className="dashboard-kpi-value tabular">
              {performance
                ? formatCompactCurrency(performance.total_revenue)
                : "$0"}
            </div>
            <div className="dashboard-kpi-sub">
              {performance && performance.total_sales > 0
                ? `${performance.total_sales} sales · Top: ${performance.top_performer ?? "—"}`
                : "No sales records logged yet"}
            </div>
          </div>

          <div className="dashboard-kpi-cell">
            <div className="dashboard-kpi-label">Active pipeline</div>
            <div className="dashboard-kpi-value tabular">{stats.activeCount}</div>
            <div className="dashboard-kpi-sub">
              {stats.total} total leads · {stats.wonCount} closed won
            </div>
          </div>

          <div className="dashboard-kpi-cell">
            <div className="dashboard-kpi-label">Mean ML conversion</div>
            <div className="dashboard-kpi-value is-positive tabular">
              {stats.meanProb !== null ? `${stats.meanProb.toFixed(1)}%` : "—"}
            </div>
            <div className="dashboard-kpi-sub">
              {stats.highPriorityCount} high-priority (≥ 80) · {stats.scoredCount}/{stats.total} scored
            </div>
          </div>
        </div>
      </section>

      {/* Row 1: Revenue Forecast + Salesperson Leaderboard */}
      <div className="forecast-hero-grid" style={{ marginBottom: 0 }}>
        <section className="panel" aria-label="Revenue trajectory and linear forecast">
          <div className="panel-header" style={{ flexWrap: "wrap" }}>
            <div>
              <h2 className="panel-title">Revenue Trajectory &amp; Linear Forecast</h2>
              <p className="panel-subtitle">
                Monthly closed revenue alongside scikit-learn Linear Regression projections
              </p>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() =>
                onOpenPipelineLedger({ tab: "sales", openSaleForm: true })
              }
            >
              <PlusIcon size={13} />
              Log sale
            </button>
          </div>

          <div className="panel-body">
            <RevenueForecastChart
              forecast={forecast}
              forecastError={forecastError}
              loading={analyticsLoading}
              months={forecastMonths}
              loggedMonthsCount={loggedMonthsCount}
              seedingSamples={seedingSales}
              onChangeMonths={setForecastMonths}
              onSeedSamples={handleSeedSampleSales}
              onOpenLogSale={() =>
                onOpenPipelineLedger({ tab: "sales", openSaleForm: true })
              }
            />
          </div>
        </section>

        <aside className="panel" aria-label="Salesperson leaderboard">
          <div className="panel-header" style={{ flexWrap: "wrap" }}>
            <div>
              <h2 className="panel-title">Salesperson Leaderboard</h2>
              <p className="panel-subtitle">
                {performance
                  ? `${performance.total_salespeople} active rep${performance.total_salespeople === 1 ? "" : "s"}`
                  : "Closed revenue ranked by rep"}
              </p>
            </div>

            <div className="filter-pills" role="group" aria-label="Performance window">
              {(
                [
                  { id: "all", label: "All" },
                  { id: "90d", label: "90d" },
                  { id: "30d", label: "30d" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`filter-pill ${perfWindow === opt.id ? "is-active" : ""}`}
                  style={{ height: 24, padding: "0 9px" }}
                  onClick={() => setPerfWindow(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {!performance || performance.rankings.length === 0 ? (
            <div style={{ padding: "24px 20px", fontSize: "var(--text-sm)", color: "var(--ink-secondary)" }}>
              <p style={{ margin: "0 0 12px" }}>
                No sales logged in this timeframe yet.
              </p>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() =>
                  onOpenPipelineLedger({ tab: "sales", openSaleForm: true })
                }
              >
                <PlusIcon size={13} />
                Record closed sale
              </button>
            </div>
          ) : (
            <div className="ledger-rows">
              {performance.rankings.map((rep) => {
                const barPct = Math.max(
                  8,
                  Math.round((rep.total_revenue / maxRepRevenue) * 100)
                );
                return (
                  <div key={rep.salesperson_name} className="leaderboard-row">
                    <div className="leaderboard-row-top">
                      <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                        <span className="mono leaderboard-rank">
                          #{rep.rank}
                        </span>
                        <span
                          style={{
                            fontWeight: 600,
                            fontSize: "var(--text-sm)",
                            color: "var(--ink-primary)",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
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
                    <div className="leaderboard-bar-track">
                      <div
                        className="leaderboard-bar-fill"
                        style={{
                          width: `${barPct}%`,
                          background:
                            rep.rank === 1
                              ? "var(--accent)"
                              : "var(--ink-primary)",
                        }}
                      />
                    </div>
                    <div className="leaderboard-row-sub tabular">
                      <span>{rep.total_sales} closed deal{rep.total_sales === 1 ? "" : "s"}</span>
                      <span>Avg {formatCompactCurrency(rep.average_sale_value)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </aside>
      </div>

      {/* Row 2: Pipeline Funnel & ML Calibration + Forecast Readiness */}
      <div className="forecast-hero-grid" style={{ marginBottom: 0 }}>
        <section className="panel" aria-label="Pipeline trajectory and probability matrix">
          <div className="panel-header" style={{ flexWrap: "wrap" }}>
            <div>
              <h2 className="panel-title">Pipeline Trajectory &amp; Conversion Calibration</h2>
              <p className="panel-subtitle">
                Click a stage bar to inspect accounts in Prospect Directory, or click any plot point to open its workbench
              </p>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onOpenDirectory({ mode: "board", stage: "All" })}
            >
              Open Prospect Directory
              <ArrowRightIcon size={13} />
            </button>
          </div>
          <div className="panel-body">
            <PipelineForecastChart
              leads={leads}
              intelligence={intelligence}
              activeStageFilter="All"
              onSelectStage={(stage) =>
                onOpenDirectory({ mode: "table", stage })
              }
              onOpenLead={onOpenLead}
            />
          </div>
        </section>

        <aside className="panel" aria-label="Forecast readiness ledger">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Forecast Readiness</h2>
              <p className="panel-subtitle">Real-time database coverage</p>
            </div>
          </div>

          <div className="ledger-rows">
            <div className="ledger-row">
              <div>
                <div className="ledger-row-label">Active pipeline accounts</div>
                <div className="ledger-row-sub">
                  {stats.total} total · {stats.wonCount} closed won
                </div>
              </div>
              <div className="ledger-row-value">{stats.activeCount}</div>
            </div>

            <div className="ledger-row">
              <div>
                <div className="ledger-row-label">Mean ML conversion probability</div>
                <div className="ledger-row-sub">
                  {stats.scoredCount} of {stats.total} scored via scikit-learn RF
                </div>
              </div>
              <div className="ledger-row-value is-accent">
                {stats.meanProb !== null ? `${stats.meanProb.toFixed(1)}%` : "—"}
              </div>
            </div>

            <div className="ledger-row">
              <div>
                <div className="ledger-row-label">High-priority queue (≥ 80)</div>
                <div className="ledger-row-sub">
                  Mean heuristic score:{" "}
                  {stats.meanScore !== null ? `${stats.meanScore.toFixed(0)}/100` : "—"}
                </div>
              </div>
              <div className="ledger-row-value is-positive">
                {stats.highPriorityCount}
              </div>
            </div>

            <div className="ledger-row">
              <div>
                <div className="ledger-row-label">AI company intelligence coverage</div>
                <div className="ledger-row-sub">
                  {stats.unscoredCount > 0
                    ? `${stats.unscoredCount} accounts awaiting ML scoring`
                    : "All pipeline accounts scored"}
                </div>
              </div>
              <div className="ledger-row-value">
                {stats.analyzedCount}/{stats.total}
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
