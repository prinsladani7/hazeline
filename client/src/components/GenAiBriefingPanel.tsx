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
  const [turns, setTurns] = useState<
    Array<{ user: string; reply: AssistantChatResponse }>
  >([]);

  async function askQuestion(qText: string) {
    const trimmed = qText.trim();
    if (!trimmed || loading) return;
    setLoading(true);
    setQuestion('');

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
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      {/* Tailored Briefing Card */}
      <div className="card" style={{ padding: 22 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <span
            className="pill"
            style={{
              background:
                synthesis.mode === 'gemini'
                  ? 'var(--accent-pine-soft)'
                  : 'var(--bg-surface-muted)',
              color:
                synthesis.mode === 'gemini'
                  ? 'var(--accent-pine)'
                  : 'var(--text-secondary)',
            }}
          >
            {synthesis.mode === 'gemini'
              ? `GenAI Active · ${synthesis.model}`
              : 'Grounded Physics Synthesis · Offline/No-Key Mode'}
          </span>

          <button
            type="button"
            className="btn no-print"
            style={{ fontSize: 12, padding: '5px 10px' }}
            onClick={() => setShowKeyBox((v) => !v)}
          >
            <KeyRound size={13} />
            {serverKeyConfigured || sessionGeminiKey
              ? 'Gemini Key Connected'
              : 'Connect Gemini Key (Optional)'}
          </button>
        </div>

        {showKeyBox && (
          <div
            className="no-print"
            style={{
              marginTop: 12,
              padding: 12,
              borderRadius: 'var(--radius-md)',
              background: 'var(--bg-surface-muted)',
              border: '1px solid var(--border-strong)',
            }}
          >
            <label className="field-label" htmlFor="geminiSessionKey">
              Optional In-Session Gemini API Key (kept in memory only)
            </label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                id="geminiSessionKey"
                type="password"
                className="input mono"
                placeholder="AIza..."
                value={sessionGeminiKey}
                onChange={(e) => onSessionKeyChange(e.target.value)}
              />
              {sessionGeminiKey && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => onSessionKeyChange('')}
                >
                  Clear
                </button>
              )}
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 5 }}>
              Sent only via request header `x-gemini-api-key` to power Gemini 2.5 Flash structured synthesis; never written to disk.
            </div>
          </div>
        )}

        <h2 style={{ fontSize: 25, marginTop: 12 }}>{synthesis.headline}</h2>
        <p style={{ margin: '10px 0 0', fontSize: 14.5, color: 'var(--text-primary)' }}>
          {synthesis.situationDiagnosis}
        </p>
        <div
          style={{
            marginTop: 12,
            padding: '12px 14px',
            borderLeft: '3px solid var(--accent-pine)',
            background: 'var(--accent-pine-soft)',
            borderRadius: '0 8px 8px 0',
            fontSize: 13.5,
            color: 'var(--text-primary)',
          }}
        >
          <strong>Why Your Choices Matter: </strong>
          {synthesis.impactNarrative}
        </div>

        {/* 24-Hour Routine Schedule */}
        <h3 style={{ fontSize: 19, marginTop: 20, marginBottom: 10 }}>
          Today’s Low-Emission &amp; Clean-Air Routine
        </h3>
        <div className="grid-2">
          {synthesis.dailySchedule.map((slot) => (
            <div
              key={slot.windowLabel}
              style={{
                padding: 14,
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-hairline)',
                background: 'var(--bg-paper)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <span
                  className="mono"
                  style={{
                    fontSize: 11.5,
                    fontWeight: 600,
                    color: 'var(--text-muted)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                  }}
                >
                  <Clock size={12} /> {slot.windowLabel}
                </span>
                <span
                  className="pill"
                  style={{
                    fontSize: 10.5,
                    background:
                      slot.priority === 'critical'
                        ? 'var(--accent-terracotta-soft)'
                        : slot.priority === 'recommended'
                          ? 'var(--accent-pine-soft)'
                          : 'var(--bg-surface-muted)',
                    color:
                      slot.priority === 'critical'
                        ? 'var(--accent-terracotta)'
                        : slot.priority === 'recommended'
                          ? 'var(--accent-pine)'
                          : 'var(--text-secondary)',
                  }}
                >
                  {slot.priority}
                </span>
              </div>
              <div style={{ fontWeight: 700, fontSize: 14.5, marginTop: 6 }}>
                {slot.title}
              </div>
              <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>
                {slot.rationale}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Interactive Grounded Q&A */}
      <div className="card no-print" style={{ padding: 22 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <MessageSquareText size={18} color="var(--accent-pine)" />
          <h3 style={{ fontSize: 20 }}>
            Ask HazeLine About Your Home, Commute &amp; Smog Readings
          </h3>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, marginTop: 12 }}>
          {SUGGESTED_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              className="btn"
              style={{ fontSize: 12, padding: '5px 11px', borderRadius: 999 }}
              onClick={() => void askQuestion(q)}
              disabled={loading}
            >
              {q}
            </button>
          ))}
        </div>

        {turns.length > 0 && (
          <div style={{ display: 'grid', gap: 12, marginTop: 16 }}>
            {turns.map((t, i) => (
              <div
                key={i}
                style={{
                  padding: 14,
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--bg-paper)',
                  border: '1px solid var(--border-hairline)',
                }}
              >
                <div style={{ fontWeight: 700, fontSize: 13.5, color: 'var(--text-primary)' }}>
                  You: {t.user}
                </div>
                <p style={{ margin: '7px 0', fontSize: 14, color: 'var(--text-primary)' }}>
                  {t.reply.answer}
                </p>
                {t.reply.keyTakeaways.length > 0 && (
                  <ul
                    style={{
                      margin: '6px 0',
                      paddingLeft: 18,
                      fontSize: 12.5,
                      color: 'var(--text-secondary)',
                    }}
                  >
                    {t.reply.keyTakeaways.map((pt) => (
                      <li key={pt}>{pt}</li>
                    ))}
                  </ul>
                )}
                <div
                  className="mono"
                  style={{
                    marginTop: 8,
                    fontSize: 12,
                    color: 'var(--accent-pine)',
                    fontWeight: 600,
                  }}
                >
                  {t.reply.quantifiedImpact}
                </div>
              </div>
            ))}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void askQuestion(question);
          }}
          style={{ display: 'flex', gap: 8, marginTop: 14 }}
        >
          <input
            type="text"
            className="input"
            placeholder="Ask e.g. 'My toddler has wheezing—what CADR or routine changes first?'"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            aria-label="Ask HazeLine assistant"
          />
          <button
            type="submit"
            className="btn btn-primary"
            disabled={loading || !question.trim()}
          >
            <Send size={14} />
            {loading ? 'Analyzing...' : 'Ask'}
          </button>
        </form>
      </div>
    </div>
  );
};

