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