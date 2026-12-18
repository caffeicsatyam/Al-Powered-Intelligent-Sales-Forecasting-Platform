import { SAMPLE_PROSPECTS } from "../../data/sampleProspects";
import { SAMPLE_SALES_RECORDS } from "../../data/sampleSales";
import type { ScoreRequest } from "../../types/sales";

export interface ForecastSeriesPoint {
  month: string;
  label: string;
  revenue: number;
  kind: "historical" | "forecast";
}

export interface ForecastComputation {
  historical: ForecastSeriesPoint[];
  forecast: ForecastSeriesPoint[];
  totalClosed: number;
  dealCount: number;
  totalProjected: number;
  monthlySlope: number;
}

export interface ScoringPreset {
  id: string;
  company: string;
  industry: string;
  stage: string;
  contact: string;
  location: string;
  stack: string;
  factors: ScoreRequest;
  note: string;
}

export interface WorkflowStageItem {
  step: string;
  title: string;
  endpoint: string;
  summary: string;
  outcome: string;
}

export interface ArchitectureSpecItem {
  layer: string;
  detail: string;
}

const MONTH_NAMES = [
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
];

export function formatShortMonth(ym: string): string {
  const [year, month] = ym.split("-");
  const idx = Number(month) - 1;
  if (!Number.isFinite(idx) || idx < 0 || idx > 11 || !year) return ym;
  return `${MONTH_NAMES[idx]} '${year.slice(-2)}`;
}

export function formatCompactUsd(value: number): string {
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1_000) return `$${(value / 1_000).toFixed(1)}k`;
  return `$${Math.round(value)}`;
}

export function formatExactUsd(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
}

/**
 * Mirrors app/services/revenue_service.py OLS Linear Regression over monthly totals
 * from SAMPLE_SALES_RECORDS so the landing specimen matches real model math.
 */
export function computeSampleForecast(horizonMonths: 3 | 6 | 12): ForecastComputation {
  const monthlyMap = new Map<string, number>();
  let totalClosed = 0;

  for (const record of SAMPLE_SALES_RECORDS) {
    const ym = record.sale_date.slice(0, 7);
    monthlyMap.set(ym, (monthlyMap.get(ym) ?? 0) + record.amount);
    totalClosed += record.amount;
  }

  const sortedMonths = Array.from(monthlyMap.keys()).sort();
  const historical: ForecastSeriesPoint[] = sortedMonths.map((ym) => ({
    month: ym,
    label: formatShortMonth(ym),
    revenue: Math.round(monthlyMap.get(ym) ?? 0),
    kind: "historical",
  }));

  const n = historical.length;
  const xs = historical.map((_, i) => i);
  const ys = historical.map((pt) => pt.revenue);
  const meanX = xs.reduce((a, b) => a + b, 0) / Math.max(1, n);
  const meanY = ys.reduce((a, b) => a + b, 0) / Math.max(1, n);

  let numerator = 0;
  let denominator = 0;
  for (let i = 0; i < n; i++) {
    numerator += (xs[i] - meanX) * (ys[i] - meanY);
    denominator += (xs[i] - meanX) ** 2;
  }
  const slope = denominator > 0 ? numerator / denominator : 0;
  const intercept = meanY - slope * meanX;

  const lastYm = sortedMonths[sortedMonths.length - 1] ?? "2026-12";
  const [startYear, startMonth] = lastYm.split("-").map(Number);
  let y = startYear || 2026;
  let m = startMonth || 12;

  const forecast: ForecastSeriesPoint[] = [];
  for (let step = 0; step < horizonMonths; step++) {
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
    const ym = `${y}-${String(m).padStart(2, "0")}`;
    const predicted = Math.max(0, Math.round(intercept + slope * (n + step)));
    forecast.push({
      month: ym,
      label: formatShortMonth(ym),
      revenue: predicted,
      kind: "forecast",
    });
  }

  const totalProjected = forecast.reduce((sum, pt) => sum + pt.revenue, 0);

  return {
    historical,
    forecast,
    totalClosed,
    dealCount: SAMPLE_SALES_RECORDS.length,
    totalProjected,
    monthlySlope: Math.round(slope),
  };
}

export const FACTOR_DEFINITIONS: Array<{
  key: keyof ScoreRequest;
  label: string;
  hint: string;
}> = [
  {
    key: "company_growth",
    label: "Company growth",
    hint: "Headcount expansion and momentum",
  },
  {
    key: "industry_match",
    label: "Industry match",
    hint: "Alignment with core B2B verticals",
  },
  {
    key: "technology_alignment",
    label: "Technology alignment",
    hint: "Compatibility across cloud and data stack",
  },
  {
    key: "business_need",
    label: "Business need",
    hint: "Urgency of workflow or pipeline bottlenecks",
  },
  {
    key: "engagement_level",
    label: "Buyer engagement",
    hint: "Sponsor access and meeting cadence",
  },
];

export const SCORING_PRESETS: ScoringPreset[] = [
  {
    id: "novatech",
    company: SAMPLE_PROSPECTS[0].company_name,
    industry: SAMPLE_PROSPECTS[0].industry,
    stage: SAMPLE_PROSPECTS[0].status ?? "Qualified",
    contact: SAMPLE_PROSPECTS[0].contact_person ?? "",
    location: SAMPLE_PROSPECTS[0].location ?? "",
    stack: SAMPLE_PROSPECTS[0].technology_stack ?? "",
    factors: {
      company_growth: 9,
      industry_match: 9,
      technology_alignment: 9,
      business_need: 8,
      engagement_level: 8,
    },
    note: "Send data pipeline architecture scope and schedule technical review with Arjun Mehta.",
  },
  {
    id: "meridian",
    company: SAMPLE_PROSPECTS[2].company_name,
    industry: SAMPLE_PROSPECTS[2].industry,
    stage: SAMPLE_PROSPECTS[2].status ?? "Proposal",
    contact: SAMPLE_PROSPECTS[2].contact_person ?? "",
    location: SAMPLE_PROSPECTS[2].location ?? "",
    stack: SAMPLE_PROSPECTS[2].technology_stack ?? "",
    factors: {
      company_growth: 8,
      industry_match: 9,
      technology_alignment: 8,
      business_need: 9,
      engagement_level: 8,
    },
    note: "Confirm HIPAA compliance checklist and HL7 FHIR integration timeline before proposal review.",
  },
  {
    id: "polaris",
    company: SAMPLE_PROSPECTS[4].company_name,
    industry: SAMPLE_PROSPECTS[4].industry,
    stage: SAMPLE_PROSPECTS[4].status ?? "Qualified",
    contact: SAMPLE_PROSPECTS[4].contact_person ?? "",
    location: SAMPLE_PROSPECTS[4].location ?? "",
    stack: SAMPLE_PROSPECTS[4].technology_stack ?? "",
    factors: {
      company_growth: 7,
      industry_match: 7,
      technology_alignment: 6,
      business_need: 8,
      engagement_level: 6,
    },
    note: "Run telemetry pilot scoping call to confirm MQTT sensor throughput requirements.",
  },
  {
    id: "greenleaf",
    company: SAMPLE_PROSPECTS[1].company_name,
    industry: SAMPLE_PROSPECTS[1].industry,
    stage: SAMPLE_PROSPECTS[1].status ?? "Contacted",
    contact: SAMPLE_PROSPECTS[1].contact_person ?? "",
    location: SAMPLE_PROSPECTS[1].location ?? "",
    stack: SAMPLE_PROSPECTS[1].technology_stack ?? "",
    factors: {
      company_growth: 6,
      industry_match: 6,
      technology_alignment: 4,
      business_need: 5,
      engagement_level: 3,
    },
    note: "Re-qualify dispatch automation budget and confirm European ops stakeholder ownership.",
  },
];

/** Mirrors app/services/scoring_service.py score calculation and priority thresholds. */
export function evaluateFactors(factors: ScoreRequest): {
  totalScore: number;
  priority: "High" | "Medium" | "Low";
  estimatedWinBand: number;
} {
  const sum =
    factors.company_growth +
    factors.industry_match +
    factors.technology_alignment +
    factors.business_need +
    factors.engagement_level;
  const totalScore = Math.round((sum / 50) * 100);
  const priority: "High" | "Medium" | "Low" =
    totalScore >= 80 ? "High" : totalScore >= 50 ? "Medium" : "Low";
  const weighted =
    factors.engagement_level * 0.28 +
    factors.business_need * 0.24 +
    factors.technology_alignment * 0.2 +
    factors.industry_match * 0.16 +
    factors.company_growth * 0.12;
  const estimatedWinBand = Math.min(96, Math.max(8, Math.round(weighted * 9.4)));
  return { totalScore, priority, estimatedWinBand };
}

export const WORKFLOW_STAGES: WorkflowStageItem[] = [
  {
    step: "1",
    title: "Prospect ledger & HubSpot sync",
    endpoint: "/api/leads · /api/crm",
    summary:
      "Maintain B2B company records, technology stacks, and pipeline stages, or run pull, push, and bidirectional HubSpot synchronization.",
    outcome: "Single account record",
  },
  {
    step: "2",
    title: "Company briefs & call intelligence",
    endpoint: "/api/analysis · /api/conversations",
    summary:
      "Generate structured company needs and opportunities, and upload meeting audio for transcription, summary, and action extraction.",
    outcome: "Verified account context",
  },
  {
    step: "3",
    title: "Conversion scoring & outreach drafts",
    endpoint: "/api/scoring · /api/outreach",
    summary:
      "Rate five qualification factors through the RandomForest classifier, then draft tailored emails by tone and service offering.",
    outcome: "Prioritized follow-up queue",
  },
  {
    step: "4",
    title: "Linear Regression outlook & AI Analyst",
    endpoint: "/api/revenue · /api/chat",
    summary:
      "Fit closed monthly revenue across 3, 6, or 12 months, rank rep performance, and query live pipeline data through LangGraph.",
    outcome: "Defensible quarterly call",
  },
];

export const ARCHITECTURE_SPECS: ArchitectureSpecItem[] = [
  {
    layer: "Revenue forecasting",
    detail: "scikit-learn LinearRegression fitted on closed monthly sales (3+ months history)",
  },
  {
    layer: "Conversion probability",
    detail: "RandomForestClassifier (conversion_model.joblib) over 5 scored deal dimensions",
  },
  {
    layer: "Agentic analyst",
    detail: "LangGraph stateful workflow backed by Google GenAI and Groq with account citations",
  },
  {
    layer: "API & data layer",
    detail: "FastAPI routers, Pydantic schema validation, SQLAlchemy ORM, and PostgreSQL",
  },
  {
    layer: "CRM & meeting intake",
    detail: "HubSpot bidirectional sync and audio transcription up to 25 MB (.mp3, .wav, .m4a, .flac)",
  },
  {
    layer: "Client interface",
    detail: "React 19, TypeScript, TanStack Query & Table, and Astryx neutral design tokens",
  },
];

