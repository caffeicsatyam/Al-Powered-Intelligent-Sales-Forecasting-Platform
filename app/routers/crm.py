from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from .. import models, schemas
from ..auth import get_current_user
from ..database import get_db


router = APIRouter(
    prefix="/api/crm",
    tags=["CRM Sync"],
    dependencies=[Depends(get_current_user)],
)


def serialize_log(log: models.CRMSyncLog) -> dict:
    return {
        "sync_id": log.id,
        "lead_id": log.lead_id,
        "crm_platform": log.crm_platform,
        "sync_status": log.sync_status,
        "timestamp": log.timestamp,
        "message": log.message,
        "previous_stage": log.previous_stage,
        "current_stage": log.current_stage,
    }


@router.get("/sync/{lead_id}", response_model=list[schemas.CRMSyncLogOut])
def get_sync_logs(lead_id: int, db: Session = Depends(get_db)):
    if not db.get(models.Lead, lead_id):
        raise HTTPException(status_code=404, detail="Lead not found")

    logs = (
        db.query(models.CRMSyncLog)
        .filter(models.CRMSyncLog.lead_id == lead_id)
        .order_by(models.CRMSyncLog.timestamp.desc())
        .all()
    )
    return [serialize_log(log) for log in logs]


@router.post("/sync/{lead_id}", response_model=schemas.CRMSyncLogOut)
def sync_lead(lead_id: int, db: Session = Depends(get_db)):
    lead = db.get(models.Lead, lead_id)
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")

    log = models.CRMSyncLog(
        lead_id=lead_id,
        crm_platform="HubSpot",
        sync_status="Synced",
        message=f"{lead.company_name} was synced to HubSpot.",
        timestamp=datetime.utcnow(),
    )
    db.add(log)
    db.add(models.RecentActivity(
        lead_id=lead_id,
        activity_type="outreach_sent",
        title="CRM sync completed",
        description=f"{lead.company_name} synced to HubSpot.",
    ))
    db.commit()
    db.refresh(log)
    return serialize_log(log)
