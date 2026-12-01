from datetime import datetime

from typing import Optional

from pydantic import (
    BaseModel,
    EmailStr,
    ConfigDict,
    Field
)


class UserCreate(BaseModel):

    email: EmailStr

    password: str = Field(min_length=8, max_length=128)


class UserOut(BaseModel):

    model_config = ConfigDict(from_attributes=True)

    id: int

    email: EmailStr

    created_at: datetime


class TokenOut(BaseModel):

    access_token: str

    token_type: str = "bearer"

    user: UserOut


class EmailGenerationRequest(BaseModel):

    tone: str = "professional"

    service_offered: str = (
        "Software development and technology solutions"
    )

    additional_context: Optional[str] = None


class EmailOut(BaseModel):

    model_config = ConfigDict(from_attributes=True)

    id: int

    lead_id: int

    recipient: str

    subject: str

    body: str

    tone: str

    created_at: datetime


class ScoreRequest(BaseModel):

    company_growth: int = Field(ge=0, le=10)

    industry_match: int = Field(ge=0, le=10)

    technology_alignment: int = Field(ge=0, le=10)

    business_need: int = Field(ge=0, le=10)

    engagement_level: int = Field(ge=0, le=10)



class ScoreOut(BaseModel):

    model_config = ConfigDict(from_attributes=True)

    id: int

    lead_id: int

    company_growth: int

    industry_match: int

    technology_alignment: int

    business_need: int

    engagement_level: int

    total_score: int

    priority: str

    conversation_probability: Optional[float]

    probability_source: Optional[str]

    created_at: datetime


class RecommendationOut(BaseModel):

    model_config = ConfigDict(from_attributes=True)

    id: int

    lead_id: int

    channel: str

    follow_up_timing: str

    strategy: str

    next_action: str

    created_at: datetime



class LeadCreate(BaseModel):

    company_name: str = Field(min_length=1, max_length=200)

    industry: str = Field(min_length=1, max_length=120)

    contact_person: Optional[str] = None

    email: Optional[EmailStr] = None

    phone: Optional[str] = None

    website: Optional[str] = None

    employee_count: Optional[str] = None

    location: Optional[str] = None

    description: Optional[str] = None

    technology_stack: Optional[str] = None

    status: str = "New"


class LeadUpdate(BaseModel):

    company_name: Optional[str] = None

    industry: Optional[str] = None

    contact_person: Optional[str] = None

    email: Optional[EmailStr] = None

    phone: Optional[str] = None

    website: Optional[str] = None

    employee_count: Optional[str] = None

    location: Optional[str] = None

    description: Optional[str] = None

    technology_stack: Optional[str] = None

    status: Optional[str] = None


class LeadOut(BaseModel):

    model_config = ConfigDict(from_attributes=True)

    id: int

    company_name: str

    industry: str

    contact_person: Optional[str]

    email: Optional[str]

    phone: Optional[str]

    website: Optional[str]

    employee_count: Optional[str]

    location: Optional[str]

    description: Optional[str]

    technology_stack: Optional[str]

    status: str

    created_at: datetime

    updated_at: datetime


class AnalysisOut(BaseModel):

    model_config = ConfigDict(from_attributes=True)

    id: int

    lead_id: int

    company_overview: str

    business_needs: str

    opportunities: str

    industry_analysis: str

    qualification_score: int

    recommended_action: str

    generated_at: datetime


class CRMSyncLogOut(BaseModel):

    model_config = ConfigDict(from_attributes=True)

    sync_id: int
    lead_id: int
    crm_platform: str
    sync_status: str
    timestamp: datetime
    message: Optional[str] = None
    previous_stage: Optional[str] = None
    current_stage: Optional[str] = None

    @classmethod
    def model_validate(cls, obj, **kwargs):
        if hasattr(obj, "id"):
            data = {
                "sync_id": obj.id,
                "lead_id": obj.lead_id,
                "crm_platform": obj.crm_platform,
                "sync_status": obj.sync_status,
                "timestamp": obj.timestamp,
                "message": obj.message,
                "previous_stage": obj.previous_stage,
                "current_stage": obj.current_stage,
            }
            return super().model_validate(data, **kwargs)
        return super().model_validate(obj, **kwargs)


class ActionItemOut(BaseModel):

    model_config = ConfigDict(from_attributes=True)

    action_item_id: int
    description: str
    assigned_to: str
    due_date: Optional[datetime] = None
    completed: bool

    @classmethod
    def model_validate(cls, obj, **kwargs):
        if hasattr(obj, "id"):
            return super().model_validate({
                "action_item_id": obj.id,
                "description": obj.description,
                "assigned_to": obj.assigned_to,
                "due_date": obj.due_date,
                "completed": obj.completed,
            }, **kwargs)
        return super().model_validate(obj, **kwargs)


class SalesInteractionOut(BaseModel):

    model_config = ConfigDict(from_attributes=True)

    interaction_id: int
    lead_id: int
    interaction_type: str
    contact_name: str
    contact_role: Optional[str] = None
    company_name: str
    duration_minutes: Optional[int] = None
    timestamp: datetime
    summary: str
    key_discussion_points: list[str] = []
    action_items: list[ActionItemOut] = []

    @classmethod
    def model_validate(cls, obj, **kwargs):
        if hasattr(obj, "id"):
            return super().model_validate({
                "interaction_id": obj.id,
                "lead_id": obj.lead_id,
                "interaction_type": obj.interaction_type,
                "contact_name": obj.contact_name,
                "contact_role": obj.contact_role,
                "company_name": obj.company_name,
                "duration_minutes": obj.duration_minutes,
                "timestamp": obj.timestamp,
                "summary": obj.summary,
                "key_discussion_points": obj.key_discussion_points or [],
                "action_items": getattr(obj, "_action_items", []),
            }, **kwargs)
        return super().model_validate(obj, **kwargs)


class ConversationSummaryRequest(BaseModel):

    lead_id: int
    interaction_type: str
    transcript: str = Field(min_length=1)


class ConversationSummaryResponse(BaseModel):

    interaction_id: int
    summary: str
    key_discussion_points: list[str]
    action_items: list[ActionItemOut]
    contact_name: Optional[str] = None
    contact_role: Optional[str] = None
    company_name: Optional[str] = None
    duration_minutes: Optional[int] = None
    timestamp: datetime
    interaction_type: str


class UpdateActionItemRequest(BaseModel):

    action_item_id: int
    completed: bool


class RecentActivityOut(BaseModel):

    model_config = ConfigDict(from_attributes=True)

    activity_id: int
    lead_id: int
    activity_type: str
    title: str
    description: Optional[str] = None
    timestamp: datetime

    @classmethod
    def model_validate(cls, obj, **kwargs):
        if hasattr(obj, "id"):
            return super().model_validate({
                "activity_id": obj.id,
                "lead_id": obj.lead_id,
                "activity_type": obj.activity_type,
                "title": obj.title,
                "description": obj.description,
                "timestamp": obj.timestamp,
            }, **kwargs)
        return super().model_validate(obj, **kwargs)