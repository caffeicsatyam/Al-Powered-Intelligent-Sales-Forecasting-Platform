# System Architecture Reference

## Overview
SalesGenie AI follows a decoupled client-server architecture served seamlessly from FastAPI in production:

1. **Frontend (`frontend/` → built into `static/`)**
   - **SPA Stack**: React 19 + TypeScript 5.8 + Vite 6 (`outDir: "../static"`).
   - **Server State & Auth Client**: `@tanstack/react-query` (`frontend/src/hooks/`, `frontend/src/lib/queryKeys.ts`) backed by `frontend/src/api/client.ts` (`sessionStorage` JWT storage, Bearer header injection including `FormData` uploads, single deduplicated `/api/auth/refresh` retry, unauthorized fallback callback).
   - **Landing Experience**: `EnergyFibresSalesGenie.tsx` + `energy-fibres/` raw WebGL2 GLSL 300 es engine (12 continuous scroll-driven beats, two-level separable Gaussian bloom, Obsidian-Teal `#050c10` / `#2dd4bf` / `#0e7490` stage with `#ff7b29` spark accents, unified Lenis-style wheel & nav smooth scrolling, Geist font, custom 3D renders in `frontend/src/assets/unified/`).
   - **Workspace UI**: `@astryxdesign/core`, `@astryxdesign/theme-neutral`, `@stylexjs/stylex`, Tailwind CSS v4, ECharts, and shared slanted three-bar `BrandEmblem` (`///`).
   - **Auth UX**: `LoginPage.tsx` provides **Sign in / Create account** tabs with explicit post-registration confirmation (`Account created` → `Go to sign in`).

2. **Backend API (`app/`)**
   - **Entrypoint**: `app/main.py` (loads `.env`, configures env-driven `CORS_ORIGINS`, runs `Base.metadata.create_all()` + `_ensure_users_schema()`, registers all 10 routers, mounts `/static`, `/assets`, and `/`).
   - **Auth & Security**: `app/core/token.py` (HS256/384/512 allowlisted PyJWT, SHA-256 `hash_token`), `app/core/security.py` (Argon2id via `pwdlib[argon2]`, timing-attack mitigation, `HTTPBearer(auto_error=False)`, `get_current_user`), and `app/services/auth_service.py` (register, authenticate, rotating refresh tokens with replay-attack session revocation, logout).
   - **Persistence**: SQLAlchemy 2 ORM (`app/models.py`, `app/database.py`) backed by PostgreSQL (`psycopg[binary]` / `psycopg2-binary`), including `users` and `refresh_tokens`.
   - **Contracts**: Pydantic v2 request/response models & validators (`app/schemas.py`).

3. **AI & ML Layer**
   - **Conversational Agent**: LangGraph read-only tool loop (`app/services/chatbot_graph.py`, `app/services/chatbot_tools.py`, `app/services/chat_service.py`) with Google GenAI / Groq.
   - **Conversion Prediction**: `scikit-learn` pipeline (`app/ml/train_model.py`, `app/ml/predict.py`, `app/ml/conversion_model.joblib`).
   - **Revenue Forecasting**: Rolling Linear Regression projection (`app/services/revenue_service.py`).
