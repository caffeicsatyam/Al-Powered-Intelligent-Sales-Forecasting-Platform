from datetime import datetime, timezone
import json
from typing import Any, Optional

from fastapi import HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from .. import models, schemas
from .chatbot_graph import MAX_HISTORY_MESSAGES, run_analyst_graph


def _utc_now_naive() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _derive_session_title(question: str) -> str:
    cleaned = " ".join(question.strip().split())
    if len(cleaned) <= 60:
        return cleaned or "New Analysis"
    return f"{cleaned[:57].rstrip()}..."


def _validate_active_lead(db: Session, active_lead_id: Optional[int]) -> None:
    if active_lead_id is None:
        return
    if not db.get(models.Lead, active_lead_id):
        raise HTTPException(status_code=404, detail="Active lead not found")


def _serialize_message(msg: models.ChatMessage) -> schemas.ChatMessageOut:
    structured_analysis: Optional[schemas.StructuredChatAnalysis] = None
    citations: list[schemas.ChatCitation] = []

    if msg.structured_payload:
        try:
            raw = json.loads(msg.structured_payload)
            if isinstance(raw, dict):
                sa_raw = raw.get("structured_analysis")
                if isinstance(sa_raw, dict):
                    structured_analysis = schemas.StructuredChatAnalysis(**sa_raw)
                cites_raw = raw.get("citations")
                if isinstance(cites_raw, list):
                    citations = [
                        schemas.ChatCitation(**c)
                        for c in cites_raw
                        if isinstance(c, dict)
                    ]
        except (json.JSONDecodeError, ValueError):
            pass

    role: str = msg.role if msg.role in ("user", "assistant") else "assistant"
    return schemas.ChatMessageOut(
        id=msg.id,
        session_id=msg.session_id,
        role=role,  # type: ignore[arg-type]
        content=msg.content,
        active_lead_id=msg.active_lead_id,
        structured_analysis=structured_analysis,
        citations=citations,
        created_at=msg.created_at,
    )


def _session_summary(
    db: Session, session: models.ChatSession, message_count: Optional[int] = None
) -> schemas.ChatSessionSummary:
    if message_count is None:
        message_count = int(
            db.query(func.count(models.ChatMessage.id))
            .filter(models.ChatMessage.session_id == session.id)
            .scalar()
            or 0
        )
    return schemas.ChatSessionSummary(
        id=session.id,
        title=session.title,
        active_lead_id=session.active_lead_id,
        created_at=session.created_at,
        updated_at=session.updated_at,
        message_count=message_count,
    )


def list_sessions(db: Session, limit: int = 30) -> list[schemas.ChatSessionSummary]:
    sessions = (
        db.query(models.ChatSession)
        .order_by(models.ChatSession.updated_at.desc(), models.ChatSession.id.desc())
        .limit(limit)
        .all()
    )
    if not sessions:
        return []

    session_ids = [s.id for s in sessions]
    counts = dict(
        db.query(models.ChatMessage.session_id, func.count(models.ChatMessage.id))
        .filter(models.ChatMessage.session_id.in_(session_ids))
        .group_by(models.ChatMessage.session_id)
        .all()
    )
    return [
        _session_summary(db, session, int(counts.get(session.id, 0)))
        for session in sessions
    ]


def create_session(
    db: Session, payload: schemas.ChatSessionCreate
) -> schemas.ChatSessionSummary:
    _validate_active_lead(db, payload.active_lead_id)
    title = (payload.title or "").strip() or "New Analysis"
    session = models.ChatSession(
        title=title,
        active_lead_id=payload.active_lead_id,
    )
    db.add(session)
    db.commit()
    db.refresh(session)
    return _session_summary(db, session, 0)


def get_session_detail(db: Session, session_id: int) -> schemas.ChatSessionDetail:
    session = db.get(models.ChatSession, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Chat session not found")

    messages = (
        db.query(models.ChatMessage)
        .filter(models.ChatMessage.session_id == session_id)
        .order_by(models.ChatMessage.created_at.asc(), models.ChatMessage.id.asc())
        .all()
    )
    return schemas.ChatSessionDetail(
        session=_session_summary(db, session, len(messages)),
        messages=[_serialize_message(m) for m in messages],
    )


def delete_session(db: Session, session_id: int) -> dict[str, str]:
    session = db.get(models.ChatSession, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Chat session not found")
    db.delete(session)
    db.commit()
    return {"message": "Chat session deleted"}


def ask_question(
    db: Session, payload: schemas.ChatAskRequest
) -> schemas.ChatAskResponse:
    question = payload.question.strip()
    if not question:
        raise HTTPException(status_code=422, detail="Question must not be blank")

    _validate_active_lead(db, payload.active_lead_id)

    if payload.session_id is not None:
        session = db.get(models.ChatSession, payload.session_id)
        if not session:
            raise HTTPException(status_code=404, detail="Chat session not found")
        if "active_lead_id" in payload.model_fields_set:
            session.active_lead_id = payload.active_lead_id
    else:
        session = models.ChatSession(
            title=_derive_session_title(question),
            active_lead_id=payload.active_lead_id,
        )
        db.add(session)
        db.flush()

    prior_rows = (
        db.query(models.ChatMessage)
        .filter(models.ChatMessage.session_id == session.id)
        .order_by(models.ChatMessage.created_at.desc(), models.ChatMessage.id.desc())
        .limit(MAX_HISTORY_MESSAGES)
        .all()
    )
    history = [
        {"role": row.role, "content": row.content}
        for row in reversed(prior_rows)
    ]

    effective_lead_id = (
        payload.active_lead_id
        if "active_lead_id" in payload.model_fields_set
        else session.active_lead_id
    )

    user_msg = models.ChatMessage(
        session_id=session.id,
        role="user",
        content=question,
        active_lead_id=effective_lead_id,
    )
    db.add(user_msg)
    db.flush()

    if session.title == "New Analysis" and not prior_rows:
        session.title = _derive_session_title(question)

    try:
        result = run_analyst_graph(
            db,
            question=question,
            history=history,
            active_lead_id=effective_lead_id,
        )
    except Exception as exc:
        db.rollback()
        raise HTTPException(
            status_code=502,
            detail=f"AI analyst failed to process question: {str(exc)}",
        ) from exc

    payload_json = json.dumps(
        {
            "structured_analysis": result.get("structured_analysis"),
            "citations": result.get("citations", []),
        },
        ensure_ascii=True,
    )

    assistant_msg = models.ChatMessage(
        session_id=session.id,
        role="assistant",
        content=result["answer"],
        active_lead_id=effective_lead_id,
        structured_payload=payload_json,
    )
    db.add(assistant_msg)
    session.updated_at = _utc_now_naive()
    db.commit()
    db.refresh(session)
    db.refresh(user_msg)
    db.refresh(assistant_msg)

    return schemas.ChatAskResponse(
        session=_session_summary(db, session),
        user_message=_serialize_message(user_msg),
        assistant_message=_serialize_message(assistant_msg),
    )
