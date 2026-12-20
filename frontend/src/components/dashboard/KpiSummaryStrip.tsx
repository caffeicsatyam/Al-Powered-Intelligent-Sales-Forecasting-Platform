import { Activity, ArrowUpRight, Database, Target } from "lucide-react";
import { HStack } from "@astryxdesign/core/HStack";
import { VStack } from "@astryxdesign/core/VStack";
import { useAnimatedNumber } from "../../hooks/useAnimatedNumber";
import type {
  RevenueForecastResponse,
  SalesPerformanceResponse,
} from "../../types/sales";
import { Card } from "../ui/Card";
import { Skeleton } from "../ui/Skeleton";

interface KpiSummaryStripProps {
  loading: boolean;
  forecastMonths: number;
  loggedMonthsCount: number;
  forecast: RevenueForecastResponse | null;
  performance: SalesPerformanceResponse | undefined;
  activeCount: number;
  totalLeads: number;
  wonCount: number;
  meanProb: number | null;
  highPriorityCount: number;
  scoredCount: number;
}

function formatCompactCurrency(value: number): string {
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1_000) return `$${(value / 1_000).toFixed(1)}k`;
  return `$${Math.round(value)}`;
}

function forecastReadiness(loggedMonthsCount: number): string {
  if (loggedMonthsCount >= 6) return "Six-month model history";
  if (loggedMonthsCount >= 3) return "Early model history";
  return "History still forming";
}

export function KpiSummaryStrip({
  loading,
  forecastMonths,
  loggedMonthsCount,
  forecast,
  performance,
  activeCount,
  totalLeads,
  wonCount,
  meanProb,
  highPriorityCount,
  scoredCount,
}: KpiSummaryStripProps) {
  const animatedProjected = useAnimatedNumber(
    forecast ? forecast.total_predicted_revenue : null,
    360
  );
  const animatedClosed = useAnimatedNumber(
    performance ? performance.total_revenue : 0,
    320
  );
  const animatedActive = useAnimatedNumber(activeCount, 280) ?? 0;
  const animatedMeanProb = useAnimatedNumber(meanProb, 320);
  const scoreCoverage = totalLeads > 0 ? Math.round((scoredCount / totalLeads) * 100) : 0;

  if (loading) {
    return (
      <Card aria-label="Forecast briefing loading">
        <VStack gap={3} className="forecast-decision-loading" role="status" aria-busy="true">
          <Skeleton style={{ height: "var(--spacing-3)", width: "20%" }} />
          <Skeleton style={{ height: "var(--spacing-10)", width: "34%" }} />
          <Skeleton style={{ height: "var(--spacing-10)", width: "100%" }} />
        </VStack>
      </Card>
    );
  }

  const hasEnoughHistory = loggedMonthsCount >= 3;
  const remainingMonths = Math.max(0, 3 - loggedMonthsCount);
  const projectedValue =
    forecast && animatedProjected !== null
      ? formatCompactCurrency(animatedProjected)
      : hasEnoughHistory
        ? "Updating model…"
        : "Forecast pending";
  const forecastLabel = forecast
    ? `${forecastMonths}-month modelled revenue`
    : hasEnoughHistory
      ? `${forecastMonths}-month forecast recalculating`
      : `Record ${remainingMonths} more month${remainingMonths === 1 ? "" : "s"} to model revenue`;
  const forecastDetail = forecast
    ? `${forecast.model} uses ${forecast.historical_data.length} months of closed revenue.`
    : hasEnoughHistory
      ? `Linear Regression is recalculating across ${loggedMonthsCount} months of closed revenue.`
      : `${loggedMonthsCount} of 3 minimum months are available. Keep logging closed revenue to unlock the model.`;

  return (
    <Card className="forecast-decision-deck" aria-label="Forecast decision briefing">
      <VStack gap={4}>
        <HStack className="forecast-decision-header" hAlign="between" vAlign="center" wrap="wrap" gap={2}>
          <HStack gap={1} vAlign="center" className="forecast-status-line">
            <span className={`forecast-status-dot ${forecast ? "is-ready" : "is-pending"}`} aria-hidden="true" />
            <span>{forecast ? "System forecast" : "Forecast data is still forming"}</span>
          </HStack>
          <span className="forecast-history-note">
            <Database size={14} aria-hidden="true" />
            {forecastReadiness(loggedMonthsCount)}
          </span>
        </HStack>

        <section className="forecast-decision-body" aria-labelledby="forecast-outlook-heading">
          <VStack gap={1} className="forecast-decision-lead">
            <span className="forecast-decision-kicker" id="forecast-outlook-heading">
              {forecastLabel}
            </span>
            <span className={forecast ? "forecast-decision-value tabular" : "forecast-decision-value tabular is-pending"}>
              {projectedValue}
            </span>
            <p className="forecast-decision-detail">{forecastDetail}</p>
          </VStack>

          <dl className="forecast-evidence-grid">
            <div className="forecast-evidence-item">
              <dt><Target size={15} aria-hidden="true" /> Closed revenue</dt>
              <dd className="tabular">
                {performance && animatedClosed !== null
                  ? formatCompactCurrency(animatedClosed)
                  : "$0"}
              </dd>
              <span>
                {performance && performance.total_sales > 0
                  ? `${performance.total_sales} closed sale${performance.total_sales === 1 ? "" : "s"}`
                  : "No closed sales in this period"}
              </span>
            </div>
            <div className="forecast-evidence-item">
              <dt><Activity size={15} aria-hidden="true" /> Open accounts</dt>
              <dd className="tabular">{Math.round(animatedActive)}</dd>
              <span>{wonCount} won · {totalLeads} accounts in view</span>
            </div>
            <div className="forecast-evidence-item">
              <dt><ArrowUpRight size={15} aria-hidden="true" /> Avg. conversion prob.</dt>
              <dd className="tabular">
                {meanProb !== null && animatedMeanProb !== null
                  ? `${animatedMeanProb.toFixed(0)}%`
                  : "—"}
              </dd>
              <span>{scoreCoverage}% scored · {highPriorityCount} priority accounts</span>
            </div>
          </dl>
        </section>
      </VStack>
    </Card>
  );
}
