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
    <div className="card">
      <div className="card-body p-3 p-md-4">
        <div
          className="d-flex justify-content-between align-items-start flex-wrap gap-2 pb-3"
          style={{ borderBottom: '2px solid var(--bg-ink)' }}
        >
          <div>
            <div
              className="text-uppercase fw-bold text-body-secondary"
              style={{ fontSize: '0.7rem', letterSpacing: '0.09em' }}
            >
              Printable Neighborhood &amp; Family Clean-Air Bulletin
            </div>
            <h2 className="h3 mt-1 mb-0">
              {snapshot.location.name} Winter Smog Action Sheet
            </h2>
          </div>

          <button
            type="button"
            className="btn btn-dark btn-sm no-print d-inline-flex align-items-center gap-1"
            onClick={() => window.print()}
          >
            <Printer size={15} /> Print / Save PDF Bulletin
          </button>
        </div>

        <div className="row g-3 mt-1">
          <div className="col-12 col-md-4">
            <div className="p-3 rounded-3 bg-paper-soft border h-100">
              <div className="form-label-caps">Current Street Air</div>
              <div className="mono fw-bold fs-5 mt-1">
                {snapshot.current.pm25} µg/m³ (AQI {snapshot.current.category.aqi})
              </div>
              <div className="small text-body-secondary mt-1">
                {snapshot.current.category.band} · PBL{' '}
                {snapshot.current.boundaryLayerM} m
              </div>
            </div>
          </div>

          <div className="col-12 col-md-4">
            <div className="p-3 rounded-3 bg-paper-soft border h-100">
              <div className="form-label-caps">Safest Window Today</div>
              <div className="mono fw-bold fs-5 mt-1">
                {bestWindow
                  ? `${bestWindow.startLabel} – ${bestWindow.endLabel}`
                  : 'Keep Sealed'}
              </div>
              <div className="small text-body-secondary mt-1">
                Rating: {bestWindow?.rating.toUpperCase() ?? 'AVOID'}
              </div>
            </div>
          </div>

          <div className="col-12 col-md-4">
            <div className="p-3 rounded-3 bg-pine-soft h-100">
              <div className="form-label-caps text-pine">
                Household Target Indoor
              </div>
              <div className="mono fw-bold fs-5 text-pine mt-1">
                {audit.effectiveIndoorPm25} µg/m³
              </div>
              <div className="small text-body-secondary mt-1">
                Saving {ledger.neighborhoodPm25AvoidedGWeek} g/wk street PM₂.₅
              </div>
            </div>
          </div>
        </div>

        {/* Collective Ripple Simulator */}
        <div
          className="mt-3 p-3 rounded-3 bg-pine-soft"
          style={{ border: '1px solid var(--accent-pine)' }}
        >
          <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
            <div className="d-flex align-items-center gap-2 fw-bold small">
              <Users size={16} className="text-pine" />
              Neighborhood Collective Ripple Simulator
            </div>
            <span className="mono small fw-bold text-pine">
              If {neighborHouseholds} local households adopt your plan:
            </span>
          </div>

          <div className="no-print mt-2">
            <input
              type="range"
              className="form-range"
              min={5}
              max={500}
              step={5}
              value={neighborHouseholds}
              onChange={(e) => setNeighborHouseholds(Number(e.target.value))}
              aria-label="Participating neighborhood households"
            />
          </div>

          <div className="row g-2 mt-1">
            <div className="col-12 col-md-4">
              <div className="bg-white p-2 px-3 rounded-2 border h-100">
                <div className="form-label-caps mb-0">Block PM₂.₅ Prevented</div>
                <div className="mono fw-bold fs-5 text-pine">
                  {pm25KgPerMonth} kg/mo
                </div>
                <div className="small text-body-secondary">
                  Direct winter soot kept out of street air
                </div>
              </div>
            </div>
            <div className="col-12 col-md-4">
              <div className="bg-white p-2 px-3 rounded-2 border h-100">
                <div className="form-label-caps mb-0">Community Carbon Cut</div>
                <div className="mono fw-bold fs-5">{co2TonsPerYear} t/yr</div>
                <div className="small text-body-secondary">
                  Annualized CO₂e avoided
                </div>
              </div>
            </div>
            <div className="col-12 col-md-4">
              <div className="bg-white p-2 px-3 rounded-2 border h-100">
                <div className="form-label-caps mb-0">
                  Collective Fuel Savings
                </div>
                <div className="mono fw-bold fs-5">
                  ${annualSavingsCommunityUsd.toLocaleString()}/yr
                </div>
                <div className="small text-body-secondary">
                  Retained in neighborhood households
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-3 p-3 rounded-3 bg-muted-warm">
          <div className="d-flex align-items-center gap-2 fw-bold small">
            <Megaphone size={16} className="text-terracotta" />
            Neighborhood &amp; Block Coordination Callout
          </div>
          <p className="mb-0 mt-1 small text-body">{synthesis.communityCallout}</p>
        </div>

        <div className="row g-3 mt-1">
          <div className="col-12 col-md-6">
            <div className="p-3 rounded-3 border h-100">
              <div className="fw-bold small d-flex align-items-center gap-1">
                <Shield size={15} className="text-pine" />
                4 Rules Every Household Can Share This Week
              </div>
              <ol className="small ps-3 mt-2 mb-0 d-grid gap-1">
                <li>Zero open burning of leaves, cardboard, or scrap wood after sunset.</li>
                <li>No engine idling at school drop-off gates or residential alleys (&gt;30 sec).</li>
                <li>Pool a 5-family bulk order of MERV-13 filters to build $55 clean-air cubes.</li>
                <li>Check on elderly neighbors during Red/Purple AQI thermal inversions.</li>
              </ol>
            </div>
          </div>

          <div className="col-12 col-md-6">
            <div className="p-3 rounded-3 border h-100">
              <div className="fw-bold small">Daily Schedule Summary</div>
              <ul className="small ps-3 mt-2 mb-0 d-grid gap-1">
                {synthesis.dailySchedule.map((slot) => (
                  <li key={slot.windowLabel}>
                    <strong>{slot.windowLabel}:</strong> {slot.title}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
