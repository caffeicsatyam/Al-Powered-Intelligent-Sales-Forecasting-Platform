from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from .. import models, schemas
from ..auth import get_current_user
from ..database import get_db
from ..services.ai_service import summarize_conversation


router = APIRouter(
    prefix="/api",
    tags=["Conversation Intelligence"],
    dependencies=[Depends(get_current_user)],
)


def parse_due_date(value):
    if not value:
        return None
    try:
        return datetime.fromisoformat(str(value).replace("Z", "+00:00"))
    except (TypeError, ValueError):
        return None


def action_item_dict(item: models.InteractionActionItem) -> dict:
    return {
        "action_item_id": item.id,
        "description": item.description,
        "assigned_to": item.assigned_to,
        "due_date": item.due_date,
        "completed": item.completed,
    }


def interaction_dict(
    interaction: models.SalesInteraction,
    action_items: list[models.InteractionActionItem],
) -> dict:
    return {
        "interaction_id": interaction.id,
        "lead_id": interaction.lead_id,
        "interaction_type": interaction.interaction_type,
        "contact_name": interaction.contact_name,
        "contact_role": interaction.contact_role,
        "company_name": interaction.company_name,
        "duration_minutes": interaction.duration_minutes,
        "timestamp": interaction.timestamp,
        "summary": interaction.summary,
        "key_discussion_points": interaction.key_discussion_points or [],
        "action_items": [action_item_dict(item) for item in action_items],
    }


@router.post(
    "/conversations/summarize",
    response_model=schemas.ConversationSummaryResponse,
)
def summarize(payload: schemas.ConversationSummaryRequest, db: Session = Depends(get_db)):
    lead = db.get(models.Lead, payload.lead_id)
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")

    try:
        result = summarize_conversation(payload.transcript)
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Conversation summarization failed: {exc}",
        ) from exc

    interaction = models.SalesInteraction(
        lead_id=lead.id,
        interaction_type=payload.interaction_type,
        contact_name=lead.contact_person or "Unknown contact",
        contact_role=None,
        company_name=lead.company_name,
        duration_minutes=None,
        summary=result["summary"],
        key_discussion_points=result.get("key_discussion_points") or [],
        timestamp=datetime.utcnow(),
    )
    db.add(interaction)
    db.flush()

    action_items = []
    for raw_item in result.get("action_items") or []:
        if not isinstance(raw_item, dict) or not raw_item.get("description"):
            continue
        item = models.InteractionActionItem(
            interaction_id=interaction.id,
            description=str(raw_item["description"]),
            assigned_to=str(raw_item.get("assigned_to") or "Sales team"),
            due_date=parse_due_date(raw_item.get("due_date")),
        )
        db.add(item)
        db.flush()
        action_items.append(item)

    db.add(models.RecentActivity(
        lead_id=lead.id,
        activity_type="discovery_call",
        title=f"{payload.interaction_type} summary created",
        description="AI extracted the meeting summary and action items.",
    ))
    db.commit()
    db.refresh(interaction)

    data = interaction_dict(interaction, action_items)
    return {
        "interaction_id": data["interaction_id"],
        "summary": data["summary"],
        "key_discussion_points": data["key_discussion_points"],
        "action_items": data["action_items"],
        "contact_name": data["contact_name"],
        "contact_role": data["contact_role"],
        "company_name": data["company_name"],
        "duration_minutes": data["duration_minutes"],
        "timestamp": data["timestamp"],
        "interaction_type": data["interaction_type"],
    }


@router.get(
    "/interactions/{lead_id}",
    response_model=list[schemas.SalesInteractionOut],
)
def get_interactions(lead_id: int, db: Session = Depends(get_db)):
    if not db.get(models.Lead, lead_id):
        raise HTTPException(status_code=404, detail="Lead not found")

    interactions = (
        db.query(models.SalesInteraction)
        .filter(models.SalesInteraction.lead_id == lead_id)
        .order_by(models.SalesInteraction.timestamp.desc())
        .all()
    )
    response = []
    for interaction in interactions:
        items = (
            db.query(models.InteractionActionItem)
            .filter(models.InteractionActionItem.interaction_id == interaction.id)
            .order_by(models.InteractionActionItem.created_at.asc())
            .all()
        )
        response.append(interaction_dict(interaction, items))
    return response


@router.patch(
    "/interactions/{interaction_id}/action-items",
    response_model=schemas.ActionItemOut,
)
def update_action_item(
    interaction_id: int,
    payload: schemas.UpdateActionItemRequest,
    db: Session = Depends(get_db),
):
    item = db.get(models.InteractionActionItem, payload.action_item_id)
    if item is None or item.interaction_id != interaction_id:
        raise HTTPException(status_code=404, detail="Action item not found")

    item.completed = payload.completed
    db.commit()
    db.refresh(item)
    return action_item_dict(item)


@router.get("/activity/{lead_id}", response_model=list[schemas.RecentActivityOut])
def get_activity(lead_id: int, db: Session = Depends(get_db)):
    if not db.get(models.Lead, lead_id):
        raise HTTPException(status_code=404, detail="Lead not found")

    activities = (
        db.query(models.RecentActivity)
        .filter(models.RecentActivity.lead_id == lead_id)
        .order_by(models.RecentActivity.timestamp.desc())
        .limit(50)
        .all()
    )
    return [
        {
            "activity_id": activity.id,
            "lead_id": activity.lead_id,
            "activity_type": activity.activity_type,
            "title": activity.title,
            "description": activity.description,
            "timestamp": activity.timestamp,
        }
        for activity in activities
    ]
