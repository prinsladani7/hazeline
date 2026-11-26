import React, { useState } from 'react';
import { CheckCircle2, Circle, ChevronDown, ChevronUp } from 'lucide-react';
import type { ActionPillar, InterventionAction } from '@shared/types';

interface ActionCatalogPanelProps {
  recommendations: InterventionAction[];
  adoptedActionIds: string[];
  onToggleAction: (id: string) => void;
}

const PILLAR_LABELS: Record<'all' | ActionPillar, string> = {
  all: 'All Tailored Actions',
  routine: 'Low-Emission Routines',
  indoor: 'Indoor Air Hacks',
  alternative: 'Sustainable Swaps',
  community: 'Community Playbook',
};

export const ActionCatalogPanel: React.FC<ActionCatalogPanelProps> = ({
  recommendations,
  adoptedActionIds,
  onToggleAction,
}) => {
  const [filter, setFilter] = useState<'all' | ActionPillar>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const adoptedSet = new Set(adoptedActionIds);

  const visible = recommendations.filter((item) =>
    filter === 'all' ? true : item.pillar === filter,
  );

  return (
    <div className="card" style={{ padding: 22 }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div>
          <div
            style={{
              fontSize: 11.5,
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              color: 'var(--text-muted)',
            }}
          >
            Ranked By Your City &amp; Home Profile
          </div>
          <h2 style={{ fontSize: 24, marginTop: 3 }}>
            Routines, Indoor Hacks &amp; Sustainable Alternatives
          </h2>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {(Object.keys(PILLAR_LABELS) as Array<'all' | ActionPillar>).map(
            (key) => {
              const active = filter === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  style={{
                    border: `1px solid ${active ? 'var(--bg-ink)' : 'var(--border-hairline)'}`,
                    background: active
                      ? 'var(--bg-ink)'
                      : 'var(--bg-surface-muted)',
                    color: active ? '#fff' : 'var(--text-secondary)',
                    borderRadius: 999,
                    padding: '5px 11px',
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {PILLAR_LABELS[key]}
                </button>
              );
            },
          )}
        </div>
      </div>

      <div style={{ display: 'grid', gap: 12, marginTop: 18 }}>
        {visible.map((action) => {
          const adopted = adoptedSet.has(action.id);
          const expanded = expandedId === action.id;
          return (
            <div
              key={action.id}
              style={{
                border: `1.5px solid ${adopted ? 'var(--accent-pine)' : 'var(--border-hairline)'}`,
                background: adopted
                  ? 'rgba(31, 110, 74, 0.04)'
                  : 'var(--bg-paper)',
                borderRadius: 'var(--radius-md)',
                padding: 16,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: 12,
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ flex: '1 1 320px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span
                      className="pill"
                      style={{
                        background: 'var(--bg-surface-muted)',
                        color: 'var(--text-secondary)',
                        fontSize: 11,
                      }}
                    >
                      {PILLAR_LABELS[action.pillar]}
                    </span>
                    <span
                      className="mono"
                      style={{
                        fontSize: 11.5,
                        color:
                          action.applicabilityScore >= 75
                            ? 'var(--accent-pine)'
                            : 'var(--text-muted)',
                        fontWeight: 700,
                      }}
                    >
                      Fit Score {action.applicabilityScore}/100
                    </span>
                    <span className="mono" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                      {action.impact.upfrontCostUsd === 0
                        ? '$0 upfront'
                        : `~$${action.impact.upfrontCostUsd} setup`}
                    </span>
                  </div>

                  <h3 style={{ fontSize: 18, marginTop: 7 }}>{action.title}</h3>
                  <p style={{ margin: '5px 0 0', fontSize: 13.5, color: 'var(--text-secondary)' }}>
                    {action.summary}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onToggleAction(action.id)}
                  className={adopted ? 'btn btn-pine' : 'btn'}
                >
                  {adopted ? <CheckCircle2 size={15} /> : <Circle size={15} />}
                  {adopted ? 'Adopted' : 'Commit to Choice'}
                </button>
              </div>

              {/* Direct Quantified Impact Strip */}
              <div
                style={{
                  marginTop: 12,
                  padding: '10px 12px',
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border-hairline)',
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 16,
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div style={{ fontSize: 12.5, color: 'var(--text-primary)', flex: '1 1 280px' }}>
                  <strong>Direct Impact: </strong>
                  {action.impact.directImpactExplanation}
                </div>
                <div
                  className="mono"
                  style={{
                    display: 'flex',
                    gap: 12,
                    fontSize: 12,
                    fontWeight: 600,
                    flexWrap: 'wrap',
                  }}
                >
                  {action.impact.personalPm25DeltaUg > 0 && (
                    <span style={{ color: 'var(--accent-pine)' }}>
                      -{action.impact.personalPm25DeltaUg} µg/m³ indoor (
                      -{action.impact.personalPm25ReductionPct}%)
                    </span>
                  )}
                  {action.impact.neighborhoodPm25AvoidedGWeek > 0 && (
                    <span style={{ color: 'var(--accent-terracotta)' }}>
                      -{action.impact.neighborhoodPm25AvoidedGWeek} g PM₂.₅/wk
                    </span>
                  )}
                  {action.impact.co2eAvoidedKgMonth > 0 && (
                    <span style={{ color: 'var(--text-secondary)' }}>
                      -{action.impact.co2eAvoidedKgMonth} kg CO₂e/mo
                    </span>
                  )}
                </div>
              </div>

              <div style={{ marginTop: 8 }}>
                <button
                  type="button"
                  onClick={() => setExpandedId(expanded ? null : action.id)}
                  style={{
                    background: 'none',
                    border: 'none',
                    padding: 0,
                    color: 'var(--text-secondary)',
                    fontSize: 12.5,
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  {expanded ? 'Hide science & steps' : 'Why it works & step-by-step'}
                </button>

                {expanded && (
                  <div
                    style={{
                      marginTop: 8,
                      paddingTop: 8,
                      borderTop: '1px dashed var(--border-strong)',
                      fontSize: 13,
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <p style={{ margin: '0 0 8px' }}>
                      <strong>Physical Mechanism: </strong>
                      {action.mechanism}
                    </p>
                    <ol style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 4 }}>
                      {action.steps.map((step) => (
                        <li key={step}>{step}</li>
                      ))}
                    </ol>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

