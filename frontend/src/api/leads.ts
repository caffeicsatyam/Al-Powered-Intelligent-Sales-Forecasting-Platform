import { apiClient } from "./client";
import type { Lead } from "../types/lead";

export async function getLeads(): Promise<Lead[]> {
  const response = await apiClient.get<Lead[]>("/api/leads/");
  return response.data;
}

export async function getLead(leadId: number): Promise<Lead> {
  const response = await apiClient.get<Lead>(`/api/leads/${leadId}`);
  return response.data;
}
