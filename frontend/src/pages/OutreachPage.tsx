import { useEffect, useState } from "react";
import {
  Activity,
  BarChart3,
  Building2,
  CalendarClock,
  CheckCircle2,
  FileText,
  Mail,
  MessageCircleMore,
  Phone,
  Send,
  Sparkles,
  Target,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import { getApiErrorMessage } from "../api/client";
import {
  generateOutreachEmail,
  getOutreachRecommendation,
  scoreLead,
  type ScoreFactors,
} from "../api/sales";
import { getLeads } from "../api/leads";
import { useToast } from "../components/ToastProvider";
import { useWorkspace } from "../workspace/WorkspaceContext";
import type {
  Lead,
  LeadScore,
  OutreachEmail,
  OutreachRecommendation,
} from "../types/lead";

const factorLabels: {
  key: keyof ScoreFactors;
  label: string;
  icon: LucideIcon;
}[] = [
  { key: "company_growth", label: "Company growth", icon: TrendingUp },
  { key: "industry_match", label: "Industry match", icon: Building2 },
  { key: "technology_alignment", label: "Technology alignment", icon: Activity },
  { key: "business_need", label: "Business need", icon: Target },
  { key: "engagement_level", label: "Engagement level", icon: MessageCircleMore },
];

const initialFactors: ScoreFactors = {
  company_growth: 6,
  industry_match: 6,
  technology_alignment: 6,
  business_need: 6,
  engagement_level: 6,
};

function ScoreGauge({ score }: { score: number }) {
  const boundedScore = Math.max(0, Math.min(50, score));
  const percentage = (boundedScore / 50) * 100;
  return (
    <div
      className="grid h-32 w-32 place-items-center rounded-full"
      style={{
        background: `conic-gradient(#4f46e5 ${percentage}%, #e2e8f0 ${percentage}% 100%)`,
      }}
      aria-label={`Lead score ${boundedScore} out of 50`}
    >
      <div className="grid h-24 w-24 place-items-center rounded-full bg-white text-center">
        <div>
          <strong className="block text-3xl font-bold">{boundedScore}</strong>
          <span className="text-xs text-slate-500">out of 50</span>
        </div>
      </div>
    </div>
  );
}

function EmptyCard({ children }: { children: string }) {
  return (
    <div className="mt-4 rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-500">
      {children}
    </div>
  );
}

export default function OutreachPage() {
  const { notify } = useToast();
  const { selectedLeadId, setSelectedLeadId } = useWorkspace();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [factors, setFactors] = useState<ScoreFactors>(initialFactors);
  const [score, setScore] = useState<LeadScore | null>(null);
  const [recommendation, setRecommendation] =
    useState<OutreachRecommendation | null>(null);
  const [email, setEmail] = useState<OutreachEmail | null>(null);
  const [tone, setTone] = useState("professional");
  const [service, setService] = useState(
    "Software development and technology solutions",
  );
  const [context, setContext] = useState("");
  const [scoring, setScoring] = useState(false);
  const [generatingEmail, setGeneratingEmail] = useState(false);

  useEffect(() => {
    let active = true;
    getLeads()
      .then((items) => {
        if (!active) return;
        setLeads(items);
        setSelectedLeadId((current) =>
          current && items.some((lead) => lead.id === current)
            ? current
            : items[0]?.id ?? null,
        );
      })
      .catch((error: unknown) => {
        if (active) notify(`Could not load leads: ${getApiErrorMessage(error)}`);
      });
    return () => {
      active = false;
    };
  }, [notify, setSelectedLeadId]);

  useEffect(() => {
    setScore(null);
    setRecommendation(null);
    setEmail(null);
    setFactors(initialFactors);
  }, [selectedLeadId]);

  const lead = leads.find((item) => item.id === selectedLeadId) ?? null;

  async function calculateScore() {
    if (!lead) return;
    setScoring(true);
    try {
      const result = await scoreLead(lead.id, factors);
      setScore(result);
      setRecommendation(await getOutreachRecommendation(lead.id));
      notify("Lead score and outreach strategy generated.", "success");
    } catch (error) {
      notify(getApiErrorMessage(error));
    } finally {
      setScoring(false);
    }
  }

  async function generateEmail() {
    if (!lead) return;
    setGeneratingEmail(true);
    try {
      const result = await generateOutreachEmail(lead.id, {
        tone,
        service_offered: service,
        additional_context: context.trim() || undefined,
      });
      setEmail(result);
      notify("Personalized email generated.", "success");
    } catch (error) {
      notify(getApiErrorMessage(error));
    } finally {
      setGeneratingEmail(false);
    }
  }

  return (
    <main className="mx-auto max-w-[1600px] px-4 pb-8 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-3 py-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-brand">Milestone 2</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
            Outreach
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Create relevant outreach and prioritize your next move.
          </p>
        </div>
        <label className="w-full text-sm font-semibold text-slate-700 sm:w-72">
          <span className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-indigo-500" />
            Selected lead
          </span>
          <select
            className="form-input mt-1.5"
            value={selectedLeadId ?? ""}
            onChange={(event) =>
              setSelectedLeadId(event.target.value ? Number(event.target.value) : null)
            }
          >
            {!leads.length && <option value="">No leads available</option>}
            {leads.map((item) => (
              <option key={item.id} value={item.id}>
                {item.company_name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="grid gap-5 lg:grid-cols-3">
        <section className="panel-card panel-card-hover">
          <p className="eyebrow">Personalized message</p>
          <h2 className="panel-title mt-1 flex items-center gap-2">
            <Mail className="h-5 w-5 text-indigo-500" />
            AI Email Generator
          </h2>
          {!lead ? (
            <EmptyCard>Select or create a lead to generate an email.</EmptyCard>
          ) : (
            <>
              <label className="mt-4 block text-sm font-semibold text-slate-700">
                <span className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-slate-400" />
                  Recipient
                </span>
                <input
                  className="form-input mt-1.5"
                  value={lead.email ?? "No email address on lead"}
                  readOnly
                />
              </label>
              <label className="mt-3 block text-sm font-semibold text-slate-700">
                <span className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-slate-400" />
                  Service offered
                </span>
                <input
                  className="form-input mt-1.5"
                  value={service}
                  onChange={(event) => setService(event.target.value)}
                />
              </label>
              <label className="mt-3 block text-sm font-semibold text-slate-700">
                <span className="flex items-center gap-2">
                  <MessageCircleMore className="h-4 w-4 text-slate-400" />
                  Tone
                </span>
                <select
                  className="form-input mt-1.5"
                  value={tone}
                  onChange={(event) => setTone(event.target.value)}
                >
                  <option value="professional">Professional</option>
                  <option value="friendly">Friendly</option>
                  <option value="concise">Concise</option>
                  <option value="persuasive">Persuasive</option>
                </select>
              </label>
              <label className="mt-3 block text-sm font-semibold text-slate-700">
                <span className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-slate-400" />
                  Additional context
                </span>
                <textarea
                  className="form-input mt-1.5 min-h-20"
                  value={context}
                  onChange={(event) => setContext(event.target.value)}
                  placeholder="Optional details to personalize the message"
                />
              </label>
              <button
                className="primary-button mt-4 w-full"
                onClick={() => void generateEmail()}
                disabled={generatingEmail || !lead.email || !service.trim()}
              >
                {generatingEmail ? (
                  <Sparkles className="h-4 w-4 animate-pulse" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                {generatingEmail ? "Generating…" : "Generate Email"}
              </button>
              {email && (
                <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
                  <label className="block text-sm font-semibold text-slate-700">
                    <span className="flex items-center gap-2">
                      <Mail className="h-4 w-4 text-slate-400" />
                      Recipient
                    </span>
                    <input className="form-input mt-1.5" value={email.recipient} readOnly />
                  </label>
                  <label className="block text-sm font-semibold text-slate-700">
                    <span className="flex items-center gap-2">
                      <FileText className="h-4 w-4 text-slate-400" />
                      Subject
                    </span>
                    <input className="form-input mt-1.5" value={email.subject} readOnly />
                  </label>
                  <label className="block text-sm font-semibold text-slate-700">
                    <span className="flex items-center gap-2">
                      <Mail className="h-4 w-4 text-slate-400" />
                      Email body
                    </span>
                    <textarea
                      className="form-input mt-1.5 min-h-48"
                      value={email.body}
                      readOnly
                    />
                  </label>
                  <p className="text-xs text-slate-500">
                    Generated draft · {email.tone} tone
                  </p>
                </div>
              )}
            </>
          )}
        </section>

        <section className="panel-card panel-card-hover">
          <p className="eyebrow">Qualification</p>
          <h2 className="panel-title mt-1 flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-emerald-600" />
            Lead Score
          </h2>
          {!lead ? (
            <EmptyCard>Select a lead to calculate its score.</EmptyCard>
          ) : (
            <>
              <p className="mt-3 text-sm text-slate-500">
                Rate each factor from 0 to 10 to score {lead.company_name}.
              </p>
              <div className="mt-4 space-y-3">
                {factorLabels.map(({ key, label, icon: Icon }) => (
                  <label
                    key={key}
                    className="flex items-center justify-between gap-3 text-sm"
                  >
                    <span className="flex items-center gap-2 font-medium text-slate-700">
                      <Icon className="h-4 w-4 text-slate-400" />
                      {label}
                    </span>
                    <input
                      aria-label={label}
                      className="form-input w-20 text-center"
                      type="number"
                      min="0"
                      max="10"
                      value={factors[key]}
                      onChange={(event) =>
                        setFactors((current) => ({
                          ...current,
                          [key]: Math.min(10, Math.max(0, Number(event.target.value))),
                        }))
                      }
                    />
                  </label>
                ))}
              </div>
              <button
                className="primary-button mt-4 w-full"
                onClick={() => void calculateScore()}
                disabled={scoring}
              >
                {scoring ? (
                  <Activity className="h-4 w-4 animate-pulse" />
                ) : (
                  <TrendingUp className="h-4 w-4" />
                )}
                {scoring ? "Calculating…" : "Calculate Score & Strategy"}
              </button>
              {score && (
                <div className="mt-5 border-t border-slate-100 pt-5">
                  <div className="flex flex-wrap items-center gap-5">
                    <ScoreGauge score={score.total_score} />
                    <div>
                      <span className="status-pill border-indigo-100 bg-indigo-50 text-brand">
                        <CheckCircle2 className="h-4 w-4" />
                        {score.priority} priority
                      </span>
                      <p className="mt-3 text-xs text-slate-500">
                        <TrendingUp className="mr-1 inline h-3.5 w-3.5" />
                        Conversion probability
                      </p>
                      <p className="mt-1 text-lg font-bold">
                        {score.conversation_probability == null
                          ? "Not available"
                          : `${score.conversation_probability}%`}
                      </p>
                    </div>
                  </div>
                  {score.conversation_probability != null && (
                    <div
                      className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"
                      role="progressbar"
                      aria-label="Conversion probability"
                      aria-valuenow={Math.max(
                        0,
                        Math.min(100, score.conversation_probability),
                      )}
                      aria-valuemin={0}
                      aria-valuemax={100}
                    >
                      <div
                        className="h-full rounded-full bg-emerald-500"
                        style={{
                          width: `${Math.max(0, Math.min(100, score.conversation_probability))}%`,
                        }}
                      />
                    </div>
                  )}
                  <h3 className="mt-5 text-sm font-bold">Scoring factors</h3>
                  <ul className="mt-2 space-y-2">
                    {factorLabels.map(({ key, label, icon: Icon }) => (
                      <li
                        key={key}
                        className="flex justify-between text-sm text-slate-600"
                      >
                        <span className="flex items-center gap-2">
                          <Icon className="h-4 w-4 text-slate-400" />
                          {label}
                        </span>
                        <span className="font-semibold">{score[key]}/10</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </section>

        <section className="panel-card panel-card-hover">
          <p className="eyebrow">AI recommendations</p>
          <h2 className="panel-title mt-1 flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-violet-500" />
            Outreach Strategy
          </h2>
          {recommendation ? (
            <div className="mt-5 space-y-3">
              <article className="rounded-xl border border-slate-200 p-4">
                <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                  <CalendarClock className="h-4 w-4 text-indigo-500" />
                  Follow-up timing
                </p>
                <p className="mt-2 text-sm font-semibold text-slate-800">
                  {recommendation.follow_up_timing}
                </p>
              </article>
              <article className="rounded-xl border border-slate-200 p-4">
                <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                  <Phone className="h-4 w-4 text-sky-500" />
                  Channel mix
                </p>
                <p className="mt-2 text-sm font-semibold text-slate-800">
                  {recommendation.channel}
                </p>
              </article>
              <article className="rounded-xl border border-slate-200 p-4">
                <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                  <Mail className="h-4 w-4 text-violet-500" />
                  Content strategy
                </p>
                <p className="mt-2 text-sm leading-6 text-slate-700">
                  {recommendation.strategy}
                </p>
              </article>
              <article className="rounded-xl border border-indigo-100 bg-gradient-to-br from-indigo-50 to-violet-50 p-4">
                <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-brand">
                  <CheckCircle2 className="h-4 w-4" />
                  Next action
                </p>
                <p className="mt-2 text-sm font-medium text-slate-800">
                  {recommendation.next_action}
                </p>
              </article>
            </div>
          ) : (
            <EmptyCard>
              Calculate the lead score to generate timing, channel, and content recommendations.
            </EmptyCard>
          )}
        </section>
      </div>
    </main>
  );
}
