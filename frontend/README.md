# SalesGenie AI frontend

React 18, TypeScript, Vite, and Tailwind CSS frontend for authenticated lead management and Milestone 3 conversation intelligence.

## Run locally

```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```

Set `VITE_API_BASE_URL` to the FastAPI server origin if it is not `http://localhost:8000`. Authentication uses the backend's `/api/auth/login`, `/api/auth/register`, and `/api/auth/me` endpoints. The Axios client adds the stored JWT as a Bearer token and routes are protected by `ProtectedRoute`.

The conversations view is available at `/conversations` and `/leads/:id/conversations`.

## Milestone 3 API contract

The frontend expects these authenticated endpoints:

| Method | Path | Expected response |
|---|---|---|
| `GET` | `/crm/sync/{lead_id}` | `CRMSyncLog[]` |
| `POST` | `/crm/sync/{lead_id}` | A `CRMSyncLog` |
| `GET` | `/interactions/{lead_id}` | `SalesInteraction[]` |
| `POST` | `/conversations/summarize` | A structured summary, `interaction_id`, discussion points, and action items |
| `PATCH` | `/interactions/{interaction_id}/action-items` | Updated `ActionItem`; request includes `action_item_id` and `completed` |
| `GET` | `/activity/{lead_id}` | `RecentActivity[]` |

These CRM, interaction, and activity routes are not present in the current FastAPI backend. Their failures are shown to the user; the frontend does not substitute mock records.
