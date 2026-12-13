import json
import os
import re
from typing import Annotated, Any, Literal, Optional
import warnings

warnings.filterwarnings(
    "ignore",
    message=".*Core Pydantic V1 functionality.*",
    category=UserWarning,
)

from dotenv import load_dotenv
from langchain_core.messages import (
    AIMessage,
    AnyMessage,
    HumanMessage,
    SystemMessage,
    ToolMessage,
)
from langchain_google_genai import ChatGoogleGenerativeAI
from langgraph.graph import END, START, StateGraph
from langgraph.graph.message import add_messages
from langgraph.prebuilt import ToolNode
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from typing_extensions import TypedDict

from .. import models
from .ai_service import get_gemini_api_key
from .chatbot_tools import build_readonly_analyst_tools

load_dotenv()

MAX_TOOL_ITERATIONS = 5
MAX_HISTORY_MESSAGES = 12


class MissingGeminiKeyError(RuntimeError):
    """Raised when neither GEMINI_API_KEY nor GOOGLE_API_KEY is configured."""


class _StructuredInsightModel(BaseModel):
    summary_badge: str = Field(
        description="Short 2-5 word classification label for the analysis."
    )
    key_findings: list[str] = Field(
        default_factory=list,
        description="Up to 4 concise factual bullet takeaways grounded in DB records.",
    )
    metrics: list[dict[str, str]] = Field(
        default_factory=list,
        description="Up to 4 label/value pairs e.g. {'label': 'Qualification', 'value': '82/100'}.",
    )
    data_gaps: list[str] = Field(
        default_factory=list,
        description="Up to 3 missing data points noticed (e.g. no transcribed call yet).",
    )
    follow_up_prompts: list[str] = Field(
        default_factory=list,
        description="Up to 3 relevant next questions the user can ask.",
    )


class AnalystGraphState(TypedDict):
    messages: Annotated[list[AnyMessage], add_messages]
    question: str
    active_lead_id: Optional[int]
    resolved_lead_ids: list[int]
    intent: Literal[
        "single_account",
        "cross_account",
        "transcript_analysis",
        "outreach_review",
    ]
    tool_iterations: int
    final_markdown: str
    structured_analysis: Optional[dict[str, Any]]


def create_chat_model(temperature: float = 0.1) -> Any:
    """Create a Gemini LangChain chat model using project environment variables."""
    api_key = get_gemini_api_key()
    if not api_key:
        raise MissingGeminiKeyError(
            "GEMINI_API_KEY or GOOGLE_API_KEY is not configured."
        )
    model_name = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
    return ChatGoogleGenerativeAI(
        model=model_name,
        google_api_key=api_key,
        temperature=temperature,
    )


def _extract_text_content(content: Any) -> str:
    """Normalize string or Gemini multi-part block content into plain markdown text."""
    if isinstance(content, str):
        return content.strip()
    if isinstance(content, list):
        parts: list[str] = []
        for item in content:
            if isinstance(item, str):
                if item.strip():
                    parts.append(item.strip())
            elif isinstance(item, dict):
                text = item.get("text")
                if isinstance(text, str) and text.strip():
                    parts.append(text.strip())
        return "\n".join(parts).strip()
    return str(content or "").strip()


def _detect_intent(
    question: str, has_scoped_lead: bool
) -> Literal[
    "single_account",
    "cross_account",
    "transcript_analysis",
    "outreach_review",
]:
    lowered = question.lower()
    if any(
        kw in lowered
        for kw in (
            "transcript",
            "call",
            "meeting",
            "objection",
            "conversation",
            "whisper",
            "audio",
            "discuss",
        )
    ):
        return "transcript_analysis"
    if any(
        kw in lowered
        for kw in ("email", "outreach", "draft", "subject", "tone", "follow-up", "follow up")
    ):
        return "outreach_review"
    if has_scoped_lead:
        return "single_account"
    return "cross_account"


def _resolve_lead_mentions(
    db: Session, question: str, active_lead_id: Optional[int]
) -> tuple[list[int], list[str]]:
    resolved_ids: list[int] = []
    hints: list[str] = []

    if active_lead_id is not None:
        active = db.get(models.Lead, active_lead_id)
        if active:
            resolved_ids.append(active.id)
            hints.append(
                f"Active scoped lead: Lead #{active.id} ({active.company_name}, {active.industry}, stage={active.status})"
            )

    lowered_q = question.lower()
    all_leads = (
        db.query(models.Lead.id, models.Lead.company_name, models.Lead.industry, models.Lead.status)
        .order_by(models.Lead.updated_at.desc())
        .limit(200)
        .all()
    )
    for lead_id, company_name, industry, status in all_leads:
        name = (company_name or "").strip()
        if len(name) >= 3 and name.lower() in lowered_q and lead_id not in resolved_ids:
            resolved_ids.append(lead_id)
            hints.append(
                f"Mentioned lead: Lead #{lead_id} ({name}, {industry}, stage={status})"
            )

    return resolved_ids, hints


def _build_system_prompt(intent: str, context_hints: list[str]) -> str:
    hints_block = (
        "\n".join(f"- {hint}" for hint in context_hints)
        if context_hints
        else "- No specific lead pre-selected; search or compare across accounts as needed."
    )
    return f"""You are Genie, the SalesGenie AI Account & Conversation Analyst.
Your role is STRICTLY READ-ONLY analytical Q&A and summarization over:
1. Prospect leads (`Lead` profiles)
2. Saved AI company analyses (`CompanyAnalysis`)
3. Saved outreach email drafts (`OutreachEmail`)
4. Uploaded sales call/meeting records and transcripts (`Conversation`)

STRICT BOUNDARIES:
- You do NOT have access to revenue forecasts, sales records, salesperson leaderboards, or CRM sync logs. If asked about those, state clearly that your scope covers only account intelligence, outreach emails, and conversation transcripts.
- You are strictly read-only. Never claim to modify leads, send emails, or trigger analyses.
- Base every claim on tool outputs from the current database. Never invent facts, metrics, email history, or transcript quotes.
- When a lead has no saved CompanyAnalysis, no OutreachEmail drafts, or no transcribed Conversation, explicitly surface that gap.
- Cite concrete company names, lead IDs, meeting titles, or email subjects in your answer.
- Format your answer clearly using concise Markdown headings and bullet points.

Detected analytical intent: {intent}
Context hints:
{hints_block}
"""


def _collect_tool_snapshots(messages: list[AnyMessage]) -> list[dict[str, Any]]:
    snapshots: list[dict[str, Any]] = []
    for msg in messages:
        if isinstance(msg, ToolMessage):
            raw = _extract_text_content(msg.content)
            try:
                parsed = json.loads(raw)
                if isinstance(parsed, dict):
                    snapshots.append(parsed)
            except json.JSONDecodeError:
                continue
    return snapshots


def _build_deterministic_structured(
    intent: str,
    final_markdown: str,
    citations: list[dict[str, Any]],
    tool_snapshots: list[dict[str, Any]],
) -> dict[str, Any]:
    badge_map = {
        "single_account": "Account Deep Dive",
        "cross_account": "Pipeline Intelligence",
        "transcript_analysis": "Transcript Synthesis",
        "outreach_review": "Outreach Review",
    }

    bullet_lines = [
        re.sub(r"^[-*•\d.)\s]+", "", line).strip()
        for line in final_markdown.splitlines()
        if re.match(r"^\s*([-*•]|\d+[.)])\s+", line)
    ]
    key_findings = [line for line in bullet_lines if line][:4]
    if not key_findings and final_markdown:
        first_sentence = final_markdown.split("\n", 1)[0].strip()
        if first_sentence:
            key_findings = [first_sentence[:220]]

    metrics: list[dict[str, str]] = []
    data_gaps: list[str] = []

    for snap in tool_snapshots:
        if snap.get("found") is True and "lead" in snap:
            lead = snap["lead"]
            analysis = snap.get("company_analysis")
            if analysis and analysis.get("qualification_score") is not None:
                metrics.append(
                    {
                        "label": "Qualification",
                        "value": f"{analysis['qualification_score']}/100",
                    }
                )
            else:
                data_gaps.append(
                    f"No saved CompanyAnalysis for {lead.get('company_name', 'account')}."
                )
            metrics.append(
                {
                    "label": "Outreach Emails",
                    "value": str(snap.get("outreach_email_count", 0)),
                }
            )
            metrics.append(
                {
                    "label": "Transcribed Calls",
                    "value": f"{snap.get('transcribed_conversation_count', 0)}/{snap.get('conversation_count', 0)}",
                }
            )
            if snap.get("transcribed_conversation_count", 0) == 0:
                data_gaps.append(
                    f"No transcribed call recordings for {lead.get('company_name', 'account')}."
                )
        elif "total_matching_accounts" in snap:
            metrics.append(
                {
                    "label": "Matched Accounts",
                    "value": str(snap["total_matching_accounts"]),
                }
            )
            if snap.get("average_qualification_score") is not None:
                metrics.append(
                    {
                        "label": "Avg Qualification",
                        "value": f"{snap['average_qualification_score']}/100",
                    }
                )
            if snap.get("missing_analysis_count", 0) > 0:
                data_gaps.append(
                    f"{snap['missing_analysis_count']} account(s) have no saved CompanyAnalysis."
                )
        elif "matches" in snap and "keyword" in snap:
            metrics.append(
                {
                    "label": f"Matches '{snap['keyword']}'",
                    "value": str(snap.get("count", 0)),
                }
            )

    # Deduplicate metrics and gaps while keeping order
    seen_metric_labels: set[str] = set()
    unique_metrics: list[dict[str, str]] = []
    for item in metrics:
        if item["label"] not in seen_metric_labels:
            seen_metric_labels.add(item["label"])
            unique_metrics.append(item)

    unique_gaps = list(dict.fromkeys(data_gaps))[:3]

    if any(c["type"] == "lead" for c in citations) and intent != "cross_account":
        follow_ups = [
            "What objections or risks appeared in their call transcripts?",
            "Review all saved outreach email drafts and positioning gaps.",
            "Compare this account's business needs against similar leads.",
        ]
    else:
        follow_ups = [
            "Which Qualified leads are missing a saved company analysis?",
            "Search all call transcripts for pricing or timeline concerns.",
            "Summarize outreach coverage across active prospects.",
        ]

    return {
        "intent": intent,
        "summary_badge": badge_map.get(intent, "Account Analysis"),
        "key_findings": key_findings,
        "metrics": unique_metrics[:4],
        "data_gaps": unique_gaps,
        "follow_up_prompts": follow_ups[:3],
    }


def _compile_analyst_graph(db: Session, llm: Any, citation_collector: list[dict[str, Any]]):
    tools = build_readonly_analyst_tools(db, citation_collector)
    llm_with_tools = llm.bind_tools(tools)
    tool_node = ToolNode(tools)

    def resolve_context(state: AnalystGraphState) -> dict[str, Any]:
        resolved_ids, hints = _resolve_lead_mentions(
            db, state["question"], state.get("active_lead_id")
        )
        intent = _detect_intent(state["question"], bool(resolved_ids))
        system_msg = SystemMessage(content=_build_system_prompt(intent, hints))
        return {
            "resolved_lead_ids": resolved_ids,
            "intent": intent,
            "messages": [system_msg],
        }

    def analyst_agent(state: AnalystGraphState) -> dict[str, Any]:
        # Place SystemMessage at the start of the model prompt alongside conversation turns.
        system_msgs = [m for m in state["messages"] if isinstance(m, SystemMessage)]
        other_msgs = [m for m in state["messages"] if not isinstance(m, SystemMessage)]
        ordered_msgs = (system_msgs[-1:] + other_msgs) if system_msgs else other_msgs
        response = llm_with_tools.invoke(ordered_msgs)
        return {"messages": [response]}

    def route_after_agent(state: AnalystGraphState) -> str:
        last_msg = state["messages"][-1] if state["messages"] else None
        tool_calls = getattr(last_msg, "tool_calls", None) or []
        if tool_calls and state.get("tool_iterations", 0) < MAX_TOOL_ITERATIONS:
            return "tools"
        return "structure_output"

    def run_tools(state: AnalystGraphState) -> dict[str, Any]:
        result = tool_node.invoke({"messages": state["messages"]})
        return {
            "messages": result.get("messages", []),
            "tool_iterations": state.get("tool_iterations", 0) + 1,
        }

    def structure_output(state: AnalystGraphState) -> dict[str, Any]:
        final_text = ""
        for msg in reversed(state["messages"]):
            if isinstance(msg, AIMessage) and not (getattr(msg, "tool_calls", None)):
                final_text = _extract_text_content(msg.content)
                if final_text:
                    break

        if not final_text:
            # Synthesize cleanly if iteration cap halted on a pending tool call.
            non_tool_history = [
                m
                for m in state["messages"]
                if isinstance(m, (HumanMessage, ToolMessage))
                or (isinstance(m, AIMessage) and not getattr(m, "tool_calls", None))
            ]
            synthesis_prompt = [
                SystemMessage(
                    content=(
                        "Synthesize a clear, concise read-only analytical answer strictly "
                        "from the tool observations already gathered."
                    )
                ),
                *non_tool_history,
            ]
            synthesized = llm.invoke(synthesis_prompt)
            final_text = _extract_text_content(getattr(synthesized, "content", ""))
            if not final_text:
                final_text = "I gathered the available records, but could not generate a summary."

        tool_snapshots = _collect_tool_snapshots(state["messages"])
        structured = _build_deterministic_structured(
            state["intent"], final_text, citation_collector, tool_snapshots
        )

        # Enrich with LLM structured extraction when supported, preserving grounded metrics.
        with_structured = getattr(llm, "with_structured_output", None)
        if callable(with_structured):
            try:
                structured_llm = with_structured(_StructuredInsightModel)
                extracted = structured_llm.invoke(
                    [
                        SystemMessage(
                            content=(
                                "Extract a concise summary_badge, up to 4 factual key_findings, "
                                "up to 3 data_gaps, and up to 3 follow_up_prompts from the "
                                "following analytical answer. Do not invent facts."
                            )
                        ),
                        HumanMessage(
                            content=f"Question: {state['question']}\n\nAnswer:\n{final_text}"
                        ),
                    ]
                )
                if isinstance(extracted, _StructuredInsightModel):
                    if extracted.summary_badge.strip():
                        structured["summary_badge"] = extracted.summary_badge.strip()
                    if extracted.key_findings:
                        structured["key_findings"] = [
                            f.strip() for f in extracted.key_findings if f.strip()
                        ][:4]
                    if extracted.data_gaps:
                        structured["data_gaps"] = [
                            g.strip() for g in extracted.data_gaps if g.strip()
                        ][:3]
                    if extracted.follow_up_prompts:
                        structured["follow_up_prompts"] = [
                            p.strip() for p in extracted.follow_up_prompts if p.strip()
                        ][:3]
            except Exception:
                pass

        return {
            "final_markdown": final_text,
            "structured_analysis": structured,
        }

    graph = StateGraph(AnalystGraphState)
    graph.add_node("resolve_context", resolve_context)
    graph.add_node("analyst_agent", analyst_agent)
    graph.add_node("tools", run_tools)
    graph.add_node("structure_output", structure_output)

    graph.add_edge(START, "resolve_context")
    graph.add_edge("resolve_context", "analyst_agent")
    graph.add_conditional_edges(
        "analyst_agent",
        route_after_agent,
        {"tools": "tools", "structure_output": "structure_output"},
    )
    graph.add_edge("tools", "analyst_agent")
    graph.add_edge("structure_output", END)

    return graph.compile()


def _run_offline_fallback_analysis(
    db: Session,
    question: str,
    active_lead_id: Optional[int],
    citation_collector: list[dict[str, Any]],
) -> dict[str, Any]:
    """Deterministic read-only fallback when no Gemini API key is configured."""
    tools = {
        t.name: t for t in build_readonly_analyst_tools(db, citation_collector)
    }
    resolved_ids, _ = _resolve_lead_mentions(db, question, active_lead_id)
    intent = _detect_intent(question, bool(resolved_ids))
    snapshots: list[dict[str, Any]] = []

    if resolved_ids:
        lead_id = resolved_ids[0]
        dossier = json.loads(tools["get_account_dossier"].invoke({"lead_id": lead_id}))
        emails_data = json.loads(
            tools["list_account_emails"].invoke({"lead_id": lead_id, "limit": 5})
        )
        conv_data = json.loads(
            tools["list_account_conversations"].invoke(
                {"lead_id": lead_id, "include_transcript": True, "limit": 5}
            )
        )
        snapshots.extend([dossier, emails_data, conv_data])

        lead = dossier.get("lead", {})
        analysis = dossier.get("company_analysis")
        lines = [
            f"### Account Summary: {lead.get('company_name', f'Lead #{lead_id}')}",
            f"- **Stage & Vertical:** {lead.get('status', 'Unknown')} · {lead.get('industry', 'Unknown')}",
        ]
        if analysis:
            lines.append(
                f"- **Qualification Score:** {analysis['qualification_score']}/100"
            )
            lines.append(f"- **Overview:** {analysis['company_overview']}")
            if analysis.get("business_needs"):
                lines.append(
                    f"- **Recorded Business Needs:** {'; '.join(analysis['business_needs'][:3])}"
                )
            lines.append(
                f"- **Recommended Action:** {analysis['recommended_action']}"
            )
        else:
            lines.append("- **Company Analysis:** No saved analysis on file yet.")

        lines.append(
            f"- **Saved Outreach Emails:** {emails_data.get('count', 0)}"
        )
        convs = conv_data.get("conversations", [])
        transcribed = [c for c in convs if c.get("has_transcript")]
        lines.append(
            f"- **Conversations:** {len(convs)} recorded ({len(transcribed)} transcribed)"
        )
        if transcribed:
            latest = transcribed[0]
            lines.append(
                f"- **Latest Transcript (`{latest['meeting_title']}`):** {latest['transcript'][:320]}"
            )
        lines.append(
            "\n*Offline read-only summary generated from database records (configure `GOOGLE_API_KEY` for Gemini synthesis).*"
        )
        final_markdown = "\n".join(lines)
    else:
        summary = json.loads(
            tools["compare_accounts_summary"].invoke({"limit": 25})
        )
        snapshots.append(summary)
        lines = [
            "### Account Intelligence Snapshot",
            f"- **Matching Accounts:** {summary['total_matching_accounts']}",
            f"- **Accounts With Company Analysis:** {summary['analyzed_accounts']}",
        ]
        if summary.get("average_qualification_score") is not None:
            lines.append(
                f"- **Average Qualification Score:** {summary['average_qualification_score']}/100"
            )
        top_accounts = summary.get("accounts", [])[:5]
        for acct in top_accounts:
            score_label = (
                f"{acct['qualification_score']}/100"
                if acct["qualification_score"] is not None
                else "unscored"
            )
            lines.append(
                f"- **{acct['company_name']}** ({acct['status']} · {acct['industry']}): "
                f"analysis {score_label}, {acct['outreach_email_count']} emails, "
                f"{acct['transcribed_conversation_count']} transcripts"
            )
        lines.append(
            "\n*Offline read-only summary generated from database records (configure `GOOGLE_API_KEY` for Gemini synthesis).*"
        )
        final_markdown = "\n".join(lines)

    structured = _build_deterministic_structured(
        intent, final_markdown, citation_collector, snapshots
    )
    return {
        "answer": final_markdown,
        "structured_analysis": structured,
        "citations": citation_collector,
    }


def run_analyst_graph(
    db: Session,
    *,
    question: str,
    history: Optional[list[dict[str, str]]] = None,
    active_lead_id: Optional[int] = None,
) -> dict[str, Any]:
    """Execute the LangGraph read-only account & conversation intelligence workflow."""
    citation_collector: list[dict[str, Any]] = []

    try:
        llm = create_chat_model(temperature=0.1)
    except MissingGeminiKeyError:
        return _run_offline_fallback_analysis(
            db, question, active_lead_id, citation_collector
        )

    prior_messages: list[AnyMessage] = []
    for item in (history or [])[-MAX_HISTORY_MESSAGES:]:
        role = item.get("role")
        content = (item.get("content") or "").strip()
        if not content:
            continue
        if role == "user":
            prior_messages.append(HumanMessage(content=content))
        elif role == "assistant":
            prior_messages.append(AIMessage(content=content))

    prior_messages.append(HumanMessage(content=question))

    app_graph = _compile_analyst_graph(db, llm, citation_collector)
    final_state = app_graph.invoke(
        {
            "messages": prior_messages,
            "question": question,
            "active_lead_id": active_lead_id,
            "resolved_lead_ids": [],
            "intent": "cross_account",
            "tool_iterations": 0,
            "final_markdown": "",
            "structured_analysis": None,
        }
    )

    return {
        "answer": final_state.get("final_markdown") or "",
        "structured_analysis": final_state.get("structured_analysis"),
        "citations": citation_collector,
    }
