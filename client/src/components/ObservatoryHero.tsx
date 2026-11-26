import React from 'react';
import {
  Wind,
  Layers,
  Thermometer,
  ShieldAlert,
  FlaskConical,
  Car,
  CloudFog,
  Flame,
  Home,
  HeartPulse,
  Cigarette,
  DoorOpen,
} from 'lucide-react';
import type { AirQualitySnapshot, ExposureAudit } from '@shared/types';
import { classifySourceFingerprint } from '@shared/aqi';
import { formatLocalSlotIst, formatUtcToIst } from '../utils/timeFormat';

interface ObservatoryHeroProps {
  snapshot: AirQualitySnapshot;
  audit: ExposureAudit;
}

function tracerLevelBadge(value: number, warnAt: number, highAt: number) {
  if (value >= highAt) return { label: 'High', cls: 'bg-crimson-soft text-crimson' };
  if (value >= warnAt) return { label: 'Medium', cls: 'bg-ochre-soft text-ochre' };
  return { label: 'Low', cls: 'bg-pine-soft text-pine' };
}

export const ObservatoryHero: React.FC<ObservatoryHeroProps> = ({
  snapshot,
  audit,
}) => {
  const { current, ventilationWindows } = snapshot;
  const bestWindow = ventilationWindows[0];
  const fingerprint =
    snapshot.sourceFingerprint ??
    classifySourceFingerprint(current.pm25, current.pm10, current.no2, current.co);

  const inversionBadge =
    current.inversionRisk === 'trapped'
      ? { label: 'Air Trapped Low', cls: 'bg-crimson-soft text-crimson' }
      : current.inversionRisk === 'moderate'
        ? { label: 'Slow Air Clearing', cls: 'bg-ochre-soft text-ochre' }
        : { label: 'Air Mixing Well', cls: 'bg-pine-soft text-pine' };

  const windowBoxClass =
    bestWindow?.rating === 'optimal'
      ? 'bg-pine-soft border-success'
      : bestWindow?.rating === 'brief'
        ? 'bg-ochre-soft border-warning'
        : 'bg-crimson-soft border-danger';

  const aqiPercent = Math.min(100, Math.round((current.category.aqi / 300) * 100));
  const no2Badge = tracerLevelBadge(current.no2, 30, 60);
  const pm10Badge = tracerLevelBadge(current.pm10, 50, 120);
  const coBadge = tracerLevelBadge(current.co, 600, 1100);

  return (
    <section className="row g-3 mt-1">
      {/* Left: Plain-English Street Air Health Card */}
      <div className="col-12 col-xl-7">
        <div
          className="card h-100"
          style={{ borderTop: `5px solid ${current.category.color}` }}
        >
          <div className="card-body p-3 p-md-4">
            <div className="d-flex justify-content-between align-items-start flex-wrap gap-2">
              <div className="d-flex align-items-center gap-2">
                <span
                  className="icon-tile"
                  style={{
                    backgroundColor: current.category.bgTint,
                    color: current.category.color,
                  }}
                >
                  <CloudFog size={20} />
                </span>
                <div>
                  <div className="form-label-caps mb-0">
                    Outside Air Quality · {snapshot.location.name} ·{' '}
                    <span className="text-sky">
                      {formatLocalSlotIst(current.time)}
                    </span>
                  </div>
                  <h2 className="h3 mb-0">
                    Air Today is{' '}
                    <span style={{ color: current.category.color }}>
                      {current.category.band}
                    </span>
                  </h2>
                  <div className="mono text-body-secondary" style={{ fontSize: '0.7rem' }}>
                    {snapshot.source === 'open-meteo'
                      ? 'Live Copernicus Telemetry'
                      : 'Stored/Fallback Snapshot'}{' '}
                    · Synced {formatUtcToIst(snapshot.fetchedAt)}
                  </div>
                </div>
              </div>

              <span
                className="badge rounded-pill py-2 px-3 fw-bold"
                style={{
                  backgroundColor: current.category.bgTint,
                  color: current.category.color,
                  border: `1.5px solid ${current.category.color}55`,
                  fontSize: '0.82rem',
                }}
              >
                AQI {current.category.aqi} / 500
              </span>
            </div>

            {/* 5-Color Traffic Light Meter so normal people immediately see danger level */}
            <div className="mt-3">
              <div className="d-flex justify-content-between small fw-semibold text-body-secondary mb-1">
                <span>🟢 Clean</span>
                <span>🟡 Fair</span>
                <span>🟠 Risky</span>
                <span>🔴 Bad</span>
                <span>🟣 Danger</span>
              </div>
              <div className="position-relative">
                <div className="aqi-scale-bar">
                  <div style={{ background: '#16a34a' }} />
                  <div style={{ background: '#eab308' }} />
                  <div style={{ background: '#ea580c' }} />
                  <div style={{ background: '#dc2626' }} />
                  <div style={{ background: '#7e22ce' }} />
                </div>
                <div
                  title={`Current AQI ${current.category.aqi}`}
                  style={{
                    position: 'absolute',
                    top: -4,
                    left: `calc(${aqiPercent}% - 8px)`,
                    width: 16,
                    height: 16,
                    borderRadius: '50%',
                    background: '#181a1d',
                    border: '3px solid #ffffff',
                    boxShadow: '0 2px 5px rgba(0,0,0,0.35)',
                  }}
                />
              </div>
            </div>

            {/* 4 Easy-to-Read Colored Stat Tiles */}
            <div className="row g-2 mt-3">
              <div className="col-6 col-md-3">
                <div className="p-2 px-3 rounded-3 bg-crimson-soft h-100">
                  <div className="d-flex align-items-center gap-1 fw-bold text-crimson small">
                    <Cigarette size={14} /> Tiny Smoke Dust
                  </div>
                  <div className="mono fw-bold fs-4 text-crimson mt-1">
                    {current.pm25}
                    <span className="small fw-normal ms-1">µg</span>
                  </div>
                  <div className="small text-body-secondary" style={{ fontSize: '0.73rem' }}>
                    ≈ {(current.pm25 / 22).toFixed(1)} cig/day outside
                  </div>
                </div>
              </div>

              <div className="col-6 col-md-3">
                <div className="p-2 px-3 rounded-3 bg-sky-soft h-100">
                  <div className="d-flex align-items-center gap-1 fw-bold text-sky small">
                    <Layers size={14} /> Sky Air Lid
                  </div>
                  <div className="mono fw-bold fs-4 text-sky mt-1">
                    {current.boundaryLayerM}
                    <span className="small fw-normal ms-1">m</span>
                  </div>
                  <span
                    className={`badge rounded-pill ${inversionBadge.cls}`}
                    style={{ fontSize: '0.67rem' }}
                  >
                    {inversionBadge.label}
                  </span>
                </div>
              </div>

              <div className="col-6 col-md-3">
                <div className="p-2 px-3 rounded-3 bg-teal-soft h-100">
                  <div className="d-flex align-items-center gap-1 fw-bold text-teal small">
                    <Wind size={14} /> Breeze &amp; Temp
                  </div>
                  <div className="mono fw-bold fs-4 text-teal mt-1">
                    {current.windSpeedKmh}
                    <span className="small fw-normal ms-1">km/h</span>
                  </div>
                  <div className="mono small text-body-secondary" style={{ fontSize: '0.73rem' }}>
                    <Thermometer size={11} /> {current.temperatureC}°C · {current.humidityPct}%
                  </div>
                </div>
              </div>

              <div className="col-6 col-md-3">
                <div className="p-2 px-3 rounded-3 bg-ochre-soft h-100">
                  <div className="d-flex align-items-center gap-1 fw-bold text-ochre small">
                    <Car size={14} /> Pollution Mix
                  </div>
                  <div className="d-grid gap-1 mt-1" style={{ fontSize: '0.72rem' }}>
                    <div className="d-flex justify-content-between align-items-center">
                      <span>Exhaust:</span>
                      <span className={`badge ${no2Badge.cls}`}>{no2Badge.label}</span>
                    </div>
                    <div className="d-flex justify-content-between align-items-center">
                      <span>Road Dust:</span>
                      <span className={`badge ${pm10Badge.cls}`}>{pm10Badge.label}</span>
                    </div>
                    <div className="d-flex justify-content-between align-items-center">
                      <span>Smoke Gas:</span>
                      <span className={`badge ${coBadge.cls}`}>{coBadge.label}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Plain-Language Source Diagnosis */}
            <div className="mt-3 p-3 rounded-3 border bg-violet-soft">
              <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                <span className="fw-bold d-inline-flex align-items-center gap-2 small text-violet">
                  <FlaskConical size={16} />
                  What’s In The Air: {fingerprint.label}
                </span>
                <span className="badge rounded-pill bg-white text-violet border mono">
                  Smoke vs Dust Ratio: {fingerprint.pm25ToPm10Ratio}
                </span>
              </div>
              <p className="mb-0 mt-1 small text-body">
                {fingerprint.bestCountermeasure}
              </p>
            </div>

            <div className="mt-2 p-2 px-3 rounded-3 bg-muted-warm small text-body-secondary d-flex align-items-start gap-2">
              <Flame size={16} className="text-terracotta flex-shrink-0 mt-1" />
              <div>
                <strong className="text-body">Plain Advice: </strong>
                {current.category.advisory}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right: Your Home Protection Score & Window Verdict */}
      <div className="col-12 col-xl-5">
        <div
          className="card h-100"
          style={{ borderTop: '5px solid var(--accent-pine)' }}
        >
          <div className="card-body p-3 p-md-4 d-flex flex-column justify-content-between gap-3">
            <div>
              <div className="d-flex align-items-center gap-2 mb-2">
                <span className="icon-tile bg-pine-soft text-pine">
                  <Home size={19} />
                </span>
                <div>
                  <div className="form-label-caps mb-0">Inside Your Home</div>
                  <h3 className="h4 mb-0">How Clean Is Your Indoor Air?</h3>
                </div>
              </div>

              <div className="row g-2 mt-1">
                <div className="col-6">
                  <div className="p-3 rounded-3 border bg-terracotta-soft h-100">
                    <div className="form-label-caps text-terracotta mb-1">
                      Without Help
                    </div>
                    <div className="mono fw-bold fs-3 text-terracotta">
                      {audit.baselineIndoorPm25}
                      <span className="fs-6 fw-normal ms-1">µg</span>
                    </div>
                    <div className="small text-body-secondary">
                      🚬 ≈ {audit.cigarettesPerDayBaselineIndoor} cig/day
                    </div>
                  </div>
                </div>

                <div className="col-6">
                  <div
                    className="p-3 rounded-3 bg-pine-soft h-100"
                    style={{ border: '1.5px solid var(--accent-pine)' }}
                  >
                    <div className="form-label-caps text-pine mb-1">
                      With Your Plan
                    </div>
                    <div className="mono fw-bold fs-3 text-pine">
                      {audit.effectiveIndoorPm25}
                      <span className="fs-6 fw-normal ms-1">µg</span>
                    </div>
                    <div className="small fw-semibold text-pine">
                      ✅ ≈ {audit.cigarettesPerDayMitigatedIndoor} cig/day
                    </div>
                  </div>
                </div>
              </div>

              {audit.lungDose && (
                <div className="mt-2 p-3 rounded-3 border bg-sky-soft d-flex justify-content-between align-items-center flex-wrap gap-2">
                  <div className="d-flex align-items-center gap-2">
                    <span className="icon-tile bg-white text-sky">
                      <HeartPulse size={18} />
                    </span>
                    <div>
                      <div className="form-label-caps text-sky mb-0">
                        Daily Dust Breathed Into Lungs
                      </div>
                      <div className="small text-body">
                        Drops from{' '}
                        <strong className="mono">{audit.lungDose.baselineTotalUgDay} µg</strong>{' '}
                        to{' '}
                        <strong className="mono text-pine">
                          {audit.lungDose.mitigatedTotalUgDay} µg/day
                        </strong>
                      </div>
                    </div>
                  </div>
                  <span className="badge rounded-pill text-bg-success mono py-2 px-3">
                    -{audit.lungDose.doseReductionPct}% Saved
                  </span>
                </div>
              )}
            </div>

            <div className={`p-3 rounded-3 border ${windowBoxClass}`}>
              <div className="d-flex align-items-center gap-2 fw-bold small">
                {bestWindow?.rating === 'avoid' ? (
                  <ShieldAlert size={18} className="text-crimson" />
                ) : (
                  <DoorOpen size={18} className="text-pine" />
                )}
                <span>
                  🪟 Best Time to Open Windows:{' '}
                  {bestWindow
                    ? `${bestWindow.startLabel} – ${bestWindow.endLabel}`
                    : 'Keep Closed Today'}
                </span>
              </div>
              <p className="mb-0 mt-1 small text-body">
                {bestWindow?.summary ??
                  'Keep windows closed and run indoor air filtration.'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
