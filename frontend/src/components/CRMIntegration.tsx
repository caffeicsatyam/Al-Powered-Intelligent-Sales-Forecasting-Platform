import { useState, useCallback } from "react";
import { api } from "../api/client";
import type { CRMStatusResponse, CRMSyncResponse } from "../types/sales";
import { DatabaseIcon, CloudIcon, RefreshIcon, LinkIcon } from "./Icons";

interface CRMIntegrationProps {
  onNotify: (msg: string) => void;
}

const CRM_PROVIDERS = [
  { value: "hubspot", label: "HubSpot CRM" },
] as const;

type CRMProviderValue = typeof CRM_PROVIDERS[number]["value"];

export function CRMIntegration({ onNotify }: CRMIntegrationProps) {
  const [provider, setProvider] = useState<CRMProviderValue>("hubspot");
  const [connecting, setConnecting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [status, setStatus] = useState<CRMStatusResponse | null>(null);
  const [lastSync, setLastSync] = useState<CRMSyncResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadStatus = useCallback(async () => {
    try {
      const res = await api.getCRMStatus(provider);
      setStatus(res);
    } catch {
      setStatus(null);
    }
  }, [provider]);

  const handleConnect = useCallback(async () => {
    setError(null);
    setConnecting(true);
    try {
      await api.connectCRM(provider);
      setLastSync(null);
      await loadStatus();
      onNotify(`Connected to ${provider}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to connect to CRM.");
    } finally {
      setConnecting(false);
    }
  }, [provider, loadStatus, onNotify]);

  const handleSync = useCallback(async () => {
    setError(null);
    setSyncing(true);
    try {
      const res = await api.syncCRM(provider);
      setLastSync(res);
      await loadStatus();
      onNotify(`CRM sync completed: ${res.created} created, ${res.updated} updated.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "CRM sync failed.");
    } finally {
      setSyncing(false);
    }
  }, [provider, loadStatus, onNotify]);

  const isConnected = status?.is_connected ?? false;

  return (
    <section className="panel" aria-label="CRM Integration">
      <div className="panel-header">
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <DatabaseIcon size={18} style={{ color: "var(--accent-ink)" }} />
          <div>
            <h3 className="panel-title">CRM Integration</h3>
            <p className="panel-subtitle">
              Connect your HubSpot account to sync contacts into your lead
              database.
            </p>
          </div>
        </div>
      </div>

      <div className="panel-body" style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 18 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="form-field">
            <span className="form-label">CRM Provider</span>
            <select
              className="form-select"
              value={provider}
              onChange={(e) => setProvider(e.target.value as CRMProviderValue)}
            >
              {CRM_PROVIDERS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <span className="form-label">Authentication</span>
            <span style={{ fontSize: "var(--text-xs)", color: "var(--ink-muted)" }}>
              HubSpot is authenticated with the server-side `HUBSPOT_SERVICE_KEY`.
            </span>
          </div>

          {error && (
            <div className="alert-banner alert-error" role="alert">
              <span>{error}</span>
            </div>
          )}

          <div style={{ display: "flex", gap: 10 }}>
            <button
              type="button"
              className="btn btn-primary"
              disabled={connecting}
              onClick={handleConnect}
            >
              {connecting ? (
                <>
                  <RefreshIcon size={14} style={{ animation: "spin 1s linear infinite" }} />
                  Connecting...
                </>
              ) : (
                <>
                  <LinkIcon size={15} />
                  Connect CRM
                </>
              )}
            </button>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, padding: 14, borderRadius: "var(--radius-md)", background: isConnected ? "var(--signal-positive-bg)" : "var(--bg-surface-subtle)", border: `1px solid ${isConnected ? "var(--signal-positive-border)" : "var(--border-hairline)"}` }}>
            <div style={{ width: 10, height: 10, borderRadius: "50%", background: isConnected ? "var(--signal-positive)" : "var(--ink-muted)" }} />
            <div>
              <div style={{ fontWeight: 700, fontSize: "var(--text-sm)", color: "var(--ink-primary)" }}>
                {provider.toUpperCase()} Connection
              </div>
              <div style={{ fontSize: "var(--text-xs)", color: "var(--ink-secondary)" }}>
                {isConnected ? "Connected" : "Not connected"}
              </div>
            </div>
          </div>

          {status?.connected_at && isConnected && (
            <div style={{ display: "flex", flexDirection: "column", gap: 8, fontSize: "var(--text-xs)", color: "var(--ink-secondary)" }}>
              <div>
                <span style={{ fontWeight: 600 }}>Connected:</span>{" "}
                {new Date(status.connected_at).toLocaleString()}
              </div>
              {status.last_synced_at && (
                <div>
                  <span style={{ fontWeight: 600 }}>Last synced:</span>{" "}
                  {new Date(status.last_synced_at).toLocaleString()}
                </div>
              )}
            </div>
          )}

          <div style={{ display: "flex", gap: 10 }}>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={!isConnected || syncing}
              onClick={handleSync}
            >
              {syncing ? (
                <>
                  <RefreshIcon size={14} style={{ animation: "spin 1s linear infinite" }} />
                  Syncing...
                </>
              ) : (
                <>
                  <CloudIcon size={15} />
                  Sync Contacts
                </>
              )}
            </button>

            {!isConnected && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setError("Connect to HubSpot first before syncing.");
                }}
              >
                Connect first
              </button>
            )}
          </div>

          {lastSync && (
            <div style={{ padding: 12, borderRadius: "var(--radius-md)", background: "var(--bg-surface-subtle)", border: "1px solid var(--border-hairline)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 16, fontSize: "var(--text-xs)", color: "var(--ink-secondary)", marginBottom: 6 }}>
                <div>
                  <div style={{ fontSize: "var(--text-xs)", color: "var(--ink-muted)" }}>Total contacts</div>
                  <div style={{ fontWeight: 700, color: "var(--ink-primary)" }}>{lastSync.total_contacts}</div>
                </div>
                <div>
                  <div style={{ fontSize: "var(--text-xs)", color: "var(--ink-muted)" }}>Created</div>
                  <div style={{ fontWeight: 700, color: "var(--signal-positive)" }}>{lastSync.created}</div>
                </div>
                <div>
                  <div style={{ fontSize: "var(--text-xs)", color: "var(--ink-muted)" }}>Updated</div>
                  <div style={{ fontWeight: 700, color: "var(--accent-ink)" }}>{lastSync.updated}</div>
                </div>
              </div>
              <div style={{ fontSize: "var(--text-xs)", color: "var(--ink-muted)" }}>
                {lastSync.message}
              </div>
            </div>
          )}

          {!isConnected && (
            <div style={{ display: "flex", flexDirection: "column", gap: 8, padding: 16, border: "1px dashed var(--border-hairline)", borderRadius: "var(--radius-md)", background: "var(--bg-surface-subtle)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <CloudIcon size={14} style={{ color: "var(--ink-muted)" }} />
                <span style={{ fontSize: "var(--text-sm)", color: "var(--ink-secondary)" }}>
                  Configure a HubSpot private app token as `HUBSPOT_SERVICE_KEY` on the server. Get one at{" "}
                  <a href="https://developers.hubspot.com/docs/apps/private-apps" target="_blank" rel="noreferrer" style={{ color: "var(--accent-ink)", textDecoration: "underline" }}>
                    developers.hubspot.com
                  </a>
                </span>
              </div>
              <span style={{ fontSize: "var(--text-xs)", color: "var(--ink-muted)" }}>
                Requires `contacts` scope (read/write).
              </span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
