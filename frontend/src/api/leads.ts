import { apiClient } from "./client";
import type { CompanyAnalysis, Lead, LeadCreate } from "../types/lead";

export async function getLeads(): Promise<Lead[]> {
  const pageSize = 200;
  const leads: Lead[] = [];

  for (let skip = 0; ; skip += pageSize) {
    const response = await apiClient.get<Lead[]>("/api/leads/", {
      params: { skip, limit: pageSize },
    });
    leads.push(...response.data);
    if (response.data.length < pageSize) return leads;
  }
}

export async function createLead(payload: LeadCreate): Promise<Lead> {
  const response = await apiClient.post<Lead>("/api/leads/", payload);
  return response.data;
}

export async function getLead(leadId: number): Promise<Lead> {
  const response = await apiClient.get<Lead>(`/api/leads/${leadId}`);
  return response.data;
}

export async function analyzeLead(leadId: number): Promise<CompanyAnalysis> {
  const response = await apiClient.post<CompanyAnalysis>(
    `/api/analysis/${leadId}`,
  );
  return response.data;
}
