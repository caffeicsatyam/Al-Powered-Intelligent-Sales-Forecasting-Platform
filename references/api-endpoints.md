# API & Router Reference

Interactive OpenAPI documentation is served at `/docs` when running `uvicorn app.main:app`.

## Public Endpoints
- `GET /` — Serves built SPA (`static/index.html`)
- `GET /health` — Service health probe (`{"status": "healthy"}`)
- `POST /api/auth/register` (`201`) — Register a new user account (normalized lowercase email, Argon2id password hash, `409` on duplicate)
- `POST /api/auth/login` (`200`) — Authenticate with email/password and return `access_token`, `refresh_token`, `expires_in`, and `user`
- `POST /api/auth/refresh` (`200`) — Rotate a valid refresh token and return a new token pair (reusing a revoked token revokes all active sessions for that user)
- `POST /api/auth/logout` (`200`) — Idempotently revoke the submitted refresh token

## Authenticated Endpoints (`Authorization: Bearer <access_token>`)
All routes below enforce `Depends(get_current_user)` (returns `401` if missing/invalid/expired/wrong-token-type, `403` if user account is inactive):

- `auth.py` (`/api/auth`) — `GET /me` returns the authenticated user profile
- `leads.py` (`/api/leads`) — Lead & prospect CRUD (`POST /`, `GET /`, `GET /{lead_id}`, `PUT /{lead_id}`, `DELETE /{lead_id}`)
- `analysis.py` (`/api/analysis`) — Company profile analysis (`POST /{lead_id}`, `GET /{lead_id}/latest`)
- `outreach.py` (`/api/outreach`) — Personalized cold email & recommendation generation (`POST /generate/{lead_id}`, `GET /{lead_id}`, `POST /recommend/{lead_id}`)
- `scroing.py` (`/api/scoring`) — Lead conversion scoring & ML probability (`POST /predict/{lead_id}`, `GET /{lead_id}`) *(note existing filename spelling `scroing.py`)*
- `conversations.py` (`/api/conversations`) — Audio upload & transcription (`POST /upload`, `POST /{conversation_id}/transcribe`)
- `crm.py` (`/api/crm`) — HubSpot CRM connection, sync, and logs (`POST /connect`, `POST /disconnect`, `GET /status`, `GET /logs`, `POST /sync`)
- `revenue.py` (`/api/revenue`) — Closed sales ledger & Linear Regression forecasting (`POST /records`, `GET /records`, `GET /forecast`)
- `performance.py` (`/api/performance`) — Sales team leaderboard metrics (`GET /sales`)
- `chat.py` (`/api/chat`) — Multi-turn LangGraph AI Analyst chat (`GET /sessions`, `POST /sessions`, `GET /sessions/{session_id}`, `DELETE /sessions/{session_id}`, `POST /ask`)

## Validation & Security Notes
- Request/response models are defined in `app/schemas.py`.
- JWT/Argon2 helpers live in `app/core/token.py` and `app/core/security.py`; business logic lives in `app/services/auth_service.py`.
- Refresh tokens are persisted solely as SHA-256 digests (`refresh_tokens.token_hash`).
- CORS origins are explicitly configured via `CORS_ORIGINS` (defaults to local Vite/FastAPI dev ports).
