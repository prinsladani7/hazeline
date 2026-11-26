import React, { useMemo, useState } from 'react';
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
  Search,
  FilterX,
  CheckSquare,
  Square,
  Trash2,
} from 'lucide-react';
import type { ActionPillar, BudgetTier, InterventionAction } from '@shared/types';
import { useDebouncedValue } from '../hooks/useTiming';

interface ActionCatalogPanelProps {
  recommendations: InterventionAction[];
  adoptedActionIds: string[];
  onToggleAction: (id: string) => void;
  onBulkAdd: (ids: string[]) => void;
  onBulkRemove: (ids: string[]) => void;
  onRequestClearAll: () => void;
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

type SortKey = 'fit' | 'indoor' | 'street' | 'carbon';

export const ActionCatalogPanel: React.FC<ActionCatalogPanelProps> = ({
  recommendations,
  adoptedActionIds,
  onToggleAction,
  onBulkAdd,
  onBulkRemove,
  onRequestClearAll,
}) => {
  const [filter, setFilter] = useState<'all' | ActionPillar>('all');
  const [costFilter, setCostFilter] = useState<'all' | BudgetTier>('all');
  const [minFit, setMinFit] = useState<number>(0);
  const [sortBy, setSortBy] = useState<SortKey>('fit');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const debouncedQuery = useDebouncedValue(searchQuery, 200);
  const adoptedSet = useMemo(() => new Set(adoptedActionIds), [adoptedActionIds]);
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const visible = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    return recommendations
      .filter((item) => {
        if (filter !== 'all' && item.pillar !== filter) return false;
        if (costFilter !== 'all' && item.costTier !== costFilter) return false;
        if (item.applicabilityScore < minFit) return false;
        if (
          q &&
          !`${item.title} ${item.summary} ${item.impact.directImpactExplanation}`
            .toLowerCase()
            .includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'indoor') {
          return b.impact.personalPm25DeltaUg - a.impact.personalPm25DeltaUg;
        }
        if (sortBy === 'street') {
          return (
            b.impact.neighborhoodPm25AvoidedGWeek -
            a.impact.neighborhoodPm25AvoidedGWeek
          );
        }
        if (sortBy === 'carbon') {
          return b.impact.co2eAvoidedKgMonth - a.impact.co2eAvoidedKgMonth;
        }
        return b.applicabilityScore - a.applicabilityScore;
      });
  }, [recommendations, filter, costFilter, minFit, debouncedQuery, sortBy]);

  function toggleRowSelect(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  function toggleSelectAllVisible() {
    const visibleIds = visible.map((v) => v.id);
    const allChecked =
      visibleIds.length > 0 && visibleIds.every((id) => selectedSet.has(id));
    if (allChecked) {
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedIds(Array.from(new Set([...selectedIds, ...visibleIds])));
    }
  }

  function resetAllFilters() {
    setFilter('all');
    setCostFilter('all');
    setMinFit(0);
    setSortBy('fit');
    setSearchQuery('');
  }

  return (
    <div className="card">
      <div className="card-body p-3 p-md-4">
        <div className="d-flex justify-content-between align-items-start flex-wrap gap-3">
          <div>
            <div className="form-label-caps text-violet mb-0">
              Advanced Filter &amp; Bulk Action Workspace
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

        {/* Advanced Filtering Controls */}
        <div className="row g-2 mt-3 p-2 rounded-3 bg-muted-warm align-items-center">
          <div className="col-12 col-md-4">
            <div className="input-group input-group-sm">
              <span className="input-group-text bg-white">
                <Search size={13} />
              </span>
              <input
                type="text"
                className="form-control"
                placeholder="Search habits (induction, mask, fan...)"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Filter choices by keyword"
              />
            </div>
          </div>

          <div className="col-6 col-md-3">
            <select
              className="form-select form-select-sm"
              value={costFilter}
              onChange={(e) =>
                setCostFilter(e.target.value as 'all' | BudgetTier)
              }
              aria-label="Filter by budget"
            >
              <option value="all">💵 Any Budget</option>
              <option value="zero_cost">🆓 Free ($0)</option>
              <option value="low_budget">🛠️ Low Cost (&lt;$100)</option>
              <option value="moderate_upgrade">⚡ Appliance Upgrade</option>
            </select>
          </div>

          <div className="col-6 col-md-2">
            <select
              className="form-select form-select-sm"
              value={minFit}
              onChange={(e) => setMinFit(Number(e.target.value))}
              aria-label="Minimum fit score"
            >
              <option value={0}>⭐ All Matches</option>
              <option value={60}>⭐ 60%+ Match</option>
              <option value={80}>⭐ 80%+ Top Fit</option>
            </select>
          </div>

          <div className="col-12 col-md-3">
            <select
              className="form-select form-select-sm"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              aria-label="Sort actions"
            >
              <option value="fit">Sort: Best Match</option>
              <option value="indoor">Sort: Most Home Air Drop</option>
              <option value="street">Sort: Most Street Smoke Cut</option>
              <option value="carbon">Sort: Most Carbon Cut</option>
            </select>
          </div>
        </div>

        {/* Bulk Actions Toolbar */}
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mt-3 pb-2 border-bottom">
          <div className="d-flex flex-wrap align-items-center gap-2">
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-1"
              onClick={toggleSelectAllVisible}
              disabled={visible.length === 0}
            >
              {visible.length > 0 &&
              visible.every((v) => selectedSet.has(v.id)) ? (
                <CheckSquare size={14} className="text-pine" />
              ) : (
                <Square size={14} />
              )}
              Select All ({visible.length})
            </button>

            {selectedIds.length > 0 && (
              <>
                <button
                  type="button"
                  className="btn btn-pine btn-sm"
                  onClick={() => {
                    onBulkAdd(selectedIds);
                    setSelectedIds([]);
                  }}
                >
                  ✅ Commit Selected ({selectedIds.length})
                </button>
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm"
                  onClick={() => {
                    onBulkRemove(selectedIds);
                    setSelectedIds([]);
                  }}
                >
                  Remove Selected
                </button>
              </>
            )}
          </div>

          <div className="d-flex flex-wrap gap-2">
            <button
              type="button"
              className="btn btn-outline-pine btn-sm"
              onClick={() =>
                onBulkAdd(recommendations.slice(0, 3).map((r) => r.id))
              }
            >
              ⚡ Adopt Top 3 Fit
            </button>
            {adoptedActionIds.length > 0 && (
              <button
                type="button"
                className="btn btn-outline-danger btn-sm d-inline-flex align-items-center gap-1"
                onClick={onRequestClearAll}
              >
                <Trash2 size={13} /> Clear All Active ({adoptedActionIds.length})
              </button>
            )}
          </div>
        </div>

        {/* Empty State or Action Cards */}
        {visible.length === 0 ? (
          <div className="p-4 mt-3 text-center rounded-3 bg-paper-soft border">
            <div className="fw-bold mb-1">No habits match your current filters</div>
            <div className="small text-body-secondary mb-3">
              Try widening your budget filter, match score, or keyword search.
            </div>
            <button
              type="button"
              className="btn btn-dark btn-sm d-inline-flex align-items-center gap-1"
              onClick={resetAllFilters}
            >
              <FilterX size={14} /> Reset All Filters
            </button>
          </div>
        ) : (
          <div className="d-grid gap-3 mt-3">
            {visible.map((action) => {
              const adopted = adoptedSet.has(action.id);
              const checked = selectedSet.has(action.id);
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
                    <div className="d-flex gap-2 align-items-start" style={{ flex: '1 1 300px' }}>
                      <input
                        type="checkbox"
                        className="form-check-input mt-1 flex-shrink-0"
                        checked={checked}
                        onChange={() => toggleRowSelect(action.id)}
                        aria-label={`Select ${action.title}`}
                      />
                      <div>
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
        )}
      </div>
    </div>
  );
};
