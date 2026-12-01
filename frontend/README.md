# SalesGenie AI frontend

React 18, TypeScript, Vite, and Tailwind CSS frontend for authenticated lead management, outreach generation, conversation intelligence, and sales dashboards.

## Run locally

```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```

Set `VITE_API_BASE_URL` to the FastAPI server origin if it is not `http://localhost:8000`. Authentication uses the backend's `/api/auth/login`, `/api/auth/register`, and `/api/auth/me` endpoints. The Axios client adds the stored JWT as a Bearer token and routes are protected by `ProtectedRoute`.

The authenticated workspace has Leads (`/leads`), Outreach (`/outreach`),
Conversations (`/conversations`), and Dashboard (`/dashboard`) tabs. The
legacy `/leads/:id/conversations` route remains available. The selected lead
is shared across workspace tabs.

## Backend JWT configuration

The backend signs bearer access tokens with PyJWT and HS256. Copy the
repository-root `.env.example` to `.env`, then set `JWT_SECRET_KEY` to a
cryptographically random value. Generate one from the repository root with:

```powershell
python -c "import secrets; print(secrets.token_urlsafe(32))"
```

`JWT_ACCESS_TOKEN_EXPIRE_MINUTES` defaults to 15 and accepts values from 1 to
30. Tokens include `sub`, `iat`, and `exp`; decoding restricts the algorithm
to HS256 and requires `sub` and `exp`. The current frontend continues to use
Bearer tokens in `localStorage`; HttpOnly cookies and refresh-token rotation
are not part of this implementation.

## API contract

The frontend expects these authenticated FastAPI endpoints:

| Method | Path | Expected response |
|---|---|---|
| `GET`, `POST` | `/api/leads/` | Lead list / created lead |
| `GET` | `/api/leads/{lead_id}` | Lead detail |
| `POST` | `/api/analysis/{lead_id}` | Company analysis and qualification score |
| `POST` | `/api/scoring/predict/{lead_id}` | Lead score and conversion probability |
| `POST` | `/api/outreach/generate/{lead_id}` | Generated email draft |
| `POST` | `/api/outreach/recommend/{lead_id}` | Outreach strategy recommendation |
| `GET`, `POST` | `/api/crm/sync/{lead_id}` | CRM sync log list / new sync log |
| `GET` | `/api/interactions/{lead_id}` | `SalesInteraction[]` |
| `POST` | `/api/conversations/summarize` | Structured summary, discussion points, and action items |
| `PATCH` | `/api/interactions/{interaction_id}/action-items` | Updated action item |
| `GET` | `/api/activity/{lead_id}` | `RecentActivity[]` |

Dashboard metrics are derived from lead records. Conversion and outreach
performance aggregates are not currently exposed by the backend.
