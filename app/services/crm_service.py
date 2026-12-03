import requests

HUBSPOT_CONTACTS_URL = (
    "https://api.hubapi.com/crm/v3/objects/contacts"
)


def _text(value) -> str:
    """Normalize HubSpot's nullable property values to trimmed text."""
    return str(value).strip() if value is not None else ""


#fetches data from CRM 
def fetch_hubspot_contacts(access_token: str):
    headers = {
        "Authorization": f"Bearer {access_token}",
        "Content-Type": "application/json"
    }

    params = {
        "limit": 100,
        "properties": ( "firstname,lastname,email,phone" "company,industry,website")
    }

    contacts = []

    while True:
        response = requests.get(HUBSPOT_CONTACTS_URL, headers=headers, params=params, timeout=30)
        response.raise_for_status()
        data = response.json()

        contacts.extend(data.get("results", []))

        paging = data.get("paging", {}).get("next")

        if not paging:
            break

        params["after"] = paging["after"]
    return contacts


# converts fetched CRM contact into PostgressSQL 
def convert_contact(contact):
    properties = contact.get("properties", {})

    first_name = _text(properties.get("firstname"))
    last_name = _text(properties.get("lastname"))

    contact_person = " ".join(part for part in (first_name, last_name) if part)

    return {
        # HubSpot contacts often do not have associated company or industry
        # properties.  Both fields are required by the local Lead schema.
        "company_name": _text(properties.get("company")) or "Unknown company",
        "industry": _text(properties.get("industry")) or "Unknown",
        "contact_person": contact_person,
        "email": _text(properties.get("email")) or None,
        "phone": _text(properties.get("phone")) or None,
        "website": _text(properties.get("website")) or None,
        "status": _text(properties.get("status")) or "New",
    }
