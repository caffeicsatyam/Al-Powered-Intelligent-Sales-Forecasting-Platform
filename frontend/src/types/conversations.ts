export type CRMPlatform = "Salesforce" | "HubSpot";
export type CRMStatus =
  | "Synced"
  | "Added"
  | "Updated"
  | "Moved"
  | "New"
  | "Failed"
  | "Pending";
export type InteractionType = "Discovery Call" | "Demo" | "Follow-up";
export type ActivityType =
  | "email_opened"
  | "discovery_call"
  | "demo_scheduled"
  | "internal_note"
  | "outreach_sent";

export interface CRMSyncLog {
  sync_id: number;
  lead_id: number;
  crm_platform: CRMPlatform;
  sync_status: CRMStatus;
  timestamp: string;
  message?: string | null;
  previous_stage?: string | null;
  current_stage?: string | null;
}

export interface ActionItem {
  action_item_id: number;
  description: string;
  assigned_to: string;
  due_date: string | null;
  completed: boolean;
}

export interface SalesInteraction {
  interaction_id: number;
  lead_id: number;
  interaction_type: InteractionType;
  contact_name: string;
  contact_role: string | null;
  company_name: string;
  duration_minutes: number | null;
  timestamp: string;
  summary: string;
  key_discussion_points: string[];
  action_items: ActionItem[];
}

export interface RecentActivity {
  activity_id: number;
  lead_id: number;
  activity_type: ActivityType;
  title: string;
  description?: string | null;
  timestamp: string;
}

export interface ConversationSummaryRequest {
  lead_id: number;
  interaction_type: InteractionType;
  transcript: string;
}

export interface ConversationSummaryResponse {
  interaction_id: number;
  summary: string;
  key_discussion_points: string[];
  action_items: ActionItem[];
  contact_name?: string | null;
  contact_role?: string | null;
  company_name?: string | null;
  duration_minutes?: number | null;
  timestamp?: string;
  interaction_type?: InteractionType;
}
