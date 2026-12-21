# Defines API endpoints and handles requests.
from contextlib import asynccontextmanager
import os
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import inspect, text

# Load .env from the project root directory before importing routers/services
ENV_PATH = Path(__file__).resolve().parent.parent / ".env"
load_dotenv(dotenv_path=ENV_PATH)

from . import models
from .database import Base, sql_engine
from .routers import (
    analysis,
    auth,
    chat,
    conversations,
    crm,
    leads,
    outreach,
    performance,
    revenue,
    scroing,
)


STATIC_DIR = Path(__file__).resolve().parent.parent / "static"


def _ensure_users_schema() -> None:
    """Safely add auth columns to pre-existing legacy users tables."""
    inspector = inspect(sql_engine)
    if "users" not in inspector.get_table_names():
        return
    existing = {col["name"] for col in inspector.get_columns("users")}
    alter_statements: list[str] = []
    if "name" not in existing:
        alter_statements.append(
            "ALTER TABLE users ADD COLUMN name VARCHAR(150) NOT NULL DEFAULT ''"
        )
    if "role" not in existing:
        alter_statements.append(
            "ALTER TABLE users ADD COLUMN role VARCHAR(32) NOT NULL DEFAULT 'member'"
        )
    if "is_active" not in existing:
        alter_statements.append(
            "ALTER TABLE users ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT TRUE"
        )
    if "updated_at" not in existing:
        alter_statements.append(
            "ALTER TABLE users ADD COLUMN updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP"
        )
    if alter_statements:
        with sql_engine.begin() as conn:
            for statement in alter_statements:
                conn.execute(text(statement))


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=sql_engine)
    _ensure_users_schema()
    yield


app = FastAPI(
    title="Sales AI",
    description="AI Sales Assistant and Lead Intelligence Platform",
    version="1.0.0",
    lifespan=lifespan

)

# CORS CONFIGURATION
_default_origins = (
    "http://localhost:5173,http://127.0.0.1:5173,"
    "http://localhost:4173,http://127.0.0.1:4173,"
    "http://localhost:8000,http://127.0.0.1:8000"
)
ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", _default_origins).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# REGISTER ROUTERS
app.include_router(auth.router)
app.include_router(leads.router)
app.include_router(analysis.router)
app.include_router(outreach.router)
app.include_router(scroing.router)
app.include_router(conversations.router)
app.include_router(crm.router)
app.include_router(revenue.router)
app.include_router(performance.router)
app.include_router(chat.router)

app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")
# Vite emits hashed JS and CSS files under ``/assets``.  The generated
# ``index.html`` refers to those files from the site root, so expose that
# directory separately in addition to the existing ``/static`` mount.
app.mount("/assets", StaticFiles(directory=STATIC_DIR / "assets"), name="assets")


@app.get("/")
def home():
    return FileResponse(STATIC_DIR / "index.html")


@app.get("/health")
def health():
    return {
        "status": "healthy"
    }
