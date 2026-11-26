import React, { useState } from 'react';
import { Send, Clock, KeyRound, MessageSquareText } from 'lucide-react';
import type {
  AirQualitySnapshot,
  AssistantChatResponse,
  ChatTurn,
  HouseholdProfile,
  PlanSynthesis,
} from '@shared/types';
import { sendAssistantChatApi } from '../api/client';

interface GenAiBriefingPanelProps {
  snapshot: AirQualitySnapshot;
  profile: HouseholdProfile;
  adoptedActionIds: string[];
  synthesis: PlanSynthesis;
  sessionGeminiKey: string;
  onSessionKeyChange: (val: string) => void;
  serverKeyConfigured: boolean;
}

const SUGGESTED_QUESTIONS = [
  'When is it actually safe to crack windows open today?',
  'How big of a Corsi-Rosenthal box does my main room need?',
  'How much does switching morning tea/boiling to induction help?',
];

export const GenAiBriefingPanel: React.FC<GenAiBriefingPanelProps> = ({
  snapshot,
  profile,
  adoptedActionIds,
  synthesis,
  sessionGeminiKey,
  onSessionKeyChange,
  serverKeyConfigured,
}) => {
  const [showKeyBox, setShowKeyBox] = useState(false);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [turns, setTurns] = useState<
    Array<{ user: string; reply: AssistantChatResponse }>
  >([]);

  async function askQuestion(qText: string) {
    const trimmed = qText.trim();
    if (trimmed.length < 2) {
      setChatError('Please enter at least 2 characters for your question.');
      return;
    }
    if (loading) return;
    setLoading(true);
    setChatError(null);

    const history: ChatTurn[] = turns.flatMap((t) => [
      { role: 'user' as const, content: t.user },
      { role: 'assistant' as const, content: t.reply.answer },
    ]);

    try {
      const reply = await sendAssistantChatApi({
        question: trimmed,
        location: snapshot.location,
        profile,
        adoptedActionIds,
        history,
        sessionGeminiKey,
      });
      setTurns((prev) => [...prev, { user: trimmed, reply }]);
      setQuestion('');
    } catch (err) {
      setChatError(
        err instanceof Error
          ? err.message
          : 'Could not get an answer right now. Please try again.',
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="d-grid gap-3">
      {/* Tailored Briefing Card */}
      <div className="card">
        <div className="card-body p-3 p-md-4">
          <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
            <span
              className={`badge rounded-pill py-2 px-3 ${
                synthesis.mode === 'gemini'
                  ? 'bg-pine-soft text-pine'
                  : 'bg-muted-warm text-body-secondary'
              }`}
              style={{ fontSize: '0.74rem' }}
            >
              {synthesis.mode === 'gemini'
                ? `GenAI Active · ${synthesis.model}`
                : 'Grounded Physics Synthesis · Offline/No-Key Mode'}
            </span>

            <button
              type="button"
              className="btn btn-outline-secondary btn-sm no-print d-inline-flex align-items-center gap-1"
              onClick={() => setShowKeyBox((v) => !v)}
            >
              <KeyRound size={13} />
              {serverKeyConfigured || sessionGeminiKey
                ? 'Gemini Key Connected'
                : 'Connect Gemini Key (Optional)'}
            </button>
          </div>

          {synthesis.fallbackReason && (
            <div className="alert alert-warning py-2 px-3 mt-2 mb-0 small" role="status">
              {synthesis.fallbackReason}
            </div>
          )}

          {showKeyBox && (
            <div className="no-print mt-3 p-3 rounded-3 bg-muted-warm border">
              <label
                className="form-label-caps d-block"
                htmlFor="geminiSessionKey"
              >
                Optional In-Session Gemini API Key (kept in memory only)
              </label>
              <div className="input-group input-group-sm">
                <input
                  id="geminiSessionKey"
                  type="password"
                  className={`form-control mono ${
                    sessionGeminiKey
                      ? /^AIza[0-9A-Za-z_-]{20,}$/.test(sessionGeminiKey.trim())
                        ? 'is-valid'
                        : 'is-invalid'
                      : ''
                  }`}
                  placeholder="AIza..."
                  value={sessionGeminiKey}
                  onChange={(e) => onSessionKeyChange(e.target.value)}
                />
                {sessionGeminiKey && (
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => onSessionKeyChange('')}
                  >
                    Clear
                  </button>
                )}
              </div>
              {sessionGeminiKey &&
                !/^AIza[0-9A-Za-z_-]{20,}$/.test(sessionGeminiKey.trim()) && (
                  <div className="text-danger small mt-1">
                    Gemini keys usually start with <code>AIza</code> and are 39+ characters.
                  </div>
                )}
              <div className="form-text">
                Sent only via request header <code>x-gemini-api-key</code> to power Gemini 2.5 Flash structured synthesis; never written to disk.
              </div>
            </div>
          )}

          <h2 className="h3 mt-3 mb-2">{synthesis.headline}</h2>
          <p className="mb-0 text-body">{synthesis.situationDiagnosis}</p>

          <div
            className="mt-3 p-3 bg-pine-soft rounded-end-3 small text-body"
            style={{ borderLeft: '3px solid var(--accent-pine)' }}
          >
            <strong>Why Your Choices Matter: </strong>
            {synthesis.impactNarrative}
          </div>

          <h3 className="h4 mt-4 mb-2">
            Today’s Low-Emission &amp; Clean-Air Routine
          </h3>
          <div className="row g-2">
            {synthesis.dailySchedule.map((slot) => (
              <div key={slot.windowLabel} className="col-12 col-md-6">
                <div className="p-3 rounded-3 border bg-paper-soft h-100">
                  <div className="d-flex justify-content-between align-items-center gap-2">
                    <span className="mono small fw-semibold text-body-secondary d-inline-flex align-items-center gap-1">
                      <Clock size={12} /> {slot.windowLabel}
                    </span>
                    <span
                      className={`badge rounded-pill ${
                        slot.priority === 'critical'
                          ? 'bg-terracotta-soft text-terracotta'
                          : slot.priority === 'recommended'
                            ? 'bg-pine-soft text-pine'
                            : 'bg-muted-warm text-body-secondary'
                      }`}
                      style={{ fontSize: '0.68rem' }}
                    >
                      {slot.priority}
                    </span>
                  </div>
                  <div className="fw-bold mt-2 small">{slot.title}</div>
                  <p className="mb-0 mt-1 small text-body-secondary">
                    {slot.rationale}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Interactive Grounded Q&A */}
      <div className="card no-print">
        <div className="card-body p-3 p-md-4">
          <div className="d-flex align-items-center gap-2">
            <MessageSquareText size={18} className="text-pine" />
            <h3 className="h4 mb-0">
              Ask HazeLine About Your Home, Commute &amp; Smog Readings
            </h3>
          </div>

          <div className="d-flex flex-wrap gap-2 mt-3">
            {SUGGESTED_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                className="btn btn-outline-secondary btn-sm rounded-pill"
                style={{ fontSize: '0.76rem' }}
                onClick={() => void askQuestion(q)}
                disabled={loading}
              >
                {q}
              </button>
            ))}
          </div>

          {turns.length === 0 ? (
            <div className="mt-3 p-3 rounded-3 bg-paper-soft border text-body-secondary small">
              Ask any question about your home, children, cooking fumes, or safe hours in <strong>{snapshot.location.name}</strong> — or tap a quick question above.
            </div>
          ) : (
            <div className="d-grid gap-2 mt-3">
              <div className="d-flex justify-content-end">
                <button
                  type="button"
                  className="btn btn-link btn-sm p-0 text-body-secondary text-decoration-none"
                  onClick={() => setTurns([])}
                >
                  Clear conversation ({turns.length})
                </button>
              </div>
              {turns.map((t, i) => (
                <div
                  key={i}
                  className="p-3 rounded-3 border bg-paper-soft"
                >
                  <div className="fw-bold small">You: {t.user}</div>
                  <p className="my-2 small text-body">{t.reply.answer}</p>
                  {t.reply.keyTakeaways.length > 0 && (
                    <ul className="small text-body-secondary ps-3 my-1">
                      {t.reply.keyTakeaways.map((pt) => (
                        <li key={pt}>{pt}</li>
                      ))}
                    </ul>
                  )}
                  <div className="mono small text-pine fw-semibold mt-2">
                    {t.reply.quantifiedImpact}
                  </div>
                  {t.reply.fallbackReason && (
                    <div className="small text-ochre mt-1">
                      Note: {t.reply.fallbackReason}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {chatError && (
            <div className="alert alert-danger py-2 px-3 mt-3 mb-0 small" role="alert">
              {chatError}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void askQuestion(question);
            }}
            className="input-group mt-3"
          >
            <input
              type="text"
              className="form-control"
              placeholder="Ask e.g. 'My toddler has wheezing—what CADR or routine changes first?'"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              aria-label="Ask HazeLine assistant"
            />
            <button
              type="submit"
              className="btn btn-dark d-inline-flex align-items-center gap-1"
              disabled={loading || !question.trim()}
            >
              <Send size={14} />
              {loading ? 'Analyzing...' : 'Ask'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
