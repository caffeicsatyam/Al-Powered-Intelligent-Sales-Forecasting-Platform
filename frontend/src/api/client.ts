import type {
  AuthTokenResponse,
  AuthUser,
  ChatAskRequest,
  ChatAskResponse,
  ChatSessionDetail,
  ChatSessionSummary,
  CompanyAnalysis,
  ConversationTranscribeResponse,
  ConversationUploadResponse,
  CRMConnectResponse,
  CRMStatusResponse,
  CRMSyncDirection,
  CRMSyncLogRecord,
  CRMSyncResponse,
  EmailGenerationRequest,
  Lead,
  LeadCreatePayload,
  LeadScoreRecord,
  LeadUpdatePayload,
  LoginPayload,
  OutreachEmailRecord,
  OutreachRecommendationRecord,
  RegisterPayload,
  RevenueForecastResponse,
  SalesPerformanceResponse,
  SalesRecord,
  SalesRecordCreatePayload,
  ScoreRequest,
} from "../types/sales";

const ACCESS_TOKEN_KEY = "salesgenie_access_token";
const REFRESH_TOKEN_KEY = "salesgenie_refresh_token";

let onUnauthorizedCallback: (() => void) | null = null;
let inflightRefresh: Promise<boolean> | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorizedCallback = handler;
}

export function getStoredAccessToken(): string | null {
  try {
    return window.sessionStorage.getItem(ACCESS_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function getStoredRefreshToken(): string | null {
  try {
    return window.sessionStorage.getItem(REFRESH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredAuth(tokens: Pick<AuthTokenResponse, "access_token" | "refresh_token">): void {
  try {
    window.sessionStorage.setItem(ACCESS_TOKEN_KEY, tokens.access_token);
    window.sessionStorage.setItem(REFRESH_TOKEN_KEY, tokens.refresh_token);
  } catch {
    // Ignore storage errors in restricted contexts.
  }
}

export function clearStoredAuth(): void {
  try {
    window.sessionStorage.removeItem(ACCESS_TOKEN_KEY);
    window.sessionStorage.removeItem(REFRESH_TOKEN_KEY);
  } catch {
    // Ignore storage errors in restricted contexts.
  }
}

export class ApiError extends Error {
  status: number;
  detail: string;

  constructor(status: number, detail: string) {
    super(detail);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

async function parseErrorDetail(response: Response): Promise<string> {
  try {
    const data = await response.json();
    if (typeof data?.detail === "string") {
      return data.detail;
    }
    if (Array.isArray(data?.detail)) {
      return data.detail
        .map((item: { loc?: unknown[]; msg?: string }) => {
          const field = Array.isArray(item.loc)
            ? String(item.loc[item.loc.length - 1] ?? "field")
            : "field";
          return `${field}: ${item.msg ?? "invalid value"}`;
        })
        .join("; ");
    }
    return `Request failed with status ${response.status}`;
  } catch {
    return response.statusText || `Request failed with status ${response.status}`;
  }
}

async function tryRefreshTokens(): Promise<boolean> {
  if (inflightRefresh) {
    return inflightRefresh;
  }

  const refreshToken = getStoredRefreshToken();
  if (!refreshToken) {
    return false;
  }

  inflightRefresh = (async () => {
    try {
      const response = await fetch("/api/auth/refresh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: refreshToken }),
      });
      if (!response.ok) {
        clearStoredAuth();
        return false;
      }
      const data = (await response.json()) as AuthTokenResponse;
      setStoredAuth(data);
      return true;
    } catch {
      return false;
    } finally {
      inflightRefresh = null;
    }
  })();

  return inflightRefresh;
}

function buildAuthHeaders(extra?: HeadersInit, includeJson = true): Headers {
  const headers = new Headers(extra);
  if (includeJson && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const token = getStoredAccessToken();
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  return headers;
}

async function authenticatedFetch(
  url: string,
  options?: RequestInit,
  includeJson = true,
  allowRefresh = true
): Promise<Response> {
  const isAuthEndpoint = url.startsWith("/api/auth/");
  const doFetch = () =>
    fetch(url, {
      ...options,
      headers: buildAuthHeaders(options?.headers, includeJson),
    });

  let response = await doFetch();
  if (response.status === 401 && allowRefresh && !isAuthEndpoint) {
    const refreshed = await tryRefreshTokens();
    if (refreshed) {
      response = await doFetch();
    } else {
      clearStoredAuth();
      onUnauthorizedCallback?.();
    }
  }
  return response;
}

async function requestJson<T>(
  url: string,
  options?: RequestInit,
  allowRefresh = true
): Promise<T> {
  const response = await authenticatedFetch(url, options, true, allowRefresh);

  if (!response.ok) {
    const detail = await parseErrorDetail(response);
    throw new ApiError(response.status, detail);
  }

  return (await response.json()) as T;
}

async function requestOptionalJson<T>(url: string): Promise<T | null> {
  const response = await authenticatedFetch(url, undefined, false, true);
  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    const detail = await parseErrorDetail(response);
    throw new ApiError(response.status, detail);
  }
  return (await response.json()) as T;
}

export const api = {
  async checkHealth(): Promise<{ status: string }> {
    return requestJson<{ status: string }>("/health", undefined, false);
  },

  /* ── Authentication ── */

  async register(payload: RegisterPayload): Promise<AuthUser> {
    return requestJson<AuthUser>(
      "/api/auth/register",
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
      false
    );
  },

  async login(payload: LoginPayload): Promise<AuthTokenResponse> {
    const data = await requestJson<AuthTokenResponse>(
      "/api/auth/login",
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
      false
    );
    setStoredAuth(data);
    return data;
  },

  async refreshSession(refreshToken: string): Promise<AuthTokenResponse> {
    const data = await requestJson<AuthTokenResponse>(
      "/api/auth/refresh",
      {
        method: "POST",
        body: JSON.stringify({ refresh_token: refreshToken }),
      },
      false
    );
    setStoredAuth(data);
    return data;
  },

  async logout(): Promise<void> {
    const refreshToken = getStoredRefreshToken();
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: refreshToken }),
      });
    } catch {
      // Clear local session even if the server is momentarily unreachable.
    } finally {
      clearStoredAuth();
    }
  },

  async getMe(): Promise<AuthUser> {
    let response = await authenticatedFetch("/api/auth/me", undefined, false, false);
    if (response.status === 401 && (await tryRefreshTokens())) {
      response = await authenticatedFetch("/api/auth/me", undefined, false, false);
    }
    if (!response.ok) {
      const detail = await parseErrorDetail(response);
      throw new ApiError(response.status, detail);
    }
    return (await response.json()) as AuthUser;
  },

  async listLeads(params?: {
    search?: string;
    status?: string;
    limit?: number;
  }): Promise<Lead[]> {
    const query = new URLSearchParams();
    if (params?.search?.trim()) query.set("search", params.search.trim());
    if (params?.status?.trim()) query.set("status", params.status.trim());
    query.set("limit", String(params?.limit ?? 200));
    return requestJson<Lead[]>(`/api/leads/?${query.toString()}`);
  },

  async createLead(payload: LeadCreatePayload): Promise<Lead> {
    return requestJson<Lead>("/api/leads/", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async updateLead(leadId: number, payload: LeadUpdatePayload): Promise<Lead> {
    return requestJson<Lead>(`/api/leads/${leadId}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  async deleteLead(leadId: number): Promise<{ message: string }> {
    return requestJson<{ message: string }>(`/api/leads/${leadId}`, {
      method: "DELETE",
    });
  },

  async getLatestAnalysis(leadId: number): Promise<CompanyAnalysis | null> {
    return requestOptionalJson<CompanyAnalysis>(
      `/api/analysis/${leadId}/latest`
    );
  },

  async runAnalysis(leadId: number): Promise<CompanyAnalysis> {
    return requestJson<CompanyAnalysis>(`/api/analysis/${leadId}`, {
      method: "POST",
    });
  },

  async getLatestScore(leadId: number): Promise<LeadScoreRecord | null> {
    return requestOptionalJson<LeadScoreRecord>(`/api/scoring/${leadId}`);
  },

  async predictScore(
    leadId: number,
    payload: ScoreRequest
  ): Promise<LeadScoreRecord> {
    return requestJson<LeadScoreRecord>(`/api/scoring/predict/${leadId}`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async listEmails(leadId: number): Promise<OutreachEmailRecord[]> {
    return requestJson<OutreachEmailRecord[]>(`/api/outreach/${leadId}`);
  },

  async generateEmail(
    leadId: number,
    payload: EmailGenerationRequest
  ): Promise<OutreachEmailRecord> {
    return requestJson<OutreachEmailRecord>(
      `/api/outreach/generate/${leadId}`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );
  },

  async generateRecommendation(
    leadId: number
  ): Promise<OutreachRecommendationRecord> {
    return requestJson<OutreachRecommendationRecord>(
      `/api/outreach/recommend/${leadId}`,
      {
        method: "POST",
      }
    );
  },

  /* ── Conversation Upload & Transcription ── */

  async uploadConversation(
    leadId: number,
    meetingTitle: string,
    audio: File
  ): Promise<ConversationUploadResponse> {
    const form = new FormData();
    form.append("lead_id", String(leadId));
    form.append("meeting_title", meetingTitle);
    form.append("audio", audio);

    const response = await authenticatedFetch(
      "/api/conversations/upload",
      {
        method: "POST",
        body: form,
      },
      false,
      true
    );

    if (!response.ok) {
      const detail = await parseErrorDetail(response);
      throw new ApiError(response.status, detail);
    }

    return (await response.json()) as ConversationUploadResponse;
  },

  async transcribeConversation(
    conversationId: number
  ): Promise<ConversationTranscribeResponse> {
    return requestJson<ConversationTranscribeResponse>(
      `/api/conversations/${conversationId}/transcribe`,
      { method: "POST" }
    );
  },

  /* ── CRM Integration (HubSpot) ── */

  async connectCRM(provider: string): Promise<CRMConnectResponse> {
    const query = new URLSearchParams();
    query.set("provider", provider);

    return requestJson<CRMConnectResponse>(
      `/api/crm/connect?${query.toString()}`,
      { method: "POST" }
    );
  },

  async disconnectCRM(provider: string): Promise<CRMConnectResponse> {
    const query = new URLSearchParams();
    query.set("provider", provider);

    return requestJson<CRMConnectResponse>(
      `/api/crm/disconnect?${query.toString()}`,
      { method: "POST" }
    );
  },

  async getCRMStatus(provider: string): Promise<CRMStatusResponse | null> {
    const query = new URLSearchParams();
    query.set("provider", provider);
    return requestOptionalJson<CRMStatusResponse>(
      `/api/crm/status?${query.toString()}`
    );
  },

  async getCRMLogs(
    provider: string,
    limit = 50
  ): Promise<CRMSyncLogRecord[]> {
    const query = new URLSearchParams();
    query.set("provider", provider);
    query.set("limit", String(limit));
    return requestJson<CRMSyncLogRecord[]>(
      `/api/crm/logs?${query.toString()}`
    );
  },

  async syncCRM(
    provider: string,
    direction: CRMSyncDirection = "pull",
    leadIds?: number[]
  ): Promise<CRMSyncResponse> {
    const query = new URLSearchParams();
    query.set("provider", provider);
    query.set("direction", direction);
    return requestJson<CRMSyncResponse>(
      `/api/crm/sync?${query.toString()}`,
      {
        method: "POST",
        ...(leadIds ? { body: JSON.stringify({ lead_ids: leadIds }) } : {}),
      }
    );
  },

  /* ── Revenue Forecasting & Sales Performance ── */

  async listSalesRecords(limit = 200): Promise<SalesRecord[]> {
    const query = new URLSearchParams();
    query.set("limit", String(limit));
    return requestJson<SalesRecord[]>(
      `/api/revenue/records?${query.toString()}`
    );
  },

  async createSalesRecord(
    payload: SalesRecordCreatePayload
  ): Promise<SalesRecord> {
    return requestJson<SalesRecord>("/api/revenue/records", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async getRevenueForecast(months = 3): Promise<RevenueForecastResponse> {
    const query = new URLSearchParams();
    query.set("months", String(months));
    return requestJson<RevenueForecastResponse>(
      `/api/revenue/forecast?${query.toString()}`
    );
  },

  async getSalesPerformance(params?: {
    start_date?: string;
    end_date?: string;
    top_n?: number;
  }): Promise<SalesPerformanceResponse> {
    const query = new URLSearchParams();
    if (params?.start_date) query.set("start_date", params.start_date);
    if (params?.end_date) query.set("end_date", params.end_date);
    if (params?.top_n) query.set("top_n", String(params.top_n));
    const qs = query.toString();
    return requestJson<SalesPerformanceResponse>(
      qs ? `/api/performance/sales?${qs}` : "/api/performance/sales"
    );
  },

  /* ── AI Account & Conversation Analyst Chat ── */

  async listChatSessions(limit = 30): Promise<ChatSessionSummary[]> {
    const query = new URLSearchParams();
    query.set("limit", String(limit));
    return requestJson<ChatSessionSummary[]>(
      `/api/chat/sessions?${query.toString()}`
    );
  },

  async createChatSession(payload?: {
    title?: string | null;
    active_lead_id?: number | null;
  }): Promise<ChatSessionSummary> {
    return requestJson<ChatSessionSummary>("/api/chat/sessions", {
      method: "POST",
      body: JSON.stringify(payload ?? {}),
    });
  },

  async getChatSession(sessionId: number): Promise<ChatSessionDetail> {
    return requestJson<ChatSessionDetail>(`/api/chat/sessions/${sessionId}`);
  },

  async deleteChatSession(sessionId: number): Promise<{ message: string }> {
    return requestJson<{ message: string }>(`/api/chat/sessions/${sessionId}`, {
      method: "DELETE",
    });
  },

  async askAnalyst(payload: ChatAskRequest): Promise<ChatAskResponse> {
    return requestJson<ChatAskResponse>("/api/chat/ask", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
};
