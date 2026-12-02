import os

import httpx

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..database import get_db
from .. import models


router = APIRouter(
    prefix="/api/crm",
    tags=["CRM Integration"]
)

HUBSPOT_BASE_URL = "https://api.hubapi.com"


def get_hubspot_token():
    token = os.getenv("HUBSPOT_ACCESS_TOKEN")

    if not token:
        raise HTTPException(
            status_code=503,
            detail="HubSpot access token is not configured"
        )

    return token


def hubspot_request(method, endpoint, token, **kwargs):
    headers = {
        "Authorization": f"Bearer {token}",
        "Content-Type": "application/json"
    }

    try:
        response = httpx.request(
            method,
            f"{HUBSPOT_BASE_URL}{endpoint}",
            headers=headers,
            timeout=20.0,
            **kwargs
        )

        response.raise_for_status()
        return response.json()

    except httpx.HTTPStatusError as exc:
        raise HTTPException(
            status_code=502,
            detail="HubSpot API request failed"
        ) from exc

    except httpx.RequestError as exc:
        raise HTTPException(
            status_code=502,
            detail="Unable to connect to HubSpot"
        ) from exc


# CONNECT HUBSPOT

@router.post("/connect")
def connect_hubspot():

    token = get_hubspot_token()

    hubspot_request(
        "GET",
        "/crm/v3/objects/contacts",
        token,
        params={"limit": 1, "properties": "email"}
    )

    return {
        "connected": True,
        "message": "HubSpot connected successfully"
    }


# CHECK CONNECTION STATUS

@router.get("/status")
def get_crm_status():

    token = get_hubspot_token()

    hubspot_request(
        "GET",
        "/crm/v3/objects/contacts",
        token,
        params={"limit": 1, "properties": "email"}
    )

    return {
        "connected": True,
        "provider": "HubSpot",
        "message": "CRM connection is active"
    }


# SYNCHRONIZE LEADS

@router.post("/sync")
def sync_leads(
    db: Session = Depends(get_db)
):

    token = get_hubspot_token()

    leads = (
        db.query(models.Lead)
        .order_by(models.Lead.id.asc())
        .all()
    )

    created = 0
    updated = 0
    skipped = 0
    failed = []

    for lead in leads:

        if not lead.email:
            skipped += 1
            continue

        try:
            name_parts = (
                (lead.contact_person or "").strip().split(maxsplit=1)
            )

            first_name = name_parts[0] if name_parts else ""
            last_name = name_parts[1] if len(name_parts) > 1 else ""

            properties = {
                "email": lead.email,
                "firstname": first_name,
                "lastname": last_name,
                "phone": lead.phone or "",
                "company": lead.company_name,
                "website": lead.website or ""
            }

            # Search existing contact by email

            search_result = hubspot_request(
                "POST",
                "/crm/v3/objects/contacts/search",
                token,
                json={
                    "filterGroups": [
                        {
                            "filters": [
                                {
                                    "propertyName": "email",
                                    "operator": "EQ",
                                    "value": lead.email
                                }
                            ]
                        }
                    ],
                    "limit": 1
                }
            )

            existing = search_result.get("results", [])

            if existing:

                contact_id = existing[0]["id"]

                hubspot_request(
                    "PATCH",
                    f"/crm/v3/objects/contacts/{contact_id}",
                    token,
                    json={"properties": properties}
                )

                updated += 1

            else:

                hubspot_request(
                    "POST",
                    "/crm/v3/objects/contacts",
                    token,
                    json={"properties": properties}
                )

                created += 1

        except HTTPException as exc:
            failed.append({
                "lead_id": lead.id,
                "email": lead.email,
                "error": exc.detail
            })

    return {
        "provider": "HubSpot",
        "total_leads": len(leads),
        "created": created,
        "updated": updated,
        "skipped": skipped,
        "failed_count": len(failed),
        "errors": failed,
        "message": "CRM synchronization completed"
    }