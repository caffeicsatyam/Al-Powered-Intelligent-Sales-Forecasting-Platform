<p align="center">
<img alt="SalesGenie AI" src="./static/salesgenie-banner.svg" width="560">
<br>
<em>An AI-Powered Intelligent Sales Forecasting &amp; Lead Intelligence Platform — unifying prospect scoring, call intelligence, CRM sync, revenue forecasting, and LangGraph analysis inside one workspace.</em>
<br><br>
<a title="Python" target="_blank" href="https://www.python.org/"><img src="https://img.shields.io/badge/python-3.10+-blue.svg?style=flat-square"></a>
<a title="FastAPI" target="_blank" href="https://fastapi.tiangolo.com/"><img src="https://img.shields.io/badge/FastAPI-teal.svg?style=flat-square"></a>
<a title="React 19" target="_blank" href="https://react.dev/"><img src="https://img.shields.io/badge/React-19-0ea5e9.svg?style=flat-square"></a>
<a title="Vite" target="_blank" href="https://vite.dev/"><img src="https://img.shields.io/badge/Vite-6-646cff.svg?style=flat-square"></a>
<a title="TypeScript" target="_blank" href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-5.8-3178c6.svg?style=flat-square"></a>
<br>
<a title="LangGraph" target="_blank" href="https://www.langchain.com/langgraph"><img src="https://img.shields.io/badge/LangGraph-1.0+-darkgreen.svg?style=flat-square"></a>
<a title="scikit-learn" target="_blank" href="https://scikit-learn.org/"><img src="https://img.shields.io/badge/scikit--learn-ML-f26b1d.svg?style=flat-square"></a>
<a title="PostgreSQL" target="_blank" href="https://www.postgresql.org/"><img src="https://img.shields.io/badge/PostgreSQL-blue.svg?style=flat-square"></a>
<a title="Neon Serverless Postgres" target="_blank" href="https://neon.tech/"><img src="https://img.shields.io/badge/Neon-green.svg?style=flat-square"></a>
<a title="JWT + Argon2id" target="_blank" href="#authentication--security"><img src="https://img.shields.io/badge/Auth-JWT%20%2B%20Argon2id-2dd4bf.svg?style=flat-square"></a>
</p>

---

## Table of Contents

* [Introduction](#introduction)
* [Core Features](#core-features)
* [Graph Structure](#graph-structure)
* [Agent Workflow](#agent-workflow)
* [System Architecture](#system-architecture)
* [Authentication & Security](#authentication--security)
* [Tech Stack](#tech-stack)
* [Quick Start](#quick-start)

---

## Introduction

SalesGenie AI is a **full-stack revenue intelligence platform** that combines LLM workflows, deterministic ML scoring, live CRM synchronization, and interactive forecasting inside a unified Obsidian-Teal interface.

Score your pipeline. Analyze every call. Model upcoming revenue.  
Simple on the surface — **engineered for precision underneath.**

---

## Core Features

- **Scroll-Driven WebGL2 Landing** — 12-beat fixed-stage Energy Fibres sequence with Gaussian bloom, smooth wheel scrolling, custom 3D renders, and reduced-motion fallback
- **AI Lead Intelligence & Outreach** — Company profile briefs, personalized cold emails, and next-best-action recommendations powered by Gemini / Groq
- **ML Conversion Scoring** — 5-factor qualification scoring paired with a serialized `scikit-learn` conversion probability model (`conversion_model.joblib`)
- **Revenue Forecasting & Analytics** — Logged sales ledger, rolling Linear Regression projections, ECharts visualizations, and salesperson leaderboard rankings
- **Conversation Intelligence** — Call audio uploads (`.mp3`, `.wav`, `.m4a`, `.flac`) with transcription and insight extraction
- **HubSpot CRM Sync** — Pull, push, and timestamp-reconciled bidirectional sync with full audit logs
- **Read-Only AI Analyst** — Persistent multi-turn LangGraph chatbot grounded strictly in database records with inline citations and offline fallback
- **JWT + Argon2id Auth** — Rotating hashed refresh tokens, replay-attack session revocation, protected workspace APIs, and explicit sign-up confirmation UX

---

## Graph Structure

The analyst "brain" is a **read-only LangGraph state machine** (`app/services/chatbot_graph.py`). It resolves account context, runs a capped tool-calling loop over six read-only database tools (`app/services/chatbot_tools.py`), and produces grounded Markdown alongside structured findings and citations.

---
```mermaid
graph TD
    START((START)) --> Resolve[resolve_context]
    Resolve --> Agent[analyst_agent]

    Agent -->|tool calls under 5| Tools[tools]
    Tools --> Agent
    Agent -->|answer ready or cap reached| Structure[structure_output]

    subgraph Toolkits ["Read-Only Database Tools"]
        Tools --- T1[search_leads]
        Tools --- T2[get_account_dossier]
        Tools --- T3[list_account_emails]
        Tools --- T4[list_account_conversations]
        Tools --- T5[search_transcripts]
        Tools --- T6[compare_accounts_summary]
    end

    Structure --> END((END))
```

## Agent Workflow

Every question is classified by analytical intent (`single_account`, `cross_account`, `transcript_analysis`, or `outreach_review`) and answered strictly from observed database snapshots — falling back to deterministic read-only summarization when no Gemini API key is configured.

---
```mermaid
graph TD
    Start(( )) -->|User Question| Context["Intent and Lead Mention Resolution"]

    subgraph Loop ["Read-Only Analyst Loop (max 5 iterations)"]
        direction TB
        Plan["Inspect Context and Schema Boundaries"] --> Query["Invoke Read-Only DB Tools"]
        Query --> Collect["Capture Tool Snapshots and Citations"]
        Collect --> Reflect{Sufficient Evidence?}
        Reflect -->|No and under 5 steps| Plan
    end

    Context --> Plan
    Reflect -->|Yes| Synthesize["Structured Insights and Markdown Output"]
    Synthesize -->|Grounded Answer| End(( ))
```

## System Architecture

SalesGenie AI cleanly separates the WebGL2 / React SPA, the FastAPI security & orchestration backend, the ML/LLM engines, and Neon PostgreSQL persistence. In production, FastAPI serves the built SPA directly from `static/`.

---
```mermaid
graph LR
    User((User)) --> UI["React 19 + Vite SPA (WebGL2, Astryx, ECharts)"]
    UI <-->|"REST + Bearer JWT"| API["FastAPI Backend (Argon2id + PyJWT)"]

    subgraph Core ["Intelligence and Domain Layer"]
        API <--> LG["LangGraph Analyst (Gemini / Groq)"]
        API <--> ML["scikit-learn Scoring and Linear Regression"]
        API <--> Audio["Audio Transcription Pipeline"]
    end

    subgraph Data ["Persistence"]
        API <--> DB[("Neon PostgreSQL (SQLAlchemy 2)")]
        LG -.->|read-only| DB
    end

    subgraph External ["External Integrations"]
        API <--> HubSpot["HubSpot CRM API"]
    end
```

## Authentication & Security

All workspace routers (`leads`, `analysis`, `outreach`, `scoring`, `conversations`, `crm`, `revenue`, `performance`, `chat`) enforce `Depends(get_current_user)` with `Authorization: Bearer <access_token>`.

| Endpoint | Access | Purpose |
|----------|--------|---------|
| `POST /api/auth/register` | Public | Create user account (lowercased email, Argon2id hash, `409` on duplicate) |
| `POST /api/auth/login` | Public | Timing-safe login returning access JWT (`30m`), refresh JWT (`7d`), and user |
| `POST /api/auth/refresh` | Public | Rotate refresh token (replay of a revoked token invalidates all user sessions) |
| `POST /api/auth/logout` | Public | Idempotently revoke submitted refresh token |
| `GET /api/auth/me` | Bearer | Return authenticated user profile |

Additional controls include explicit `CORS_ORIGINS`, HS256/384/512 JWT algorithm allowlisting, SHA-256-hashed refresh tokens in `refresh_tokens`, and idempotent startup schema upgrades (`_ensure_users_schema()` in `app/main.py`).

## Tech Stack

| Component | Technology |
|-----------|------------|
| **LLM & Orchestration** | LangGraph, LangChain Core, Google Gemini (`google-genai`), Groq |
| **ML & Forecasting** | `scikit-learn`, `pandas`, `numpy`, `joblib` |
| **Backend API** | FastAPI, Uvicorn, Pydantic v2, `python-multipart`, `requests` |
| **Auth & Security** | PyJWT (HS256/384/512), `pwdlib[argon2]` |
| **Database** | Neon Serverless PostgreSQL, SQLAlchemy 2 (`psycopg[binary]`, `psycopg2-binary`) |
| **Frontend** | React 19, Vite 6, TypeScript 5.8, TanStack Query v5, TanStack Table v9 |
| **UI, Charts & 3D** | Astryx, Tailwind CSS v4, ECharts, Lucide React, raw WebGL2 GLSL 300 es, Geist |

---

## Quick Start

### 1. Backend Setup
```powershell
git clone https://github.com/caffeicsatyam/Al-Powered-Intelligent-Sales-Forecasting-Platform.git
cd Al-Powered-Intelligent-Sales-Forecasting-Platform
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

### 2. Environment Variables
Copy `.env.example` to `.env` and fill in your values (never commit `.env`):
```env
DATABASE_URL=postgresql://...
GOOGLE_API_KEY=your_gemini_key
GEMINI_MODEL=gemini-3.5-flash-lite
HUBSPOT_SERVICE_KEY=pat_xxxxxxxxxxxxxxxxx
JWT_SECRET_KEY=replace_with_a_secure_random_secret
JWT_ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30
REFRESH_TOKEN_EXPIRE_DAYS=7
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173,http://localhost:8000,http://127.0.0.1:8000
```

### 3. Build Frontend & Run API
```powershell
npm --prefix frontend install
npm --prefix frontend run build
uvicorn app.main:app --reload --port 8000
```

- App (built SPA): `http://127.0.0.1:8000/`
- API Docs: `http://127.0.0.1:8000/docs`
- Health Check: `http://127.0.0.1:8000/health`

### 4. Frontend Dev Server (Optional HMR)
```powershell
npm --prefix frontend run dev
```

### 5. Run Verification Tests
```powershell
$env:PYTHONPATH = "."
pytest tests/test_auth.py tests/test_chatbot.py tests/test_crm_sync.py tests/test_dashboard_analytics.py -v
```

> Detailed technical docs live in [`references/architecture.md`](./references/architecture.md), [`references/api-endpoints.md`](./references/api-endpoints.md), [`references/ml-pipeline.md`](./references/ml-pipeline.md), and [`WORKFLOWS.md`](./WORKFLOWS.md).
