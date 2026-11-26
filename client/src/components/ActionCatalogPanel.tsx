import React, { useState } from 'react';
import {
  CheckCircle2,
  Circle,
  ChevronDown,
  ChevronUp,
  Footprints,
  Fan,
  Zap,
  Users,
  Sparkles,
} from 'lucide-react';
import type { ActionPillar, InterventionAction } from '@shared/types';

interface ActionCatalogPanelProps {
  recommendations: InterventionAction[];
  adoptedActionIds: string[];
  onToggleAction: (id: string) => void;
}

const PILLAR_META: Record<
  'all' | ActionPillar,
  {
    label: string;
    badgeCls: string;
    borderHex: string;
    Icon: React.ComponentType<{ size?: number }>;
  }
> = {
  all: {
    label: 'All Choices',
    badgeCls: 'bg-muted-warm text-body',
    borderHex: '#646b75',
    Icon: Sparkles,
  },
  routine: {
    label: 'Daily Habits',
    badgeCls: 'bg-sky-soft text-sky',
    borderHex: '#0369a1',
    Icon: Footprints,
  },
  indoor: {
    label: 'Home Air Hacks',
    badgeCls: 'bg-teal-soft text-teal',
    borderHex: '#0f766e',
    Icon: Fan,
  },
  alternative: {
    label: 'Clean Swaps',
    badgeCls: 'bg-violet-soft text-violet',
    borderHex: '#6d28d9',
    Icon: Zap,
  },
  community: {
    label: 'Neighborhood',
    badgeCls: 'bg-ochre-soft text-ochre',
    borderHex: '#b45309',
    Icon: Users,
  },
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
    <div className="card">
      <div className="card-body p-3 p-md-4">
        <div className="d-flex justify-content-between align-items-start flex-wrap gap-3">
          <div>
            <div className="form-label-caps text-violet mb-0">
              Sorted Best-For-You First
            </div>
            <h2 className="h3 mt-1 mb-0">
              Easy Daily Habits, Home Hacks &amp; Clean Swaps
            </h2>
          </div>

          <div className="d-flex flex-wrap gap-1">
            {(Object.keys(PILLAR_META) as Array<'all' | ActionPillar>).map(
              (key) => {
                const active = filter === key;
                const meta = PILLAR_META[key];
                const TabIcon = meta.Icon;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFilter(key)}
                    className={`btn btn-sm rounded-pill px-3 py-1 d-inline-flex align-items-center gap-1 ${
                      active ? 'btn-dark' : `${meta.badgeCls} border-0`
                    }`}
                    style={{ fontSize: '0.77rem', fontWeight: 600 }}
                  >
                    <TabIcon size={13} />
                    {meta.label}
                  </button>
                );
              },
            )}
          </div>
        </div>

        <div className="d-grid gap-3 mt-4">
          {visible.map((action) => {
            const adopted = adoptedSet.has(action.id);
            const expanded = expandedId === action.id;
            const meta = PILLAR_META[action.pillar];
            const PillarIcon = meta.Icon;

            return (
              <div
                key={action.id}
                className="p-3 rounded-3"
                style={{
                  border: `1.5px solid ${
                    adopted ? 'var(--accent-pine)' : 'var(--border-hairline)'
                  }`,
                  borderLeft: `5px solid ${
                    adopted ? 'var(--accent-pine)' : meta.borderHex
                  }`,
                  backgroundColor: adopted
                    ? 'rgba(21, 128, 61, 0.05)'
                    : 'var(--bg-paper)',
                }}
              >
                <div className="d-flex justify-content-between align-items-start flex-wrap gap-3">
                  <div style={{ flex: '1 1 300px' }}>
                    <div className="d-flex align-items-center flex-wrap gap-2">
                      <span
                        className={`badge rounded-pill d-inline-flex align-items-center gap-1 ${meta.badgeCls}`}
                      >
                        <PillarIcon size={12} />
                        {meta.label}
                      </span>
                      <span
                        className={`badge rounded-pill mono ${
                          action.applicabilityScore >= 75
                            ? 'bg-pine-soft text-pine'
                            : 'bg-muted-warm text-body-secondary'
                        }`}
                      >
                        ⭐ Match {action.applicabilityScore}%
                      </span>
                      <span className="badge rounded-pill bg-white border text-body mono">
                        {action.impact.upfrontCostUsd === 0
                          ? '🆓 Free ($0)'
                          : `💵 ~$${action.impact.upfrontCostUsd}`}
                      </span>
                    </div>

                    <h3 className="h5 mt-2 mb-1">{action.title}</h3>
                    <p className="small text-body-secondary mb-0">
                      {action.summary}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onToggleAction(action.id)}
                    className={`btn btn-sm d-inline-flex align-items-center gap-1 ${
                      adopted ? 'btn-pine' : 'btn-outline-secondary bg-white'
                    }`}
                  >
                    {adopted ? <CheckCircle2 size={15} /> : <Circle size={15} />}
                    {adopted ? 'Active in My Plan' : 'Add to My Plan'}
                  </button>
                </div>

                <div className="mt-3 p-2 px-3 rounded-2 bg-white border d-flex flex-wrap gap-2 align-items-center justify-content-between">
                  <div className="small text-body" style={{ flex: '1 1 260px' }}>
                    <strong>Why It Helps: </strong>
                    {action.impact.directImpactExplanation}
                  </div>
                  <div className="mono d-flex flex-wrap gap-2 small fw-semibold">
                    {action.impact.personalPm25DeltaUg > 0 && (
                      <span className="badge bg-pine-soft text-pine">
                        🏠 -{action.impact.personalPm25DeltaUg} µg indoors (-
                        {action.impact.personalPm25ReductionPct}%)
                      </span>
                    )}
                    {action.impact.neighborhoodPm25AvoidedGWeek > 0 && (
                      <span className="badge bg-terracotta-soft text-terracotta">
                        🌫️ -{action.impact.neighborhoodPm25AvoidedGWeek} g smoke/wk
                      </span>
                    )}
                    {action.impact.co2eAvoidedKgMonth > 0 && (
                      <span className="badge bg-sky-soft text-sky">
                        🌳 -{action.impact.co2eAvoidedKgMonth} kg CO₂/mo
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-2">
                  <button
                    type="button"
                    onClick={() => setExpandedId(expanded ? null : action.id)}
                    className="btn btn-link btn-sm p-0 text-decoration-none text-sky fw-semibold d-inline-flex align-items-center gap-1"
                  >
                    {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    {expanded ? 'Hide steps' : 'Show simple step-by-step guide'}
                  </button>

                  {expanded && (
                    <div
                      className="mt-2 pt-2 small text-body-secondary"
                      style={{ borderTop: '1px dashed var(--border-strong)' }}
                    >
                      <p className="mb-2">
                        <strong className="text-body">How It Works: </strong>
                        {action.mechanism}
                      </p>
                      <ol className="mb-0 ps-3 d-grid gap-1">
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
    </div>
  );
};
