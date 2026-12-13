import type { ReactNode } from "react";
import {
  AlertCircle,
  Building2,
  FileText,
  Mail,
  Mic,
  Sparkles,
} from "lucide-react";
import type { ChatCitation, ChatMessageRecord } from "../../types/sales";

interface AnalystMessageBubbleProps {
  message: ChatMessageRecord;
  isLatestAssistant: boolean;
  onSelectFollowUp: (prompt: string) => void;
  onNavigateCitation: (citation: ChatCitation) => void;
}

function renderInlineMarkdown(text: string): ReactNode[] {
  const parts: ReactNode[] = [];
  const tokenPattern = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = tokenPattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      parts.push(<strong key={`b-${keyIdx++}`}>{token.slice(2, -2)}</strong>);
    } else if (token.startsWith("`") && token.endsWith("`")) {
      parts.push(
        <code key={`c-${keyIdx++}`} className="analyst-inline-code">
          {token.slice(1, -1)}
        </code>
      );
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

function renderMarkdownBlocks(content: string): ReactNode[] {
  const lines = content.split(/\r?\n/);
  const blocks: ReactNode[] = [];
  let listItems: string[] = [];
  let ordered = false;
  let blockIdx = 0;

  const flushList = () => {
    if (listItems.length === 0) return;
    const items = listItems;
    const isOrdered = ordered;
    listItems = [];
    if (isOrdered) {
      blocks.push(
        <ol key={`ol-${blockIdx++}`} className="analyst-md-list">
          {items.map((item, idx) => (
            <li key={idx}>{renderInlineMarkdown(item)}</li>
          ))}
        </ol>
      );
    } else {
      blocks.push(
        <ul key={`ul-${blockIdx++}`} className="analyst-md-list">
          {items.map((item, idx) => (
            <li key={idx}>{renderInlineMarkdown(item)}</li>
          ))}
        </ul>
      );
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushList();
      continue;
    }

    const headingMatch = line.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      flushList();
      blocks.push(
        <h4 key={`h-${blockIdx++}`} className="analyst-md-heading">
          {renderInlineMarkdown(headingMatch[2])}
        </h4>
      );
      continue;
    }

    const bulletMatch = line.match(/^[-*•]\s+(.+)$/);
    if (bulletMatch) {
      if (listItems.length > 0 && ordered) flushList();
      ordered = false;
      listItems.push(bulletMatch[1]);
      continue;
    }

    const orderedMatch = line.match(/^\d+[.)]\s+(.+)$/);
    if (orderedMatch) {
      if (listItems.length > 0 && !ordered) flushList();
      ordered = true;
      listItems.push(orderedMatch[1]);
      continue;
    }

    flushList();
    blocks.push(
      <p key={`p-${blockIdx++}`} className="analyst-md-paragraph">
        {renderInlineMarkdown(line)}
      </p>
    );
  }

  flushList();
  return blocks;
}

function CitationIcon({ type }: { type: ChatCitation["type"] }) {
  if (type === "analysis") return <FileText size={12} aria-hidden="true" />;
  if (type === "email") return <Mail size={12} aria-hidden="true" />;
  if (type === "conversation") return <Mic size={12} aria-hidden="true" />;
  return <Building2 size={12} aria-hidden="true" />;
}

export function AnalystMessageBubble({
  message,
  isLatestAssistant,
  onSelectFollowUp,
  onNavigateCitation,
}: AnalystMessageBubbleProps) {
  if (message.role === "user") {
    return (
      <div className="analyst-msg-row is-user">
        <div className="analyst-msg-bubble is-user">{message.content}</div>
      </div>
    );
  }

  const structured = message.structured_analysis;
  const citations = message.citations ?? [];

  return (
    <div className="analyst-msg-row is-assistant">
      <div className="analyst-msg-bubble is-assistant">
        {structured && (
          <div className="analyst-msg-meta-row">
            <span className="analyst-summary-badge">
              <Sparkles size={11} aria-hidden="true" />
              {structured.summary_badge}
            </span>
            {structured.metrics.length > 0 && (
              <div className="analyst-metrics-row">
                {structured.metrics.map((metric) => (
                  <span key={metric.label} className="analyst-metric-pill tabular">
                    <span className="analyst-metric-label">{metric.label}:</span>{" "}
                    <strong>{metric.value}</strong>
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="analyst-md-content">
          {renderMarkdownBlocks(message.content)}
        </div>

        {structured && structured.data_gaps.length > 0 && (
          <div className="analyst-gaps-box">
            <div className="analyst-gaps-title">
              <AlertCircle size={12} aria-hidden="true" />
              <span>Data gaps noted</span>
            </div>
            <ul>
              {structured.data_gaps.map((gap) => (
                <li key={gap}>{gap}</li>
              ))}
            </ul>
          </div>
        )}

        {citations.length > 0 && (
          <div className="analyst-citations-wrap">
            <span className="analyst-section-caption">Sources inspected</span>
            <div className="analyst-citations-list">
              {citations.slice(0, 8).map((citation) => (
                <button
                  key={`${citation.type}-${citation.id}`}
                  type="button"
                  className="analyst-citation-chip"
                  onClick={() => onNavigateCitation(citation)}
                  title={
                    citation.subtitle
                      ? `${citation.label} (${citation.subtitle}) — Open in Workbench`
                      : `${citation.label} — Open in Workbench`
                  }
                >
                  <CitationIcon type={citation.type} />
                  <span className="analyst-citation-label">{citation.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {isLatestAssistant &&
          structured &&
          structured.follow_up_prompts.length > 0 && (
            <div className="analyst-followups-wrap">
              <span className="analyst-section-caption">Follow-up angles</span>
              <div className="analyst-followups-list">
                {structured.follow_up_prompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    className="analyst-followup-chip"
                    onClick={() => onSelectFollowUp(prompt)}
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          )}
      </div>
    </div>
  );
}
