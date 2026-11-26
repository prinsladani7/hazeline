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
    <div style={{ display: 'grid', gap: 18 }}>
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
              Indoor Exposure Simulator
            </div>
            <h2 style={{ fontSize: 25, marginTop: 3 }}>
              Clean-Air Room Physics &amp; Corsi-Rosenthal Sizer
            </h2>
          </div>

          <span
            className="pill"
            style={{
              background:
                audit.ach >= 4.0
                  ? 'var(--accent-pine-soft)'
                  : 'var(--accent-ochre-soft)',
              color:
                audit.ach >= 4.0 ? 'var(--accent-pine)' : 'var(--accent-ochre)',
            }}
          >
            <Fan size={13} />
            {audit.ach} ACH (Target 4.5 ACH)
          </span>
        </div>

        <div className="grid-3" style={{ marginTop: 18 }}>
          <div
            style={{
              padding: 14,
              borderRadius: 'var(--radius-md)',
              background: 'var(--bg-paper)',
              border: '1px solid var(--border-hairline)',
            }}
          >
            <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-muted)' }}>
              ROOM VOLUME &amp; TARGET CADR
            </div>
            <div className="mono" style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>
              {audit.requiredCadrCfm} CFM
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
              {audit.requiredCadrM3h} m³/h needed for {roomVolumeM3} m³ room
            </div>
          </div>

          <div
            style={{
              padding: 14,
              borderRadius: 'var(--radius-md)',
              background: 'var(--bg-paper)',
              border: '1px solid var(--border-hairline)',
            }}
          >
            <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-muted)' }}>
              ACTIVE FILTRATION CAPACITY
            </div>
            <div className="mono" style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>
              {audit.totalCadrCfm} CFM
            </div>
            <div
              style={{
                marginTop: 7,
                height: 7,
                borderRadius: 999,
                background: '#e5dfd2',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${cadrRatioPct}%`,
                  height: '100%',
                  background:
                    cadrRatioPct >= 85 ? 'var(--accent-pine)' : 'var(--accent-ochre)',
                  transition: 'width 0.25s ease',
                }}
              />
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
              {cadrRatioPct}% of target smog-protection airflow
            </div>
          </div>

          <div
            style={{
              padding: 14,
              borderRadius: 'var(--radius-md)',
              background: 'var(--bg-paper)',
              border: '1px solid var(--border-hairline)',
            }}
          >
            <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-muted)' }}>
              INDOOR COOKING CONTRIBUTION
            </div>
            <div className="mono" style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>
              +{audit.cookingSpikePm25} µg/m³
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
              Effective daily indoor avg:{' '}
              <strong>{audit.effectiveIndoorPm25} µg/m³</strong>
            </div>
          </div>
        </div>

        {/* Toggle indoor hacks interactively */}
        <div style={{ marginTop: 20 }}>
          <div
            style={{
              fontSize: 12.5,
              fontWeight: 700,
              color: 'var(--text-secondary)',
              marginBottom: 10,
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
            }}
          >
            Toggle Indoor Interventions to Simulate Exposure Drop
          </div>

          <div className="grid-2">
            {LAB_HACKS.map((hack) => {
              const active = adoptedSet.has(hack.id);
              return (
                <button
                  key={hack.id}
                  type="button"
                  onClick={() => onToggleAction(hack.id)}
                  style={{
                    textAlign: 'left',
                    padding: 14,
                    borderRadius: 'var(--radius-md)',
                    border: `1.5px solid ${active ? 'var(--accent-pine)' : 'var(--border-hairline)'}`,
                    background: active
                      ? 'var(--accent-pine-soft)'
                      : 'var(--bg-surface)',
                    cursor: 'pointer',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: 10,
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--text-primary)' }}>
                      {hack.title}
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 4 }}>
                      {hack.detail}
                    </div>
                  </div>
                  <span
                    className="pill"
                    style={{
                      background: active ? 'var(--accent-pine)' : 'var(--bg-surface-muted)',
                      color: active ? '#fff' : 'var(--text-secondary)',
                      flexShrink: 0,
                    }}
                  >
                    {active ? 'Active' : 'Simulate'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* DIY Corsi-Rosenthal Build Specification */}
      <div className="card" style={{ padding: 22 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
          <Wrench size={18} color="var(--accent-terracotta)" />
          <h3 style={{ fontSize: 20 }}>
            DIY Corsi-Rosenthal Cube Blueprint (450 CFM for ~$75)
          </h3>
        </div>
        <p style={{ margin: '6px 0 14px', fontSize: 13.5, color: 'var(--text-secondary)' }}>
          Commercial HEPA units rated above 400 CFM often cost $300–$700. This open-source design uses four standard pleated furnace filters and a box fan to match commercial smoke clearance at a fraction of the price.
        </p>

        <div className="grid-3">
          <div style={{ padding: 12, background: 'var(--bg-surface-muted)', borderRadius: 'var(--radius-md)' }}>
            <div style={{ fontWeight: 700, fontSize: 13, display: 'flex', alignItems: 'center', gap: 6 }}>
              <ShieldCheck size={15} color="var(--accent-pine)" />
              1. Bill of Materials
            </div>
            <ul style={{ margin: '8px 0 0', paddingLeft: 18, fontSize: 12.5, color: 'var(--text-secondary)' }}>
              <li>4× 20×20×1" MERV-13 (or F7/ePM1) filters</li>
              <li>1× 20" 3-speed box fan (~45W draw)</li>
              <li>1× roll cloth duct tape + box cardboard</li>
            </ul>
          </div>

          <div style={{ padding: 12, background: 'var(--bg-surface-muted)', borderRadius: 'var(--radius-md)' }}>
            <div style={{ fontWeight: 700, fontSize: 13, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Fan size={15} color="var(--accent-pine)" />
              2. Assembly &amp; Shroud
            </div>
            <ul style={{ margin: '8px 0 0', paddingLeft: 18, fontSize: 12.5, color: 'var(--text-secondary)' }}>
              <li>Point airflow arrows INWARD on all 4 filter walls</li>
              <li>Seal base with cardboard square &amp; tape seams airtight</li>
              <li>Tape a circular cardboard shroud over fan corners (+15% CADR)</li>
            </ul>
          </div>

          <div style={{ padding: 12, background: 'var(--bg-surface-muted)', borderRadius: 'var(--radius-md)' }}>
            <div style={{ fontWeight: 700, fontSize: 13, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Flame size={15} color="var(--accent-terracotta)" />
              3. Winter Operating Rule
            </div>
            <ul style={{ margin: '8px 0 0', paddingLeft: 18, fontSize: 12.5, color: 'var(--text-secondary)' }}>
              <li>Place 1 m away from walls in main bedroom/living zone</li>
              <li>Run Medium speed during evening inversion &amp; sleep</li>
              <li>Replace filters every 4–6 months (when gray/loaded)</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

