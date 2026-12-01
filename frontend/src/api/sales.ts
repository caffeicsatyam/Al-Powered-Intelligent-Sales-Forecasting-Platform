import { apiClient } from "./client";
import type {
  LeadScore,
  OutreachEmail,
  OutreachRecommendation,
} from "../types/lead";

export interface ScoreFactors {
  company_growth: number;
  industry_match: number;
  technology_alignment: number;
  business_need: number;
  engagement_level: number;
}

export interface EmailGenerationOptions {
  tone: string;
  service_offered: string;
  additional_context?: string;
}

export async function scoreLead(
  leadId: number,
  factors: ScoreFactors,
): Promise<LeadScore> {
  const response = await apiClient.post<LeadScore>(
    `/api/scoring/predict/${leadId}`,
    factors,
  );
  return response.data;
}

export async function generateOutreachEmail(
  leadId: number,
  options: EmailGenerationOptions,
): Promise<OutreachEmail> {
  const response = await apiClient.post<OutreachEmail>(
    `/api/outreach/generate/${leadId}`,
    options,
  );
  return response.data;
}

export async function getOutreachRecommendation(
  leadId: number,
): Promise<OutreachRecommendation> {
  const response = await apiClient.post<OutreachRecommendation>(
    `/api/outreach/recommend/${leadId}`,
  );
  return response.data;
}
