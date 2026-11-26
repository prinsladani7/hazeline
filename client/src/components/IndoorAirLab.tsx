import React from 'react';
import { Fan, ShieldCheck, Flame, Wrench, Wind, Gauge } from 'lucide-react';
import type { ExposureAudit, HouseholdProfile } from '@shared/types';

interface IndoorAirLabProps {
  profile: HouseholdProfile;
  audit: ExposureAudit;
  adoptedActionIds: string[];
  onToggleAction: (id: string) => void;
}

const LAB_HACKS = [
  {
    id: 'diy_corsi_rosenthal',
    emoji: '📦',
    title: 'Build DIY Corsi-Rosenthal Air Cube',
    detail: '4 furnace filters + box fan cleans 450 CFM for ~$75',
  },
  {
    id: 'weatherstrip_door_seal',
    emoji: '🚪',
    title: 'Seal Window & Door Drafts',
    detail: 'Stops outside smog sneaking through gaps (~$14 tape/towel)',
  },
  {
    id: 'range_hood_lid_protocol',
    emoji: '🍳',
    title: 'Turn On Exhaust + Use Pot Lids',
    detail: 'Stops ~68% of kitchen cooking smoke & gas fumes ($0)',
  },
  {
    id: 'induction_kettle_swap',
    emoji: '⚡',
    title: 'Boil Tea & Water Electrically',
    detail: 'Zero indoor gas burning for daily kettle/simmering (~$55)',
  },
];

export const IndoorAirLab: React.FC<IndoorAirLabProps> = ({
  profile,
  audit,
  adoptedActionIds,
  onToggleAction,
}) => {
  const adoptedSet = new Set(adoptedActionIds);
  const cadrRatioPct = Math.min(
    100,
    Math.round((audit.totalCadrCfm / Math.max(1, audit.requiredCadrCfm)) * 100),
  );
  const roomVolumeM3 = Math.round(profile.roomAreaM2 * profile.ceilingHeightM);

  return (
    <div className="d-grid gap-3">
      <div className="card">
        <div className="card-body p-3 p-md-4">
          <div className="d-flex justify-content-between align-items-start flex-wrap gap-2">
            <div className="d-flex align-items-center gap-2">
              <span className="icon-tile bg-teal-soft text-teal">
                <Fan size={20} />
              </span>
              <div>
                <div className="form-label-caps text-teal mb-0">
                  Home Clean-Air Simulator
                </div>
                <h2 className="h3 mb-0">
                  Clean-Air Room Power &amp; DIY Filter Sizer
                </h2>
              </div>
            </div>

            <span
              className={`badge rounded-pill d-inline-flex align-items-center gap-1 py-2 px-3 ${
                audit.ach >= 4.0
                  ? 'bg-pine-soft text-pine'
                  : 'bg-ochre-soft text-ochre'
              }`}
              style={{ fontSize: '0.76rem' }}
            >
              <Gauge size={13} />
              Air Cleaned {audit.ach}× / hour (Goal: 4.5×)
            </span>
          </div>

          <div className="row g-3 mt-2">
            <div className="col-12 col-md-4">
              <div className="p-3 rounded-3 bg-sky-soft h-100">
                <div className="d-flex align-items-center gap-1 fw-bold small text-sky">
                  <Wind size={15} /> Fan Power Needed
                </div>
                <div className="mono fw-bold fs-4 text-sky mt-1">
                  {audit.requiredCadrCfm} CFM
                </div>
                <div className="small text-body-secondary">
                  For your {profile.roomAreaM2} m² room ({roomVolumeM3} m³ air)
                </div>
              </div>
            </div>

            <div className="col-12 col-md-4">
              <div className="p-3 rounded-3 bg-pine-soft h-100">
                <div className="d-flex align-items-center gap-1 fw-bold small text-pine">
                  <Fan size={15} /> Your Current Fan Power
                </div>
                <div className="mono fw-bold fs-4 text-pine mt-1">
                  {audit.totalCadrCfm} CFM
                </div>
                <div className="progress mt-2" style={{ height: 8 }}>
                  <div
                    className="progress-bar"
                    style={{
                      width: `${cadrRatioPct}%`,
                      backgroundColor:
                        cadrRatioPct >= 85
                          ? 'var(--accent-pine)'
                          : 'var(--accent-ochre)',
                    }}
                  />
                </div>
                <div className="small text-body-secondary mt-1">
                  {cadrRatioPct}% of ideal smog protection
                </div>
              </div>
            </div>

            <div className="col-12 col-md-4">
              <div className="p-3 rounded-3 bg-ochre-soft h-100">
                <div className="d-flex align-items-center gap-1 fw-bold small text-ochre">
                  <Flame size={15} /> Kitchen Cooking Smoke
                </div>
                <div className="mono fw-bold fs-4 text-ochre mt-1">
                  +{audit.cookingSpikePm25} µg/m³
                </div>
                <div className="small text-body-secondary">
                  Daily indoor average:{' '}
                  <strong>{audit.effectiveIndoorPm25} µg/m³</strong>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4">
            <div className="form-label-caps mb-2">
              Click Any Home Hack Below to See Indoor Smoke Drop Instantly
            </div>

            <div className="row g-2">
              {LAB_HACKS.map((hack) => {
                const active = adoptedSet.has(hack.id);
                return (
                  <div key={hack.id} className="col-12 col-md-6">
                    <button
                      type="button"
                      onClick={() => onToggleAction(hack.id)}
                      className={`w-100 text-start p-3 rounded-3 h-100 d-flex justify-content-between align-items-start gap-2 ${
                        active ? 'bg-pine-soft' : 'bg-white'
                      }`}
                      style={{
                        border: `1.5px solid ${
                          active ? 'var(--accent-pine)' : 'var(--border-hairline)'
                        }`,
                        cursor: 'pointer',
                      }}
                    >
                      <div>
                        <div className="fw-bold small text-body">
                          {hack.emoji} {hack.title}
                        </div>
                        <div className="small text-body-secondary mt-1">
                          {hack.detail}
                        </div>
                      </div>
                      <span
                        className={`badge rounded-pill flex-shrink-0 ${
                          active
                            ? 'text-bg-success'
                            : 'bg-muted-warm text-body-secondary'
                        }`}
                      >
                        {active ? '✅ On' : 'Try It'}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* DIY Corsi-Rosenthal Build Specification */}
      <div className="card">
        <div className="card-body p-3 p-md-4">
          <div className="d-flex align-items-center gap-2">
            <span className="icon-tile bg-terracotta-soft text-terracotta">
              <Wrench size={18} />
            </span>
            <h3 className="h4 mb-0">
              DIY Corsi-Rosenthal Air Cube Guide (450 CFM for ~$75)
            </h3>
          </div>
          <p className="small text-body-secondary mt-2 mb-3">
            Expensive store-bought air purifiers cost $300–$700. This simple 15-minute box-fan cube cleans winter smog just as fast for one-quarter the cost.
          </p>

          <div className="row g-3">
            <div className="col-12 col-md-4">
              <div className="p-3 rounded-3 bg-sky-soft h-100">
                <div className="fw-bold small text-sky d-flex align-items-center gap-1">
                  <ShieldCheck size={15} />
                  1. Shopping List
                </div>
                <ul className="small text-body-secondary ps-3 mt-2 mb-0">
                  <li>4× 20×20×1" MERV-13 furnace filters</li>
                  <li>1× 20" 3-speed box fan (~45W power)</li>
                  <li>1× roll duct tape + cardboard</li>
                </ul>
              </div>
            </div>

            <div className="col-12 col-md-4">
              <div className="p-3 rounded-3 bg-pine-soft h-100">
                <div className="fw-bold small text-pine d-flex align-items-center gap-1">
                  <Fan size={15} />
                  2. Build in 15 Minutes
                </div>
                <ul className="small text-body-secondary ps-3 mt-2 mb-0">
                  <li>Point filter arrows INWARD on all 4 sides</li>
                  <li>Tape a cardboard square on the bottom</li>
                  <li>Mount fan blowing UP; tape corners shut</li>
                </ul>
              </div>
            </div>

            <div className="col-12 col-md-4">
              <div className="p-3 rounded-3 bg-ochre-soft h-100">
                <div className="fw-bold small text-ochre d-flex align-items-center gap-1">
                  <Flame size={15} />
                  3. Best Way to Run
                </div>
                <ul className="small text-body-secondary ps-3 mt-2 mb-0">
                  <li>Place 1 m away from walls in main bedroom</li>
                  <li>Run Medium speed during evening smog &amp; sleep</li>
                  <li>Swap filters every 4–6 months when dark gray</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
