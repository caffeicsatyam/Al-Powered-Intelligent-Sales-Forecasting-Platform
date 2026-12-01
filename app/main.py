
from contextlib import asynccontextmanager
import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .database import Base, engine
from . import models

from .routers import (
    auth,
    leads,
    analysis,
    outreach,
    scoring,
    crm,
    conversations,
)

frontend_origins = [
    origin.strip()
    for origin in os.getenv(
        "FRONTEND_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173,"
        "http://localhost:5174,http://127.0.0.1:5174",
    ).split(",")
    if origin.strip()
]


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(
    title="SalesGenie AI",
    description="AI Sales Assistant and Lead Intelligence Platform",
    version="2.0",
    lifespan=lifespan
)


app.add_middleware(
    CORSMiddleware,
    allow_origins=frontend_origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"]
)

app.include_router(auth.router)

# MILESTONE 1
app.include_router(leads.router)
app.include_router(analysis.router)

# MILESTONE 2
app.include_router(outreach.router)
app.include_router(scoring.router)
app.include_router(crm.router)
app.include_router(conversations.router)


@app.get("/")
def home():
    return {
        "message": "SalesGenie AI Backend Running"
    }


@app.get("/health")
def health():
    return {
        "status": "healthy"
    }
