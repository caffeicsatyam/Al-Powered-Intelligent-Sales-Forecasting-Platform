import os
from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
)
from sqlalchemy.orm import Session
from datetime import datetime

from ..database import get_db
from .. import models
from ..services.crm_service import fetch_hubspot_contacts, convert_contact

router = APIRouter(
    prefix="/api/crm",
    tags=["CRM Integration"],
)

HUBSPOT_SERVICE_KEY_ENV = "HUBSPOT_SERVICE_KEY"
ENVIRONMENT_MANAGED_TOKEN = "environment-managed"


def get_crm_access_token(provider: str) -> str:
    """Return a CRM token from the server environment, never from the client."""
    if provider != "hubspot":
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported CRM provider '{provider}'",
        )

    access_token = os.getenv(HUBSPOT_SERVICE_KEY_ENV, "").strip()
    if not access_token:
        raise HTTPException(
            status_code=503,
            detail=(
                f"HubSpot is not configured. Set {HUBSPOT_SERVICE_KEY_ENV} "
                "in the server environment."
            ),
        )
    return access_token

# connecting hubspot
# check the connections status
# syncing contacts
# view the sync logs ( history )


# post /api/crm/connect
# The HubSpot token is read from HUBSPOT_SERVICE_KEY on the server.
# response: { "message": "Connected successfully", "provider" : "hubspot", "connection" : true }


@router.post("/connect")
def connect_crm(
    provider: str,
    db: Session = Depends(get_db),
):
    get_crm_access_token(provider)

    connection = (
        db.query(models.CRMConnection)
        .filter(models.CRMConnection.provider == provider)
        .first()
    )

    if connection:
        connection.encrypted_access_token = ENVIRONMENT_MANAGED_TOKEN
        connection.is_connected = True
        connection.connected_at = datetime.utcnow()
    else:
        connection = models.CRMConnection(
            provider=provider,
            encrypted_access_token=ENVIRONMENT_MANAGED_TOKEN,
        )
        db.add(connection)

    db.commit()

    return {
        "message": "Connected successfully",
        "provider": provider,
        "connection": True,
    }


#post /api/crm/status


@router.get("/status")
def crm_status(
    provider: str,
    db: Session = Depends(get_db),
):
    connection = (
        db.query(models.CRMConnection)
        .filter(models.CRMConnection.provider == provider)
        .first()
    )

    if not connection:
        raise HTTPException(
            status_code=404,
            detail=f"No CRM connection found for provider '{provider}'",
        )

    return {
        "provider": connection.provider,
        "is_connected": connection.is_connected,
        "connected_at": connection.connected_at,
        "last_synced_at": connection.last_synced_at,
    }


#post /api/crm/sync
# expected { "message" : "CRM Sync completed", "total_contacts":50, "created":40, "updated":10 }


@router.post("/sync")
def sync_crm(
    provider: str,
    db: Session = Depends(get_db),
):
    connection = (
        db.query(models.CRMConnection)
        .filter(models.CRMConnection.provider == provider)
        .first()
    )

    if not connection or not connection.is_connected:
        raise HTTPException(
            status_code=400,
            detail=f"CRM provider '{provider}' is not connected",
        )

    contacts = fetch_hubspot_contacts(get_crm_access_token(provider))

    created = 0
    updated = 0

    for contact in contacts:
        data = convert_contact(contact)
        existing = None
        if data["email"]:
            existing = (
                db.query(models.Lead)
                .filter(models.Lead.email == data["email"])
                .first()
            )
        if existing:
            for key, value in data.items():
                setattr(existing, key, value)
            lead = existing
            sync_message = "Updated from CRM sync"
            updated += 1
        else:
            lead = models.Lead(**data)
            db.add(lead)
            # Assign an ID before creating the log row.  The deployed
            # crm_sync_logs table requires lead_id to be non-null.
            db.flush()
            sync_message = "Created from CRM sync"
            created += 1

        db.add(
            models.CRMSyncLog(
                lead_id=lead.id,
                crm_platform=provider,
                sync_status="completed",
                message=sync_message,
            )
        )

    connection.last_synced_at = datetime.utcnow()

    db.commit()

    return {
        "message": "CRM Sync completed",
        "total_contacts": len(contacts),
        "created": created,
        "updated": updated,
    }
