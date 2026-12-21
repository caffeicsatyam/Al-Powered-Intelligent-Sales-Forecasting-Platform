# Defines how data is validated and returned through APIs and reqests schemas
from datetime import date, datetime
from decimal import Decimal
from typing import Literal, Optional
from pydantic import (
    Field,
    EmailStr,
    BaseModel,
    ConfigDict,
    field_validator,
)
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


class EmailDraftOut(BaseModel):
    subject: str = Field(min_length=1)
    body: str = Field(min_length=1)


class LeadScoreOut(BaseModel):
    score: int = Field(ge=0, le=100)
    qualification_label: str
    factors: list[str]
    score_basis: str


class OutreachRecommendationsOut(BaseModel):
    recommended_next_action: str
    suggested_channel: str
    follow_up_timing: str
    engagement_sequence: list[str]
    information_sufficient: bool
    missing_information: list[str]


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
    conversation_probability: Optional[float] = None
    probability_source: Optional[str] = None
    created_at: datetime


class AutomatedScoreOut(ScoreOut):
    feature_rationale: dict[str, str]
    missing_information: list[str]
    score_basis: str


class RecommendationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    lead_id: int
    channel: str
    follow_up_timing: str
    strategy: str
    next_action: str
    created_at: datetime


class SalesRecordCreate(BaseModel):
    sale_date: date
    amount: Decimal = Field(gt=0)
    salesperson_name: str = Field(min_length=1, max_length=150)
    description: Optional[str] = None


class SalesRecordResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    sale_date: date
    amount: float
    salesperson_name: Optional[str] = None
    description: Optional[str] = None
    created_at: datetime


class MonthlyRevenue(BaseModel):
    month: str
    revenue: float


class RevenueForecastingResponse(BaseModel):
    historical_data: list[MonthlyRevenue]
    forecast_data: list[MonthlyRevenue]
    total_predicted_revenue: float
    forecast_months: int
    model: str


class SalespersonPerformance(BaseModel):
    rank: int
    salesperson_name: str
    total_revenue: float
    total_sales: int
    average_sale_value: float


class SalesPerformanceResponse(BaseModel):
    total_revenue: float
    total_sales: int
    total_salespeople: int
    top_performer: Optional[str] = None
    rankings: list[SalespersonPerformance]


class ChatCitation(BaseModel):
    type: Literal["lead", "analysis", "email", "conversation"]
    id: int
    lead_id: int
    label: str
    subtitle: Optional[str] = None


class ChatInsightMetric(BaseModel):
    label: str
    value: str


class StructuredChatAnalysis(BaseModel):
    intent: str
    summary_badge: str
    key_findings: list[str] = Field(default_factory=list)
    metrics: list[ChatInsightMetric] = Field(default_factory=list)
    data_gaps: list[str] = Field(default_factory=list)
    follow_up_prompts: list[str] = Field(default_factory=list)


class ChatSessionCreate(BaseModel):
    title: Optional[str] = Field(default=None, max_length=200)
    active_lead_id: Optional[int] = None


class ChatSessionSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    title: str
    active_lead_id: Optional[int] = None
    created_at: datetime
    updated_at: datetime
    message_count: int = 0


class ChatMessageOut(BaseModel):
    id: int
    session_id: int
    role: Literal["user", "assistant"]
    content: str
    active_lead_id: Optional[int] = None
    structured_analysis: Optional[StructuredChatAnalysis] = None
    citations: list[ChatCitation] = Field(default_factory=list)
    created_at: datetime


class ChatSessionDetail(BaseModel):
    session: ChatSessionSummary
    messages: list[ChatMessageOut]


class ChatAskRequest(BaseModel):
    session_id: Optional[int] = None
    question: str = Field(min_length=1, max_length=4000)
    active_lead_id: Optional[int] = None


class ChatAskResponse(BaseModel):
    session: ChatSessionSummary
    user_message: ChatMessageOut
    assistant_message: ChatMessageOut


# Authentication Schemas


class UserRegister(BaseModel):
    name: str = Field(min_length=2, max_length=150)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)

    @field_validator("name")
    @classmethod
    def strip_name(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Name must contain at least 2 non-space characters.")
        return cleaned

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()

    @field_validator("password")
    @classmethod
    def validate_password_not_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Password cannot be blank.")
        return value


class UserLogin(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    email: EmailStr
    role: str
    is_active: bool
    created_at: datetime


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: Literal["bearer"] = "bearer"
    expires_in: int
    user: UserOut


class RefreshTokenRequest(BaseModel):
    refresh_token: str = Field(min_length=1)


class LogoutRequest(BaseModel):
    refresh_token: Optional[str] = None


class MessageResponse(BaseModel):
    message: str
