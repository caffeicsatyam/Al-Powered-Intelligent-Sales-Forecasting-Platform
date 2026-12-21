from datetime import date
import json
import os

os.environ.setdefault("DATABASE_URL", "sqlite://")

from fastapi.testclient import TestClient
from langchain_core.messages import AIMessage
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import models
from app.core.security import get_current_user
from app.database import Base, get_db
from app.main import app
from app.services import chatbot_graph
from app.services.chatbot_tools import build_readonly_analyst_tools


test_engine = create_engine(
    "sqlite://",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestSession = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)
Base.metadata.create_all(bind=test_engine)


def override_get_db():
    db = TestSession()
    try:
        yield db
    finally:
        db.close()


def override_get_current_user() -> models.User:
    return models.User(
        id=1,
        name="Test Operator",
        email="test@example.com",
        hashed_password="x",
        role="member",
        is_active=True,
    )


@pytest.fixture(autouse=True)
def setup_db():
    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_current_user] = override_get_current_user
    with TestSession() as db:
        db.query(models.ChatMessage).delete()
        db.query(models.ChatSession).delete()
        db.query(models.Conversation).delete()
        db.query(models.OutreachEmail).delete()
        db.query(models.CompanyAnalysis).delete()
        db.query(models.SalesRecord).delete()
        db.query(models.Lead).delete()
        db.commit()
    yield


client = TestClient(app)


def _seed_sample_account_graph() -> dict[str, int]:
    with TestSession() as db:
        lead_acme = models.Lead(
            company_name="Acme Robotics",
            industry="Manufacturing",
            contact_person="Elena Vance",
            email="elena@acmerobotics.io",
            technology_stack="Python, ROS2, AWS",
            description="Expanding warehouse automation lines.",
            status="Qualified",
        )
        lead_beta = models.Lead(
            company_name="Beta Health",
            industry="Healthcare",
            contact_person="Marcus Lin",
            email="marcus@betahealth.org",
            status="New",
        )
        db.add_all([lead_acme, lead_beta])
        db.flush()

        analysis = models.CompanyAnalysis(
            lead_id=lead_acme.id,
            company_overview="Acme Robotics builds autonomous warehouse fulfillment fleets.",
            business_needs="Predictive telemetry pipeline\nFleet uptime monitoring",
            opportunities="Unified observability\nAutomated maintenance alerts",
            industry_analysis="High demand across North American logistics hubs.",
            qualification_score=86,
            recommended_action="Schedule technical architecture review.",
        )
        email = models.OutreachEmail(
            lead_id=lead_acme.id,
            recipient="elena@acmerobotics.io",
            subject="Telemetry architecture for Acme Robotics",
            body="Hi Elena, following up on warehouse telemetry automation...",
            tone="consultative",
        )
        conv = models.Conversation(
            lead_id=lead_acme.id,
            meeting_title="Q4 Technical Discovery Call",
            message="",
            sender="system",
            transcript=(
                "Elena mentioned budget approval is targeted for Q1, "
                "and raised an objection regarding SOC2 compliance timeline."
            ),
            status="transcribed",
        )
        # Seed SalesRecord to verify the chatbot never surfaces or queries revenue data.
        sale = models.SalesRecord(
            sale_date=date(2026, 10, 15),
            amount=99000.0,
            salesperson_name="Secret Rep",
            description="Confidential revenue record",
        )
        db.add_all([analysis, email, conv, sale])
        db.commit()
        return {
            "acme_id": lead_acme.id,
            "beta_id": lead_beta.id,
            "analysis_id": analysis.id,
            "email_id": email.id,
            "conv_id": conv.id,
        }


class _FakeBoundLLM:
    def __init__(self, parent: "_FakeToolCallingLLM"):
        self._parent = parent

    def invoke(self, _messages):
        self._parent.bound_calls += 1
        if self._parent._cursor < len(self._parent._steps):
            msg = self._parent._steps[self._parent._cursor]
            self._parent._cursor += 1
            return msg
        return AIMessage(content="Final synthesized summary from tool observations.")


class _FakeToolCallingLLM:
    """Minimal deterministic LangChain-compatible chat model for testing LangGraph tool loops."""

    def __init__(self, script_steps: list[AIMessage]):
        self._steps = list(script_steps)
        self._cursor = 0
        self.bound_calls = 0

    def bind_tools(self, _tools):
        return _FakeBoundLLM(self)

    def invoke(self, _messages):
        return AIMessage(content="Final synthesized summary from tool observations.")


def test_readonly_tools_cover_exact_scope_and_cite_records():
    ids = _seed_sample_account_graph()
    citations: list[dict] = []

    with TestSession() as db:
        tools = {t.name: t for t in build_readonly_analyst_tools(db, citations)}
        assert set(tools.keys()) == {
            "search_leads",
            "get_account_dossier",
            "list_account_emails",
            "list_account_conversations",
            "search_transcripts",
            "compare_accounts_summary",
        }

        dossier = json.loads(
            tools["get_account_dossier"].invoke({"lead_id": ids["acme_id"]})
        )
        assert dossier["found"] is True
        assert dossier["lead"]["company_name"] == "Acme Robotics"
        assert dossier["company_analysis"]["qualification_score"] == 86
        assert dossier["outreach_email_count"] == 1
        assert dossier["transcribed_conversation_count"] == 1

        transcript_matches = json.loads(
            tools["search_transcripts"].invoke({"keyword": "SOC2"})
        )
        assert transcript_matches["count"] == 1
        assert transcript_matches["matches"][0]["company_name"] == "Acme Robotics"
        assert "SOC2" in transcript_matches["matches"][0]["snippet"]

        comparison = json.loads(tools["compare_accounts_summary"].invoke({}))
        assert comparison["total_matching_accounts"] == 2
        assert comparison["analyzed_accounts"] == 1
        assert comparison["missing_analysis_count"] == 1
        assert comparison["average_qualification_score"] == 86.0

        citation_types = {(c["type"], c["id"]) for c in citations}
        assert ("lead", ids["acme_id"]) in citation_types
        assert ("analysis", ids["analysis_id"]) in citation_types
        assert ("conversation", ids["conv_id"]) in citation_types


def test_langgraph_executes_tool_loop_and_respects_iteration_cap(monkeypatch):
    ids = _seed_sample_account_graph()

    fake_llm = _FakeToolCallingLLM(
        [
            AIMessage(
                content="",
                tool_calls=[
                    {
                        "name": "get_account_dossier",
                        "args": {"lead_id": ids["acme_id"]},
                        "id": "call_1",
                        "type": "tool_call",
                    },
                    {
                        "name": "list_account_conversations",
                        "args": {"lead_id": ids["acme_id"], "include_transcript": True},
                        "id": "call_2",
                        "type": "tool_call",
                    },
                ],
            ),
            AIMessage(
                content=(
                    "### Acme Robotics Analysis\n"
                    "- Qualification score is **86/100**.\n"
                    "- Call transcript flags a **SOC2 compliance timeline** objection."
                )
            ),
        ]
    )
    monkeypatch.setattr(chatbot_graph, "create_chat_model", lambda temperature=0.1: fake_llm)

    with TestSession() as db:
        result = chatbot_graph.run_analyst_graph(
            db,
            question="What objections came up in the call transcript for Acme Robotics?",
            active_lead_id=ids["acme_id"],
        )

    assert "86/100" in result["answer"]
    assert "SOC2" in result["answer"]
    assert result["structured_analysis"]["summary_badge"] == "Transcript Synthesis"
    assert any(
        m["label"] == "Qualification" and m["value"] == "86/100"
        for m in result["structured_analysis"]["metrics"]
    )
    assert any(c["type"] == "conversation" and c["id"] == ids["conv_id"] for c in result["citations"])

    # Verify infinite tool-call loops terminate cleanly at MAX_TOOL_ITERATIONS.
    looping_steps = [
        AIMessage(
            content="",
            tool_calls=[
                {
                    "name": "search_leads",
                    "args": {"query": "Acme"},
                    "id": f"loop_{i}",
                    "type": "tool_call",
                }
            ],
        )
        for i in range(10)
    ]
    looping_llm = _FakeToolCallingLLM(looping_steps)
    monkeypatch.setattr(chatbot_graph, "create_chat_model", lambda temperature=0.1: looping_llm)

    with TestSession() as db:
        capped = chatbot_graph.run_analyst_graph(
            db,
            question="Keep searching Acme",
            active_lead_id=ids["acme_id"],
        )
    assert looping_llm.bound_calls == chatbot_graph.MAX_TOOL_ITERATIONS + 1
    assert "Final synthesized summary" in capped["answer"]


def test_offline_fallback_and_persistence_endpoints_are_strictly_readonly(monkeypatch):
    ids = _seed_sample_account_graph()
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("GOOGLE_API_KEY", raising=False)

    # Validation check for blank question
    blank_res = client.post("/api/chat/ask", json={"question": "   "})
    assert blank_res.status_code == 422

    # First question auto-creates a session scoped to Acme Robotics
    ask_1 = client.post(
        "/api/chat/ask",
        json={
            "question": "Summarize Acme Robotics needs and call transcripts",
            "active_lead_id": ids["acme_id"],
        },
    )
    assert ask_1.status_code == 200
    body_1 = ask_1.json()
    session_id = body_1["session"]["id"]
    assert body_1["session"]["active_lead_id"] == ids["acme_id"]
    assert "Acme Robotics" in body_1["assistant_message"]["content"]
    assert "86/100" in body_1["assistant_message"]["content"]
    assert "SOC2" in body_1["assistant_message"]["content"]

    # Follow-up switching explicitly back to All Accounts (active_lead_id: null)
    ask_2 = client.post(
        "/api/chat/ask",
        json={
            "session_id": session_id,
            "question": "Compare all accounts",
            "active_lead_id": None,
        },
    )
    assert ask_2.status_code == 200
    body_2 = ask_2.json()
    assert body_2["session"]["active_lead_id"] is None
    assert "Beta Health" in body_2["assistant_message"]["content"]

    # Verify session listing & full thread retrieval
    sessions_res = client.get("/api/chat/sessions")
    assert sessions_res.status_code == 200
    assert len(sessions_res.json()) == 1
    assert sessions_res.json()[0]["message_count"] == 4

    detail_res = client.get(f"/api/chat/sessions/{session_id}")
    assert detail_res.status_code == 200
    assert len(detail_res.json()["messages"]) == 4

    # Verify business tables were NOT modified by any chatbot interaction
    with TestSession() as db:
        assert db.query(models.Lead).count() == 2
        assert db.query(models.CompanyAnalysis).count() == 1
        assert db.query(models.OutreachEmail).count() == 1
        assert db.query(models.Conversation).count() == 1
        assert db.query(models.SalesRecord).count() == 1

    # Delete session and verify cascade + 404
    del_res = client.delete(f"/api/chat/sessions/{session_id}")
    assert del_res.status_code == 200
    assert client.get(f"/api/chat/sessions/{session_id}").status_code == 404
