import { apiClient } from "./client";
import type {
  ActionItem,
  ConversationSummaryRequest,
  ConversationSummaryResponse,
  CRMSyncLog,
  RecentActivity,
  SalesInteraction,
} from "../types/conversations";

export async function getCRMSyncLogs(leadId: number): Promise<CRMSyncLog[]> {
  const response = await apiClient.get<CRMSyncLog[]>(`/api/crm/sync/${leadId}`);
  return response.data;
}

export async function syncCRM(leadId: number): Promise<CRMSyncLog> {
  const response = await apiClient.post<CRMSyncLog>(`/api/crm/sync/${leadId}`);
  return response.data;
}

export async function getSalesInteractions(
  leadId: number,
): Promise<SalesInteraction[]> {
  const response = await apiClient.get<SalesInteraction[]>(
    `/api/interactions/${leadId}`,
  );
  return response.data;
}

export async function summarizeConversation(
  payload: ConversationSummaryRequest,
): Promise<ConversationSummaryResponse> {
  const response = await apiClient.post<ConversationSummaryResponse>(
    "/api/conversations/summarize",
    payload,
  );
  return response.data;
}

export async function updateActionItem(
  interactionId: number,
  actionItemId: number,
  completed: boolean,
): Promise<ActionItem> {
  const response = await apiClient.patch<ActionItem>(
    `/api/interactions/${interactionId}/action-items`,
    { action_item_id: actionItemId, completed },
  );
  return response.data;
}

export async function getRecentActivity(
  leadId: number,
): Promise<RecentActivity[]> {
  const response = await apiClient.get<RecentActivity[]>(
    `/api/activity/${leadId}`,
  );
  return response.data;
}
