import { useMemo } from "react";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { Plus, ArrowRight } from "lucide-react";
import { useDashboardFilters, type ForecastHorizon } from "../hooks/useDashboardFilters";
import {
  useRevenueForecastQuery,
  useSalesPerformanceQuery,
  useSalesRecordsQuery,
  useSeedSampleSalesMutation,
} from "../hooks/useDashboardQueries";
import type { Lead, LeadIntelligenceBundle } from "../types/sales";
import type { DirectoryDisplayMode } from "./DirectoryView";
import { EmptySignalIllustration } from "./Icons";
import { PipelineForecastChart } from "./PipelineForecastChart";
import type { PipelineLedgerTab } from "./PipelineLedgerView";
import { QueryErrorBoundary } from "./QueryErrorBoundary";
import { RevenueForecastChart } from "./RevenueForecastChart";
import { KpiSummaryStrip } from "./dashboard/KpiSummaryStrip";
import { PaginatedLeadsTable } from "./dashboard/PaginatedLeadsTable";
import { PrioritySpotlightCard } from "./dashboard/PrioritySpotlightCard";
import { SalesLeaderboardPanel } from "./dashboard/SalesLeaderboardPanel";
import { TopFilterBar } from "./dashboard/TopFilterBar";
import { WeightedPipelineCard } from "./dashboard/WeightedPipelineCard";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/Card";

interface DashboardViewProps {
  leads: Lead[];
  intelligence: Record<number, LeadIntelligenceBundle>;
  loading: boolean;
  seedingSamples: boolean;
  analyzingLeadIds: Record<number, boolean>;
  onOpenLead: (leadId: number) => void;
  onUpdateStage: (leadId: number, status: string) => Promise<void>;
  onRunQuickAnalysis: (leadId: number) => Promise<void>;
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

export function DashboardView({
  leads,
  intelligence,
  loading,
  seedingSamples,
  analyzingLeadIds,
  onOpenLead,
  onUpdateStage,
  onRunQuickAnalysis,
  onOpenCreateDrawer,
  onSeedSamples,
  onOpenDirectory,
  onOpenPipelineLedger,
  onNotify,
}: DashboardViewProps) {
  const {
    filters,
    hasActiveFilters,
    setHorizon,
    setDateWindow,
    setCustomDates,
    setStage,
    setSearchQuery,
    setSorting,
    setPage,
    setPageSize,
    resetFilters,
  } = useDashboardFilters();

  const salesRecordsQuery = useSalesRecordsQuery(200);
  const forecastQuery = useRevenueForecastQuery(filters.horizon);
  const performanceQuery = useSalesPerformanceQuery(filters, 8);
  const seedSalesMutation = useSeedSampleSalesMutation();

  const salesRecords = salesRecordsQuery.data ?? [];
  const forecast = forecastQuery.data ?? null;
  const performance = performanceQuery.data;

  const invalidCustomRange =
    filters.window === "custom" &&
    Boolean(filters.start && filters.end && filters.start > filters.end);

  const loggedMonthsCount = useMemo(
    () => new Set(salesRecords.map((r) => r.sale_date.slice(0, 7))).size,
    [salesRecords]
  );

  const searchScopedLeads = useMemo(() => {
    const q = filters.q.trim().toLowerCase();
    if (!q) return leads;
    return leads.filter(
      (lead) =>
        lead.company_name.toLowerCase().includes(q) ||
        lead.industry.toLowerCase().includes(q) ||
        (lead.contact_person ?? "").toLowerCase().includes(q) ||
        (lead.email ?? "").toLowerCase().includes(q)
    );
  }, [leads, filters.q]);

  const scopedLeads = useMemo(() => {
    if (filters.stage === "All") return searchScopedLeads;
    return searchScopedLeads.filter((lead) => lead.status === filters.stage);
  }, [searchScopedLeads, filters.stage]);

  const stats = useMemo(() => {
    const activeLeads = scopedLeads.filter((l) => l.status !== "Lost");
    const scored = scopedLeads.filter(
      (l) => typeof intelligence[l.id]?.score?.conversation_probability === "number"
    );
    const analyzed = scopedLeads.filter((l) => Boolean(intelligence[l.id]?.analysis));
    const highPriority = scopedLeads.filter(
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
    const wonCount = scopedLeads.filter((l) => l.status === "Won").length;

    return {
      total: scopedLeads.length,
      activeCount: activeLeads.length,
      scoredCount: scored.length,
      analyzedCount: analyzed.length,
      highPriorityCount: highPriority.length,
      meanProb,
      meanScore,
      wonCount,
      unscoredCount: scopedLeads.length - scored.length,
    };
  }, [scopedLeads, intelligence]);

  const windowLabel =
    filters.window === "30d"
      ? "Last 30 days"
      : filters.window === "90d"
        ? "Last 90 days"
        : filters.window === "custom"
          ? `${filters.start || "Start"} – ${filters.end || "Today"}`
          : "All time";

  const handleSeedSampleSales = async () => {
    try {
      await seedSalesMutation.mutateAsync();
      onNotify("Loaded 6 months of sample revenue records.");
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : "Failed to load sample sales records."
      );
    }
  };

  if (
    !loading &&
    !salesRecordsQuery.isPending &&
    leads.length === 0 &&
    salesRecords.length === 0
  ) {
    return (
      <Card>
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
              <Plus size={16} aria-hidden="true" />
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
              disabled={seedSalesMutation.isPending}
              onClick={() => void handleSeedSampleSales()}
            >
              {seedSalesMutation.isPending
                ? "Loading sample sales..."
                : "Load 6-month sample sales history"}
            </button>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <VStack as="section" className="forecast-review-page" gap={4} aria-label="Sales forecast review">
      <HStack className="forecast-page-intro" hAlign="between" vAlign="end" wrap="wrap" gap={3}>
        <VStack gap={1}>
          <Heading level={1} className="forecast-page-title">Revenue forecast</Heading>
          <Text as="p" type="large" color="secondary" className="forecast-page-description">
            Read the model, then work the accounts that can still change the outcome.
          </Text>
        </VStack>
        <span className="forecast-page-freshness">
          <span className="forecast-live-dot" aria-hidden="true" />
          Current CRM view · {stats.total} accounts
        </span>
      </HStack>

      <TopFilterBar
        filters={filters}
        hasActiveFilters={hasActiveFilters}
        matchingCount={stats.total}
        totalCount={leads.length}
        windowLabel={windowLabel}
        searchQuery={filters.q}
        onSearchChange={setSearchQuery}
        onDateWindowChange={setDateWindow}
        onCustomDatesChange={setCustomDates}
        onStageChange={setStage}
        onResetFilters={resetFilters}
        onOpenLogSale={() =>
          onOpenPipelineLedger({ tab: "sales", openSaleForm: true })
        }
      />

      <KpiSummaryStrip
        loading={loading || salesRecordsQuery.isPending}
        forecastMonths={filters.horizon}
        loggedMonthsCount={loggedMonthsCount}
        forecast={forecast}
        performance={performance}
        activeCount={stats.activeCount}
        totalLeads={stats.total}
        wonCount={stats.wonCount}
        meanProb={stats.meanProb}
        highPriorityCount={stats.highPriorityCount}
        scoredCount={stats.scoredCount}
      />

      <section className="forecast-primary-grid" aria-label="Revenue outlook and pipeline composition">
        <VStack className="forecast-analysis-column" gap={4}>
          <QueryErrorBoundary title="Revenue Forecast">
            <Card className="forecast-chart-card" aria-label="Revenue trajectory and linear forecast">
              <CardHeader className="forecast-card-header">
                <div>
                  <CardTitle>Revenue outlook</CardTitle>
                  <CardDescription>
                    Closed revenue alongside your modelled {filters.horizon}-month outlook
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent>
                <RevenueForecastChart
                  forecast={forecast}
                  forecastError={
                    loggedMonthsCount > 0 && loggedMonthsCount < 3
                      ? "At least three months of data are required for forecasting."
                      : null
                  }
                  loading={forecastQuery.isPending}
                  months={filters.horizon}
                  loggedMonthsCount={loggedMonthsCount}
                  seedingSamples={seedSalesMutation.isPending}
                  onChangeMonths={(m) =>
                    setHorizon((m === 6 || m === 12 ? m : 3) as ForecastHorizon)
                  }
                  onSeedSamples={handleSeedSampleSales}
                  onOpenLogSale={() =>
                    onOpenPipelineLedger({ tab: "sales", openSaleForm: true })
                  }
                />
              </CardContent>
            </Card>
          </QueryErrorBoundary>
        </VStack>

        <VStack as="aside" className="forecast-performance-rail" gap={4} aria-label="Pipeline composition">
          <QueryErrorBoundary title="Pipeline health">
            <WeightedPipelineCard
              leads={searchScopedLeads}
              activeStageFilter={filters.stage}
              totalMatching={stats.total}
              activeCount={stats.activeCount}
              wonCount={stats.wonCount}
              scoredCount={stats.scoredCount}
              analyzedCount={stats.analyzedCount}
              highPriorityCount={stats.highPriorityCount}
              meanScore={stats.meanScore}
              onSelectStage={setStage}
              onOpenStageBoard={() =>
                onOpenDirectory({ mode: "board", stage: filters.stage })
              }
            />
          </QueryErrorBoundary>
        </VStack>
      </section>

      <section className="forecast-inspection-grid" aria-label="Pipeline calibration and priority account">
        <QueryErrorBoundary title="Pipeline Calibration">
          <Card className="forecast-calibration-card" aria-label="Pipeline trajectory and probability matrix">
            <CardHeader className="forecast-card-header">
              <div>
                <CardTitle>Pipeline calibration</CardTitle>
                <CardDescription>
                  Inspect stage health and open any scored account directly from the matrix.
                </CardDescription>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => onOpenDirectory({ mode: "board", stage: filters.stage })}
              >
                Open stage board
                <ArrowRight size={13} aria-hidden="true" />
              </button>
            </CardHeader>
            <CardContent>
              <PipelineForecastChart
                leads={scopedLeads}
                intelligence={intelligence}
                activeStageFilter={filters.stage}
                onSelectStage={setStage}
                onOpenLead={onOpenLead}
              />
            </CardContent>
          </Card>
        </QueryErrorBoundary>

        <VStack as="aside" className="forecast-performance-rail" gap={4} aria-label="Priority account review">
          <QueryErrorBoundary title="Accounts needing attention">
            <PrioritySpotlightCard
              leads={scopedLeads}
              totalLeadsCount={leads.length}
              intelligence={intelligence}
              analyzingLeadIds={analyzingLeadIds}
              onOpenLead={onOpenLead}
              onRunQuickAnalysis={onRunQuickAnalysis}
              onOpenCreateDrawer={onOpenCreateDrawer}
              onResetFilters={resetFilters}
            />
          </QueryErrorBoundary>
        </VStack>
      </section>

      <QueryErrorBoundary title="Salesperson Leaderboard">
        <SalesLeaderboardPanel
          performance={performance}
          isLoading={!invalidCustomRange && performanceQuery.isPending}
          invalidRange={invalidCustomRange}
          windowLabel={windowLabel}
          onResetRange={() => setDateWindow("all")}
          onOpenLogSale={() =>
            onOpenPipelineLedger({ tab: "sales", openSaleForm: true })
          }
        />
      </QueryErrorBoundary>

      <QueryErrorBoundary title="Pipeline Accounts Table">
        <PaginatedLeadsTable
          leads={leads}
          intelligence={intelligence}
          loading={loading}
          analyzingLeadIds={analyzingLeadIds}
          stageFilter={filters.stage}
          searchQuery={filters.q}
          sortKey={filters.sort}
          sortDir={filters.dir}
          page={filters.page}
          pageSize={filters.pageSize}
          onSearchQueryChange={setSearchQuery}
          onSortChange={setSorting}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          onStageFilterChange={setStage}
          onUpdateStage={onUpdateStage}
          onRunQuickAnalysis={onRunQuickAnalysis}
          onOpenLead={onOpenLead}
          onResetFilters={resetFilters}
        />
      </QueryErrorBoundary>
    </VStack>
  );
}
