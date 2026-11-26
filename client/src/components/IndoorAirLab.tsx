import React from 'react';
import { Fan, ShieldCheck, Flame, Wrench } from 'lucide-react';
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
    title: 'Add DIY Corsi-Rosenthal Cube (+450 CFM)',
    detail: '4× MERV-13 filters + 20" box fan + corner shroud (~$75)',
  },
  {
    id: 'weatherstrip_door_seal',
    title: 'Seal Sash Gaps & Bedroom Door Sweep',
    detail: 'Drops outdoor infiltration I/O factor toward 0.25–0.42 (~$14)',
  },
  {
    id: 'range_hood_lid_protocol',
    title: 'Pre-Run Exhaust + Lid-On Cooking',
    detail: 'Captures ~68% of indoor oil aerosols and gas NO₂ ($0)',
  },
  {
    id: 'induction_kettle_swap',
    title: 'Offload Tea & Boiling to Electric Induction',
    detail: 'Zero indoor combustion fumes during boiled meals (~$55)',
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
            <div>
              <div
                className="text-uppercase fw-bold text-body-secondary"
                style={{ fontSize: '0.7rem', letterSpacing: '0.08em' }}
              >
                Indoor Exposure Simulator
              </div>
              <h2 className="h3 mt-1 mb-0">
                Clean-Air Room Physics &amp; Corsi-Rosenthal Sizer
              </h2>
            </div>

            <span
              className={`badge rounded-pill d-inline-flex align-items-center gap-1 py-2 px-3 ${
                audit.ach >= 4.0
                  ? 'bg-pine-soft text-pine'
                  : 'bg-ochre-soft text-ochre'
              }`}
              style={{ fontSize: '0.76rem' }}
            >
              <Fan size={13} />
              {audit.ach} ACH (Target 4.5 ACH)
            </span>
          </div>

          <div className="row g-3 mt-2">
            <div className="col-12 col-md-4">
              <div className="p-3 rounded-3 border bg-paper-soft h-100">
                <div className="form-label-caps">Room Volume &amp; Target CADR</div>
                <div className="mono fw-bold fs-4 mt-1">
                  {audit.requiredCadrCfm} CFM
                </div>
                <div className="small text-body-secondary">
                  {audit.requiredCadrM3h} m³/h needed for {roomVolumeM3} m³ room
                </div>
              </div>
            </div>

            <div className="col-12 col-md-4">
              <div className="p-3 rounded-3 border bg-paper-soft h-100">
                <div className="form-label-caps">Active Filtration Capacity</div>
                <div className="mono fw-bold fs-4 mt-1">
                  {audit.totalCadrCfm} CFM
                </div>
                <div className="progress mt-2" style={{ height: 7 }}>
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
                  {cadrRatioPct}% of target smog-protection airflow
                </div>
              </div>
            </div>

            <div className="col-12 col-md-4">
              <div className="p-3 rounded-3 border bg-paper-soft h-100">
                <div className="form-label-caps">Indoor Cooking Spike</div>
                <div className="mono fw-bold fs-4 mt-1">
                  +{audit.cookingSpikePm25} µg/m³
                </div>
                <div className="small text-body-secondary">
                  Effective daily indoor avg:{' '}
                  <strong>{audit.effectiveIndoorPm25} µg/m³</strong>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4">
            <div className="form-label-caps mb-2">
              Toggle Indoor Interventions to Simulate Exposure Drop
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
                        <div className="fw-bold small text-body">{hack.title}</div>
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
                        {active ? 'Active' : 'Simulate'}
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
            <Wrench size={18} className="text-terracotta" />
            <h3 className="h4 mb-0">
              DIY Corsi-Rosenthal Cube Blueprint (450 CFM for ~$75)
            </h3>
          </div>
          <p className="small text-body-secondary mt-2 mb-3">
            Commercial HEPA units rated above 400 CFM often cost $300–$700. This open-source design uses four standard pleated furnace filters and a box fan to match commercial smoke clearance at a fraction of the price.
          </p>

          <div className="row g-3">
            <div className="col-12 col-md-4">
              <div className="p-3 rounded-3 bg-muted-warm h-100">
                <div className="fw-bold small d-flex align-items-center gap-1">
                  <ShieldCheck size={15} className="text-pine" />
                  1. Bill of Materials
                </div>
                <ul className="small text-body-secondary ps-3 mt-2 mb-0">
                  <li>4× 20×20×1" MERV-13 (or F7/ePM1) filters</li>
                  <li>1× 20" 3-speed box fan (~45W draw)</li>
                  <li>1× roll cloth duct tape + box cardboard</li>
                </ul>
              </div>
            </div>

            <div className="col-12 col-md-4">
              <div className="p-3 rounded-3 bg-muted-warm h-100">
                <div className="fw-bold small d-flex align-items-center gap-1">
                  <Fan size={15} className="text-pine" />
                  2. Assembly &amp; Shroud
                </div>
                <ul className="small text-body-secondary ps-3 mt-2 mb-0">
                  <li>Point airflow arrows INWARD on all 4 filter walls</li>
                  <li>Seal base with cardboard square &amp; tape seams airtight</li>
                  <li>Tape a circular cardboard shroud over fan corners (+15% CADR)</li>
                </ul>
              </div>
            </div>

            <div className="col-12 col-md-4">
              <div className="p-3 rounded-3 bg-muted-warm h-100">
                <div className="fw-bold small d-flex align-items-center gap-1">
                  <Flame size={15} className="text-terracotta" />
                  3. Winter Operating Rule
                </div>
                <ul className="small text-body-secondary ps-3 mt-2 mb-0">
                  <li>Place 1 m away from walls in main bedroom/living zone</li>
                  <li>Run Medium speed during evening inversion &amp; sleep</li>
                  <li>Replace filters every 4–6 months (when gray/loaded)</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
