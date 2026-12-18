# System Architecture Reference

## Overview
SalesGenie AI follows a decoupled client-server architecture:

1. **Frontend (`frontend/`)**
   - React 19 + TypeScript 5.8 + Vite 6 SPA, built into `static/`.
   - Server-state management via `@tanstack/react-query` (`frontend/src/hooks/`, `frontend/src/lib/queryKeys.ts`).
   - UI design system via `@astryxdesign/core`, `@astryxdesign/theme-neutral`, and `@stylexjs/stylex`.

2. **Backend API (`app/`)**
   - FastAPI (`app/main.py`) with domain routers in `app/routers/`.
   - SQLAlchemy ORM (`app/models.py`, `app/database.py`) backed by PostgreSQL (`psycopg2-binary`).
   - Pydantic request/response contracts (`app/schemas.py`).
   - Auth & JWT security (`app/core/security.py`, `app/core/token.py`).

3. **AI & ML Layer**
   - **Conversational Agent**: LangGraph workflow (`app/services/chatbot_graph.py`) with Google GenAI / Groq.
   - **Conversion Prediction**: `scikit-learn` pipeline (`app/ml/train_model.py`, `app/ml/predict.py`).
