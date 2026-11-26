import React, { useState } from 'react';
import { Printer, Megaphone, Shield, Users } from 'lucide-react';
import type {
  AirQualitySnapshot,
  ExposureAudit,
  ImpactLedger,
  PlanSynthesis,
} from '@shared/types';

interface CommunityBulletinProps {
  snapshot: AirQualitySnapshot;
  audit: ExposureAudit;
  ledger: ImpactLedger;
  synthesis: PlanSynthesis;
}

export const CommunityBulletin: React.FC<CommunityBulletinProps> = ({
  snapshot,
  audit,
  ledger,
  synthesis,
}) => {
  const [neighborHouseholds, setNeighborHouseholds] = useState(50);
  const bestWindow = snapshot.ventilationWindows[0];

  // Collective airshed math: scale active household reductions across N participating homes
  const pm25KgPerMonth =
    Math.round(
      ((ledger.neighborhoodPm25AvoidedGWeek * 4.3 * neighborHouseholds) / 1000) *
        10,
    ) / 10;
  const co2TonsPerYear =
    Math.round(
      ((ledger.co2eAvoidedKgMonth * 12 * neighborHouseholds) / 1000) * 10,
    ) / 10;
  const annualSavingsCommunityUsd = Math.round(
    ledger.monthlyNetSavingsUsd * 12 * neighborHouseholds,
  );

  return (
    <div className="card" style={{ padding: 24 }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          gap: 12,
          paddingBottom: 14,
          borderBottom: '2px solid var(--bg-ink)',
        }}
      >
        <div>
          <div
            style={{
              fontSize: 11.5,
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.09em',
              color: 'var(--text-muted)',
            }}
          >
            Printable Neighborhood &amp; Family Clean-Air Bulletin
          </div>
          <h2 style={{ fontSize: 27, marginTop: 3 }}>
            {snapshot.location.name} Winter Smog Action Sheet
          </h2>
        </div>

        <button
          type="button"
          className="btn btn-primary no-print"
          onClick={() => window.print()}
        >
          <Printer size={15} /> Print / Save PDF Bulletin
        </button>
      </div>

      <div className="grid-3" style={{ marginTop: 18 }}>
        <div style={{ padding: 14, background: 'var(--bg-paper)', borderRadius: 'var(--radius-md)' }}>
          <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-muted)' }}>
            CURRENT STREET AIR
          </div>
          <div className="mono" style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>
            {snapshot.current.pm25} µg/m³ (AQI {snapshot.current.category.aqi})
          </div>
          <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 4 }}>
            {snapshot.current.category.band} · PBL {snapshot.current.boundaryLayerM} m
          </div>
        </div>

        <div style={{ padding: 14, background: 'var(--bg-paper)', borderRadius: 'var(--radius-md)' }}>
          <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-muted)' }}>
            SAFEST WINDOW TODAY
          </div>
          <div className="mono" style={{ fontSize: 19, fontWeight: 700, marginTop: 4 }}>
            {bestWindow
              ? `${bestWindow.startLabel} – ${bestWindow.endLabel}`
              : 'Keep Sealed'}
          </div>
          <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 4 }}>
            Rating: {bestWindow?.rating.toUpperCase() ?? 'AVOID'}
          </div>
        </div>

        <div style={{ padding: 14, background: 'var(--accent-pine-soft)', borderRadius: 'var(--radius-md)' }}>
          <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--accent-pine)' }}>
            HOUSEHOLD TARGET INDOOR
          </div>
          <div
            className="mono"
            style={{ fontSize: 22, fontWeight: 700, color: 'var(--accent-pine)', marginTop: 4 }}
          >
            {audit.effectiveIndoorPm25} µg/m³
          </div>
          <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 4 }}>
            Saving {ledger.neighborhoodPm25AvoidedGWeek} g/wk street PM₂.₅
          </div>
        </div>
      </div>

      <div
        style={{
          marginTop: 18,
          padding: 16,
          borderRadius: 'var(--radius-md)',
          border: '1px solid var(--accent-pine)',
          background: 'var(--accent-pine-soft)',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
            <Users size={16} color="var(--accent-pine)" />
            Neighborhood Collective Ripple Simulator
          </div>
          <span className="mono" style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--accent-pine)' }}>
            If {neighborHouseholds} local households adopt your plan:
          </span>
        </div>

        <div className="no-print" style={{ marginTop: 10 }}>
          <input
            type="range"
            min={5}
            max={500}
            step={5}
            value={neighborHouseholds}
            onChange={(e) => setNeighborHouseholds(Number(e.target.value))}
            aria-label="Participating neighborhood households"
            style={{ width: '100%', accentColor: 'var(--accent-pine)' }}
          />
        </div>

        <div className="grid-3" style={{ marginTop: 10 }}>
          <div style={{ background: '#fff', padding: 10, borderRadius: 'var(--radius-sm)' }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>
              BLOCK PM₂.₅ PREVENTED
            </div>
            <div className="mono" style={{ fontSize: 20, fontWeight: 700, color: 'var(--accent-pine)' }}>
              {pm25KgPerMonth} kg/mo
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
              Direct winter soot kept out of street air
            </div>
          </div>
          <div style={{ background: '#fff', padding: 10, borderRadius: 'var(--radius-sm)' }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>
              COMMUNITY CARBON CUT
            </div>
            <div className="mono" style={{ fontSize: 20, fontWeight: 700 }}>
              {co2TonsPerYear} t/yr
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
              Annualized CO₂e avoided
            </div>
          </div>
          <div style={{ background: '#fff', padding: 10, borderRadius: 'var(--radius-sm)' }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>
              COLLECTIVE FUEL SAVINGS
            </div>
            <div className="mono" style={{ fontSize: 20, fontWeight: 700 }}>
              ${annualSavingsCommunityUsd.toLocaleString()}/yr
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
              Retained in neighborhood households
            </div>
          </div>
        </div>
      </div>

      <div
        style={{
          marginTop: 18,
          padding: 16,
          borderRadius: 'var(--radius-md)',
          background: 'var(--bg-surface-muted)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
          <Megaphone size={16} color="var(--accent-terracotta)" />
          Neighborhood &amp; Block Coordination Callout
        </div>
        <p style={{ margin: '6px 0 0', fontSize: 14, color: 'var(--text-primary)' }}>
          {synthesis.communityCallout}
        </p>
      </div>

      <div className="grid-2" style={{ marginTop: 18 }}>
        <div style={{ padding: 14, border: '1px solid var(--border-hairline)', borderRadius: 'var(--radius-md)' }}>
          <div style={{ fontWeight: 700, fontSize: 14.5, display: 'flex', alignItems: 'center', gap: 6 }}>
            <Shield size={15} color="var(--accent-pine)" />
            4 Rules Every Household Can Share This Week
          </div>
          <ol style={{ margin: '8px 0 0', paddingLeft: 18, fontSize: 13.5, display: 'grid', gap: 6 }}>
            <li>Zero open burning of leaves, cardboard, or scrap wood after sunset.</li>
            <li>No engine idling at school drop-off gates or residential alleys (&gt;30 sec).</li>
            <li>Pool a 5-family bulk order of MERV-13 filters to build $55 clean-air cubes.</li>
            <li>Check on elderly neighbors during Red/Purple AQI thermal inversions.</li>
          </ol>
        </div>

        <div style={{ padding: 14, border: '1px solid var(--border-hairline)', borderRadius: 'var(--radius-md)' }}>
          <div style={{ fontWeight: 700, fontSize: 14.5 }}>
            Daily Schedule Summary
          </div>
          <ul style={{ margin: '8px 0 0', paddingLeft: 18, fontSize: 13, display: 'grid', gap: 6 }}>
            {synthesis.dailySchedule.map((slot) => (
              <li key={slot.windowLabel}>
                <strong>{slot.windowLabel}:</strong> {slot.title}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};

