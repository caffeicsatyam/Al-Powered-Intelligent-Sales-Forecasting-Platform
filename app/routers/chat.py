from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from .. import schemas
from ..core.security import get_current_user
from ..database import get_db
from ..services import chat_service

router = APIRouter(
    prefix="/api/chat",
    tags=["AI Analyst Chat"],
    dependencies=[Depends(get_current_user)],
)


@router.get("/sessions", response_model=list[schemas.ChatSessionSummary])
def list_chat_sessions(
    limit: int = Query(default=30, ge=1, le=100),
    db: Session = Depends(get_db),
):
    return chat_service.list_sessions(db, limit=limit)


@router.post("/sessions", response_model=schemas.ChatSessionSummary)
def create_chat_session(
    payload: schemas.ChatSessionCreate,
    db: Session = Depends(get_db),
):
    return chat_service.create_session(db, payload)


@router.get("/sessions/{session_id}", response_model=schemas.ChatSessionDetail)
def get_chat_session(
    session_id: int,
    db: Session = Depends(get_db),
):
    return chat_service.get_session_detail(db, session_id)


@router.delete("/sessions/{session_id}")
def delete_chat_session(
    session_id: int,
    db: Session = Depends(get_db),
):
    return chat_service.delete_session(db, session_id)


@router.post("/ask", response_model=schemas.ChatAskResponse)
def ask_analyst(
    payload: schemas.ChatAskRequest,
    db: Session = Depends(get_db),
):
    return chat_service.ask_question(db, payload)
