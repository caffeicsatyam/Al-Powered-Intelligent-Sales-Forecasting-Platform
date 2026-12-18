# API & Router Reference

## Router Modules (`app/routers/`)
- `analysis.py` — Company profile analysis and lead intelligence generation
- `chat.py` — AI Sales Analyst chatbot endpoints
- `conversations.py` — Sales call/meeting conversation upload and summarization
- `crm.py` — CRM activity synchronization
- `leads.py` — Lead & prospect CRUD and lifecycle management
- `outreach.py` — Personalized cold email & outreach generation
- `performance.py` — Sales team performance metrics
- `revenue.py` — Revenue & pipeline forecasting analytics
- `scroing.py` — Lead conversion scoring endpoints

## Security & Validation
- Request/response models are defined in `app/schemas.py`.
- Authentication helpers live in `app/core/security.py` and `app/core/token.py`.
- Interactive OpenAPI docs are served at `/docs` when running `uvicorn app.main:app`.
