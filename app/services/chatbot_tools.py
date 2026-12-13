from collections import defaultdict
from datetime import datetime
import json
from typing import Any, Optional

from langchain_core.tools import BaseTool, tool
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from .. import models

MAX_TRANSCRIPT_CHARS = 3500
MAX_EMAIL_BODY_CHARS = 1200


def _iso_or_none(value: Optional[datetime]) -> Optional[str]:
    return value.isoformat() if value else None


def _truncate_text(text: Optional[str], limit: int) -> tuple[str, bool]:
    raw = (text or "").strip()
    if len(raw) <= limit:
        return raw, False
    return f"{raw[:limit].rstrip()}... [truncated]", True


def _extract_snippet(text: Optional[str], keyword: str, radius: int = 160) -> str:
    raw = (text or "").strip()
    if not raw:
        return ""
    idx = raw.lower().find(keyword.lower())
    if idx < 0:
        snippet, _ = _truncate_text(raw, radius * 2)
        return snippet
    start = max(0, idx - radius)
    end = min(len(raw), idx + len(keyword) + radius)
    prefix = "..." if start > 0 else ""
    suffix = "..." if end < len(raw) else ""
    return f"{prefix}{raw[start:end].strip()}{suffix}"


def _latest_analyses_by_lead(
    db: Session, lead_ids: list[int]
) -> dict[int, models.CompanyAnalysis]:
    if not lead_ids:
        return {}
    rows = (
        db.query(models.CompanyAnalysis)
        .filter(models.CompanyAnalysis.lead_id.in_(lead_ids))
        .order_by(
            models.CompanyAnalysis.lead_id.asc(),
            models.CompanyAnalysis.generated_at.desc(),
            models.CompanyAnalysis.id.desc(),
        )
        .all()
    )
    latest: dict[int, models.CompanyAnalysis] = {}
    for row in rows:
        if row.lead_id not in latest:
            latest[row.lead_id] = row
    return latest


def _counts_by_lead(
    db: Session, model: type[models.OutreachEmail] | type[models.Conversation], lead_ids: list[int]
) -> dict[int, int]:
    if not lead_ids:
        return {}
    rows = (
        db.query(model.lead_id, func.count(model.id))
        .filter(model.lead_id.in_(lead_ids))
        .group_by(model.lead_id)
        .all()
    )
    return {int(lead_id): int(count) for lead_id, count in rows}


def _transcribed_counts_by_lead(db: Session, lead_ids: list[int]) -> dict[int, int]:
    if not lead_ids:
        return {}
    rows = (
        db.query(models.Conversation.lead_id, func.count(models.Conversation.id))
        .filter(
            models.Conversation.lead_id.in_(lead_ids),
            models.Conversation.transcript.isnot(None),
            models.Conversation.transcript != "",
        )
        .group_by(models.Conversation.lead_id)
        .all()
    )
    return {int(lead_id): int(count) for lead_id, count in rows}


def _record_citation(
    collector: list[dict[str, Any]],
    *,
    citation_type: str,
    entity_id: int,
    lead_id: int,
    label: str,
    subtitle: Optional[str] = None,
) -> None:
    for existing in collector:
        if existing["type"] == citation_type and existing["id"] == entity_id:
            return
    collector.append(
        {
            "type": citation_type,
            "id": entity_id,
            "lead_id": lead_id,
            "label": label,
            "subtitle": subtitle,
        }
    )


def _serialize_lead(lead: models.Lead) -> dict[str, Any]:
    return {
        "id": lead.id,
        "company_name": lead.company_name,
        "industry": lead.industry,
        "contact_person": lead.contact_person,
        "email": lead.email,
        "phone": lead.phone,
        "website": lead.website,
        "employee_count": lead.employee_count,
        "location": lead.location,
        "description": lead.description,
        "technology_stack": lead.technology_stack,
        "status": lead.status,
        "created_at": _iso_or_none(lead.created_at),
        "updated_at": _iso_or_none(lead.updated_at),
    }


def _serialize_analysis(analysis: models.CompanyAnalysis) -> dict[str, Any]:
    return {
        "id": analysis.id,
        "lead_id": analysis.lead_id,
        "company_overview": analysis.company_overview,
        "business_needs": [
            line.strip() for line in analysis.business_needs.splitlines() if line.strip()
        ],
        "opportunities": [
            line.strip() for line in analysis.opportunities.splitlines() if line.strip()
        ],
        "industry_analysis": analysis.industry_analysis,
        "qualification_score": analysis.qualification_score,
        "recommended_action": analysis.recommended_action,
        "generated_at": _iso_or_none(analysis.generated_at),
    }


def build_readonly_analyst_tools(
    db: Session, citation_collector: list[dict[str, Any]]
) -> list[BaseTool]:
    """Build read-only SQLAlchemy tools scoped to leads, analyses, emails, and transcripts."""

    @tool
    def search_leads(
        query: str = "",
        industry: str = "",
        status: str = "",
        limit: int = 20,
    ) -> str:
        """Search and filter prospect leads by name, contact, tech stack, description, industry, or pipeline stage."""
        capped_limit = max(1, min(limit, 50))
        q = db.query(models.Lead)

        cleaned_query = query.strip()
        if cleaned_query:
            term = f"%{cleaned_query}%"
            q = q.filter(
                or_(
                    models.Lead.company_name.ilike(term),
                    models.Lead.industry.ilike(term),
                    models.Lead.contact_person.ilike(term),
                    models.Lead.description.ilike(term),
                    models.Lead.technology_stack.ilike(term),
                )
            )
        if industry.strip():
            q = q.filter(models.Lead.industry.ilike(f"%{industry.strip()}%"))
        if status.strip():
            q = q.filter(func.lower(models.Lead.status) == status.strip().lower())

        leads = q.order_by(models.Lead.updated_at.desc(), models.Lead.id.desc()).limit(capped_limit).all()
        lead_ids = [lead.id for lead in leads]
        analyses = _latest_analyses_by_lead(db, lead_ids)
        email_counts = _counts_by_lead(db, models.OutreachEmail, lead_ids)
        conv_counts = _counts_by_lead(db, models.Conversation, lead_ids)
        transcribed_counts = _transcribed_counts_by_lead(db, lead_ids)

        results: list[dict[str, Any]] = []
        for lead in leads:
            _record_citation(
                citation_collector,
                citation_type="lead",
                entity_id=lead.id,
                lead_id=lead.id,
                label=lead.company_name,
                subtitle=f"{lead.industry} · {lead.status}",
            )
            analysis = analyses.get(lead.id)
            results.append(
                {
                    "lead_id": lead.id,
                    "company_name": lead.company_name,
                    "industry": lead.industry,
                    "status": lead.status,
                    "contact_person": lead.contact_person,
                    "location": lead.location,
                    "technology_stack": lead.technology_stack,
                    "has_company_analysis": analysis is not None,
                    "qualification_score": analysis.qualification_score if analysis else None,
                    "outreach_email_count": email_counts.get(lead.id, 0),
                    "conversation_count": conv_counts.get(lead.id, 0),
                    "transcribed_conversation_count": transcribed_counts.get(lead.id, 0),
                }
            )

        return json.dumps({"count": len(results), "leads": results}, ensure_ascii=True)

    @tool
    def get_account_dossier(lead_id: int) -> str:
        """Retrieve a lead's complete profile, latest saved CompanyAnalysis, and outreach/conversation counts."""
        lead = db.get(models.Lead, lead_id)
        if not lead:
            return json.dumps({"found": False, "error": f"Lead #{lead_id} not found."})

        _record_citation(
            citation_collector,
            citation_type="lead",
            entity_id=lead.id,
            lead_id=lead.id,
            label=lead.company_name,
            subtitle=f"{lead.industry} · {lead.status}",
        )

        analysis = (
            db.query(models.CompanyAnalysis)
            .filter(models.CompanyAnalysis.lead_id == lead_id)
            .order_by(
                models.CompanyAnalysis.generated_at.desc(),
                models.CompanyAnalysis.id.desc(),
            )
            .first()
        )
        if analysis:
            _record_citation(
                citation_collector,
                citation_type="analysis",
                entity_id=analysis.id,
                lead_id=lead.id,
                label=f"{lead.company_name} Analysis",
                subtitle=f"Qualification {analysis.qualification_score}/100",
            )

        email_count = (
            db.query(func.count(models.OutreachEmail.id))
            .filter(models.OutreachEmail.lead_id == lead_id)
            .scalar()
            or 0
        )
        conv_count = (
            db.query(func.count(models.Conversation.id))
            .filter(models.Conversation.lead_id == lead_id)
            .scalar()
            or 0
        )
        transcribed_count = (
            db.query(func.count(models.Conversation.id))
            .filter(
                models.Conversation.lead_id == lead_id,
                models.Conversation.transcript.isnot(None),
                models.Conversation.transcript != "",
            )
            .scalar()
            or 0
        )

        return json.dumps(
            {
                "found": True,
                "lead": _serialize_lead(lead),
                "company_analysis": _serialize_analysis(analysis) if analysis else None,
                "outreach_email_count": int(email_count),
                "conversation_count": int(conv_count),
                "transcribed_conversation_count": int(transcribed_count),
            },
            ensure_ascii=True,
        )

    @tool
    def list_account_emails(lead_id: int, limit: int = 10) -> str:
        """List saved outreach email drafts for a specific lead ordered newest first."""
        lead = db.get(models.Lead, lead_id)
        if not lead:
            return json.dumps({"found": False, "error": f"Lead #{lead_id} not found."})

        capped_limit = max(1, min(limit, 25))
        emails = (
            db.query(models.OutreachEmail)
            .filter(models.OutreachEmail.lead_id == lead_id)
            .order_by(models.OutreachEmail.created_at.desc(), models.OutreachEmail.id.desc())
            .limit(capped_limit)
            .all()
        )

        items: list[dict[str, Any]] = []
        for email in emails:
            _record_citation(
                citation_collector,
                citation_type="email",
                entity_id=email.id,
                lead_id=lead.id,
                label=email.subject,
                subtitle=f"Outreach ({email.tone})",
            )
            body_preview, truncated = _truncate_text(email.body, MAX_EMAIL_BODY_CHARS)
            items.append(
                {
                    "id": email.id,
                    "recipient": email.recipient,
                    "subject": email.subject,
                    "tone": email.tone,
                    "body": body_preview,
                    "body_truncated": truncated,
                    "created_at": _iso_or_none(email.created_at),
                }
            )

        return json.dumps(
            {
                "found": True,
                "lead_id": lead.id,
                "company_name": lead.company_name,
                "count": len(items),
                "emails": items,
            },
            ensure_ascii=True,
        )

    @tool
    def list_account_conversations(
        lead_id: int, include_transcript: bool = True, limit: int = 10
    ) -> str:
        """List uploaded meetings, call records, and transcripts for a specific lead."""
        lead = db.get(models.Lead, lead_id)
        if not lead:
            return json.dumps({"found": False, "error": f"Lead #{lead_id} not found."})

        capped_limit = max(1, min(limit, 25))
        conversations = (
            db.query(models.Conversation)
            .filter(models.Conversation.lead_id == lead_id)
            .order_by(models.Conversation.sent_at.desc(), models.Conversation.id.desc())
            .limit(capped_limit)
            .all()
        )

        items: list[dict[str, Any]] = []
        for conv in conversations:
            _record_citation(
                citation_collector,
                citation_type="conversation",
                entity_id=conv.id,
                lead_id=lead.id,
                label=conv.meeting_title,
                subtitle=f"Call · {conv.status}",
            )
            transcript_text, truncated = (
                _truncate_text(conv.transcript, MAX_TRANSCRIPT_CHARS)
                if include_transcript
                else ("", False)
            )
            items.append(
                {
                    "id": conv.id,
                    "meeting_title": conv.meeting_title,
                    "sender": conv.sender,
                    "message": conv.message,
                    "status": conv.status,
                    "has_transcript": bool((conv.transcript or "").strip()),
                    "transcript": transcript_text if include_transcript else None,
                    "transcript_truncated": truncated if include_transcript else False,
                    "sent_at": _iso_or_none(conv.sent_at),
                }
            )

        return json.dumps(
            {
                "found": True,
                "lead_id": lead.id,
                "company_name": lead.company_name,
                "count": len(items),
                "conversations": items,
            },
            ensure_ascii=True,
        )

    @tool
    def search_transcripts(
        keyword: str, lead_id: Optional[int] = None, limit: int = 10
    ) -> str:
        """Search call transcripts, meeting titles, and conversation notes by keyword across all or one lead."""
        cleaned = keyword.strip()
        if not cleaned:
            return json.dumps({"count": 0, "matches": [], "note": "Keyword cannot be empty."})

        capped_limit = max(1, min(limit, 25))
        term = f"%{cleaned}%"
        q = db.query(models.Conversation).filter(
            or_(
                models.Conversation.transcript.ilike(term),
                models.Conversation.meeting_title.ilike(term),
                models.Conversation.message.ilike(term),
            )
        )
        if lead_id is not None:
            q = q.filter(models.Conversation.lead_id == lead_id)

        conversations = (
            q.order_by(models.Conversation.sent_at.desc(), models.Conversation.id.desc())
            .limit(capped_limit)
            .all()
        )
        lead_ids = list({conv.lead_id for conv in conversations})
        leads_map = (
            {
                lead.id: lead
                for lead in db.query(models.Lead).filter(models.Lead.id.in_(lead_ids)).all()
            }
            if lead_ids
            else {}
        )

        matches: list[dict[str, Any]] = []
        for conv in conversations:
            lead = leads_map.get(conv.lead_id)
            company_name = lead.company_name if lead else f"Lead #{conv.lead_id}"
            _record_citation(
                citation_collector,
                citation_type="conversation",
                entity_id=conv.id,
                lead_id=conv.lead_id,
                label=conv.meeting_title,
                subtitle=company_name,
            )
            if lead:
                _record_citation(
                    citation_collector,
                    citation_type="lead",
                    entity_id=lead.id,
                    lead_id=lead.id,
                    label=lead.company_name,
                    subtitle=f"{lead.industry} · {lead.status}",
                )
            source_text = conv.transcript or conv.message or conv.meeting_title
            matches.append(
                {
                    "conversation_id": conv.id,
                    "lead_id": conv.lead_id,
                    "company_name": company_name,
                    "meeting_title": conv.meeting_title,
                    "status": conv.status,
                    "sent_at": _iso_or_none(conv.sent_at),
                    "snippet": _extract_snippet(source_text, cleaned),
                }
            )

        return json.dumps(
            {"keyword": cleaned, "count": len(matches), "matches": matches},
            ensure_ascii=True,
        )

    @tool
    def compare_accounts_summary(
        status: str = "", industry: str = "", limit: int = 25
    ) -> str:
        """Aggregate and compare leads with their CompanyAnalysis scores, outreach coverage, and transcript counts."""
        capped_limit = max(1, min(limit, 50))
        q = db.query(models.Lead)
        if status.strip():
            q = q.filter(func.lower(models.Lead.status) == status.strip().lower())
        if industry.strip():
            q = q.filter(models.Lead.industry.ilike(f"%{industry.strip()}%"))

        leads = q.order_by(models.Lead.updated_at.desc(), models.Lead.id.desc()).limit(capped_limit).all()
        lead_ids = [lead.id for lead in leads]
        analyses = _latest_analyses_by_lead(db, lead_ids)
        email_counts = _counts_by_lead(db, models.OutreachEmail, lead_ids)
        conv_counts = _counts_by_lead(db, models.Conversation, lead_ids)
        transcribed_counts = _transcribed_counts_by_lead(db, lead_ids)

        stage_breakdown: dict[str, int] = defaultdict(int)
        scored_values: list[int] = []
        accounts: list[dict[str, Any]] = []

        for lead in leads:
            stage_breakdown[lead.status] += 1
            analysis = analyses.get(lead.id)
            if analysis is not None:
                scored_values.append(analysis.qualification_score)
            _record_citation(
                citation_collector,
                citation_type="lead",
                entity_id=lead.id,
                lead_id=lead.id,
                label=lead.company_name,
                subtitle=f"{lead.industry} · {lead.status}",
            )
            accounts.append(
                {
                    "lead_id": lead.id,
                    "company_name": lead.company_name,
                    "industry": lead.industry,
                    "status": lead.status,
                    "qualification_score": analysis.qualification_score if analysis else None,
                    "recommended_action": analysis.recommended_action if analysis else None,
                    "outreach_email_count": email_counts.get(lead.id, 0),
                    "conversation_count": conv_counts.get(lead.id, 0),
                    "transcribed_conversation_count": transcribed_counts.get(lead.id, 0),
                }
            )

        accounts.sort(
            key=lambda item: (
                item["qualification_score"] is not None,
                item["qualification_score"] or -1,
            ),
            reverse=True,
        )

        return json.dumps(
            {
                "total_matching_accounts": len(accounts),
                "analyzed_accounts": len(scored_values),
                "missing_analysis_count": len(accounts) - len(scored_values),
                "average_qualification_score": (
                    round(sum(scored_values) / len(scored_values), 1)
                    if scored_values
                    else None
                ),
                "stage_breakdown": dict(stage_breakdown),
                "accounts": accounts,
            },
            ensure_ascii=True,
        )

    return [
        search_leads,
        get_account_dossier,
        list_account_emails,
        list_account_conversations,
        search_transcripts,
        compare_accounts_summary,
    ]
