# 
from datetime import date, datetime, timezone
from sqlalchemy import (
    Date,
    String,
    Integer,
    DateTime,
    Numeric,
    Text,
    ForeignKey,
    Float
)
from sqlalchemy.orm import Mapped, mapped_column
from .database import Base


def _utc_now_naive() -> datetime:
    """Return current UTC timestamp as naive datetime matching existing columns."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


class Lead(Base):
    __tablename__ = "leads"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        index=True
    )

    company_name: Mapped[str] = mapped_column(
        String(200),
        index=True
    )

    industry: Mapped[str] = mapped_column(
        String(120),
        index=True
    )

    contact_person: Mapped[str | None] = mapped_column(
        String(150),
        nullable=True
    )

    email: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True
    )

    phone: Mapped[str | None] = mapped_column(
        String(40),
        nullable=True
    )

    website: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True
    )

    employee_count: Mapped[str | None] = mapped_column(
        String(80),
        nullable=True
    )

    location: Mapped[str | None] = mapped_column(
        String(150),
        nullable=True
    )

    description: Mapped[str | None] = mapped_column(
        Text,
        nullable=True
    )

    technology_stack: Mapped[str | None] = mapped_column(
        Text,
        nullable=True
    )

    status: Mapped[str] = mapped_column(
        String(40),
        default="New",
        index=True
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=_utc_now_naive
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=_utc_now_naive,
        onupdate=_utc_now_naive
    )


class CompanyAnalysis(Base):

    __tablename__ = "company_analyses"

    id: Mapped[int] = mapped_column(Integer,
        primary_key=True,
        index=True
    )

    lead_id: Mapped[int] = mapped_column(
        Integer,
        index=True
    )

    company_overview: Mapped[str] = mapped_column(Text)
    business_needs: Mapped[str] = mapped_column(Text)
    opportunities: Mapped[str] = mapped_column(Text)
    industry_analysis: Mapped[str] = mapped_column(Text)
    qualification_score: Mapped[int] = mapped_column(Integer)
    recommended_action: Mapped[str] = mapped_column(Text)
    generated_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=_utc_now_naive
    )


class OutreachEmail(Base):

    __tablename__ = "outreach_emails"

    id: Mapped[int] = mapped_column(
        Integer, primary_key=True, index=True
    )

    lead_id: Mapped[int] = mapped_column(
        ForeignKey("leads.id"), index=True
    )

    recipient: Mapped[str] = mapped_column(
        String(255), index=True
    )

    subject: Mapped[str] = mapped_column(
        String(255)
    )

    body: Mapped[str] = mapped_column(
        Text
    )

    tone: Mapped[str] = mapped_column(
        String(50), default="Professional"
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=_utc_now_naive
    )


class LeadScore(Base):

    __tablename__ = "lead_scores"

    id: Mapped[int] = mapped_column(
        Integer, primary_key=True, index=True
    )

    lead_id: Mapped[int] = mapped_column(
        ForeignKey("leads.id"), index=True
    )

    company_growth: Mapped[int] = mapped_column(
        Integer
    )

    industry_match: Mapped[int] = mapped_column(
        Integer
    )

    technology_alignment: Mapped[int] = mapped_column(
        Integer
    )

    business_need: Mapped[int] = mapped_column(
        Integer
    )

    engagement_level: Mapped[int] = mapped_column(
        Integer
    )

    total_score: Mapped[int] = mapped_column(
        Integer
    )

    priority: Mapped[str] = mapped_column(
        String(50)
    )

    conversation_probability: Mapped[float] = mapped_column(
        Float, nullable=True
    )

    probability_source: Mapped[str] = mapped_column(
        String(100), nullable=True, default="not_available"
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=_utc_now_naive
    )


class OutreachRecommendation(Base):

    __tablename__ = "outreach_recommendations"

    id: Mapped[int] = mapped_column(
        Integer, primary_key=True, index=True
    )

    lead_id: Mapped[int] = mapped_column(
        ForeignKey("leads.id"), index=True
    )

    channel: Mapped[str] = mapped_column(
        String(50)
    )

    follow_up_timing: Mapped[str] = mapped_column(
        String(50)
    )

    strategy: Mapped[str] = mapped_column(
        Text
    )

    next_action: Mapped[str] = mapped_column(
        Text
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=_utc_now_naive
    )

#connect with CRm
class CRMConnection(Base):

    __tablename__ = "crm_connections"

    id: Mapped[int] = mapped_column(
        Integer, primary_key=True, index=True
    )

    provider: Mapped[str] = mapped_column(
        String(100), index=True
    )

    encrypted_access_token: Mapped[str] = mapped_column(Text)

    is_connected: Mapped[bool] = mapped_column(
        default=True
    )

    connected_at: Mapped[datetime] = mapped_column(
        DateTime, default=_utc_now_naive
    )

    last_synced_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=True
    )


#sync with CRM 
class CRMSyncLog(Base):

    __tablename__ = "crm_sync_logs"

    id: Mapped[int] = mapped_column(
        Integer, primary_key=True, index=True
    )

    lead_id: Mapped[int] = mapped_column(Integer, ForeignKey("leads.id"), nullable=True)

    crm_platform: Mapped[str] = mapped_column(String(100))

    sync_status: Mapped[str] = mapped_column(String(50), default="pending")

    message: Mapped[str | None] = mapped_column(Text, nullable=True)

    previous_stage: Mapped[str | None] = mapped_column(String(50), nullable=True)

    current_stage: Mapped[str | None] = mapped_column(String(50), nullable=True)

    timestamp: Mapped[datetime] = mapped_column(DateTime, default=_utc_now_naive)

    


# This is for transcription for transcript to analysis
class Conversation(Base):

    __tablename__ = "conversations"

    id: Mapped[int] = mapped_column(
        Integer, primary_key=True, index=True
    )

    lead_id: Mapped[int] = mapped_column(
        Integer, index=True
    )

    meeting_title: Mapped[str] = mapped_column(String(200))

    message: Mapped[str] = mapped_column(Text)

    sender: Mapped[str] = mapped_column(String(50))

    audio_file_path: Mapped[str | None] = mapped_column(
        String(500), nullable=True
    )

    transcript: Mapped[str | None] = mapped_column(Text, nullable=True)

    status: Mapped[str] = mapped_column(
        String(50), default="uploaded"
    )

    sent_at: Mapped[datetime] = mapped_column(
        DateTime, default=_utc_now_naive
    )


class SalesRecord(Base):

    __tablename__ = "sales_records"

    id: Mapped[int] = mapped_column(
        Integer, primary_key=True, index=True
    )

    sale_date: Mapped[date] = mapped_column(
        Date, nullable=False, index=True
    )

    amount: Mapped[float] = mapped_column(
        Numeric(12, 2), nullable=False
    )

    salesperson_name: Mapped[str | None] = mapped_column(
        String(150), nullable=True, index=True
    )

    description: Mapped[str | None] = mapped_column(
        Text, nullable=True
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=_utc_now_naive,
    )


class ChatSession(Base):
    """Persistent multi-turn thread for the AI Account & Conversation Analyst."""

    __tablename__ = "chat_sessions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    title: Mapped[str] = mapped_column(String(200), default="New Analysis")
    active_lead_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("leads.id", ondelete="SET NULL"), nullable=True, index=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_utc_now_naive)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=_utc_now_naive, onupdate=_utc_now_naive
    )


class ChatMessage(Base):
    """Individual user or assistant turn persisted inside a ChatSession."""

    __tablename__ = "chat_messages"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    session_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("chat_sessions.id", ondelete="CASCADE"), index=True
    )
    role: Mapped[str] = mapped_column(String(20))
    content: Mapped[str] = mapped_column(Text)
    active_lead_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    structured_payload: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_utc_now_naive)


class User(Base):
    """Registered operator account authenticated via Argon2id + JWT."""

    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(150), nullable=False)
    email: Mapped[str] = mapped_column(
        String(255), unique=True, index=True, nullable=False
    )
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(String(32), default="member", nullable=False)
    is_active: Mapped[bool] = mapped_column(default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_utc_now_naive)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=_utc_now_naive, onupdate=_utc_now_naive
    )


class RefreshToken(Base):
    """Hashed refresh token record supporting rotation and revocation."""

    __tablename__ = "refresh_tokens"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    jti: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    token_hash: Mapped[str] = mapped_column(String(128), unique=True, nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_utc_now_naive)
