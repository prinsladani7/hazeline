import React from 'react';
import { Wind, Layers, Thermometer, ShieldAlert, FlaskConical } from 'lucide-react';
import type { AirQualitySnapshot, ExposureAudit } from '@shared/types';
import { classifySourceFingerprint } from '@shared/aqi';

interface ObservatoryHeroProps {
  snapshot: AirQualitySnapshot;
  audit: ExposureAudit;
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
      ? {
          label: 'Thermal Inversion Trap',
          cls: 'bg-terracotta-soft text-terracotta',
        }
      : current.inversionRisk === 'moderate'
        ? {
            label: 'Shallow Mixing Layer',
            cls: 'bg-ochre-soft text-ochre',
          }
        : {
            label: 'Active Dispersion',
            cls: 'bg-pine-soft text-pine',
          };

  const windowBoxClass =
    bestWindow?.rating === 'optimal'
      ? 'bg-pine-soft'
      : bestWindow?.rating === 'brief'
        ? 'bg-ochre-soft'
        : 'bg-terracotta-soft';

  return (
    <section className="row g-3 mt-1">
      {/* Left: Ambient Telemetry & Chemical Source Attribution */}
      <div className="col-12 col-xl-7">
        <div className="card h-100">
          <div className="card-body p-3 p-md-4">
            <div className="d-flex justify-content-between align-items-start flex-wrap gap-2">
              <div>
                <div
                  className="text-uppercase fw-bold text-body-secondary"
                  style={{ fontSize: '0.7rem', letterSpacing: '0.08em' }}
                >
                  Airshed Diagnostics ·{' '}
                  {snapshot.source === 'open-meteo'
                    ? 'Live Copernicus Telemetry'
                    : 'Offline Model Snapshot'}
                </div>
                <h2 className="h3 mt-1 mb-0">
                  {snapshot.location.name} Smog &amp; Source Fingerprint
                </h2>
              </div>

              <span
                className="badge rounded-pill py-2 px-3 fw-semibold"
                style={{
                  backgroundColor: current.category.bgTint,
                  color: current.category.color,
                  border: `1px solid ${current.category.color}33`,
                  fontSize: '0.76rem',
                }}
              >
                US EPA AQI {current.category.aqi} · {current.category.band}
              </span>
            </div>

            <div className="row g-3 mt-2 pt-3 border-top">
              <div className="col-6 col-md-3">
                <div className="form-label-caps mb-1">Outdoor PM₂.₅</div>
                <div
                  className="mono fw-bold"
                  style={{ fontSize: '1.65rem', color: current.category.color }}
                >
                  {current.pm25}
                  <span className="fs-6 fw-normal text-body-secondary ms-1">
                    µg/m³
                  </span>
                </div>
                <div className="small text-body-secondary">
                  {(current.pm25 / 15).toFixed(1)}× WHO 24h limit
                </div>
              </div>

              <div className="col-6 col-md-3">
                <div className="form-label-caps mb-1">Mixing Lid (PBL)</div>
                <div className="mono fw-bold" style={{ fontSize: '1.45rem' }}>
                  {current.boundaryLayerM}
                  <span className="fs-6 fw-normal text-body-secondary ms-1">m</span>
                </div>
                <span
                  className={`badge rounded-pill mt-1 d-inline-flex align-items-center gap-1 ${inversionBadge.cls}`}
                  style={{ fontSize: '0.68rem' }}
                >
                  <Layers size={11} />
                  {inversionBadge.label}
                </span>
              </div>

              <div className="col-6 col-md-3">
                <div className="form-label-caps mb-1">Wind &amp; Temp</div>
                <div className="mono fw-bold" style={{ fontSize: '1.35rem' }}>
                  {current.windSpeedKmh}
                  <span className="fs-6 fw-normal text-body-secondary ms-1">
                    km/h
                  </span>
                </div>
                <div className="mono small text-body-secondary d-flex align-items-center gap-1 mt-1">
                  <Thermometer size={12} /> {current.temperatureC}°C ·{' '}
                  {current.humidityPct}% RH
                </div>
              </div>

              <div className="col-6 col-md-3">
                <div className="form-label-caps mb-1">Tracers (NO₂ / CO)</div>
                <div className="mono fw-semibold small mt-1">
                  NO₂ {current.no2} µg/m³
                </div>
                <div className="mono small text-body-secondary">
                  PM₁₀ {current.pm10} µg/m³
                </div>
                <div className="mono small text-body-secondary">
                  CO {current.co} µg/m³
                </div>
              </div>
            </div>

            <div className="mt-3 p-3 rounded-3 border bg-paper-soft">
              <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                <span className="fw-bold d-inline-flex align-items-center gap-2 small">
                  <FlaskConical size={15} className="text-terracotta" />
                  Likely Smog Regime: {fingerprint.label}
                </span>
                <span className="mono badge text-bg-light border">
                  PM₂.₅/PM₁₀ = {fingerprint.pm25ToPm10Ratio}
                </span>
              </div>
              <p className="mb-0 mt-1 small text-body-secondary">
                {fingerprint.explanation}{' '}
                <strong className="text-body">{fingerprint.bestCountermeasure}</strong>
              </p>
            </div>

            <div className="mt-2 p-2 px-3 rounded-3 bg-muted-warm small text-body-secondary">
              <strong className="text-body">Health Advisory: </strong>
              {current.category.advisory} {snapshot.inversionSummary}
            </div>
          </div>
        </div>
      </div>

      {/* Right: Indoor Exposure vs Outdoor + Daily Lung Dose + Ventilation Forecast */}
      <div className="col-12 col-xl-5">
        <div className="card h-100">
          <div className="card-body p-3 p-md-4 d-flex flex-column justify-content-between gap-3">
            <div>
              <div
                className="text-uppercase fw-bold text-body-secondary"
                style={{ fontSize: '0.7rem', letterSpacing: '0.08em' }}
              >
                Indoor Breathing Zone vs. Street Air
              </div>

              <div className="row g-2 mt-2">
                <div className="col-6">
                  <div className="p-3 rounded-3 border bg-paper-soft h-100">
                    <div className="form-label-caps mb-1">Unmitigated</div>
                    <div className="mono fw-bold" style={{ fontSize: '1.5rem' }}>
                      {audit.baselineIndoorPm25}
                      <span className="fs-6 fw-normal ms-1">µg/m³</span>
                    </div>
                    <div className="small text-body-secondary">
                      ≈ {audit.cigarettesPerDayBaselineIndoor} cig/day eq.
                    </div>
                  </div>
                </div>

                <div className="col-6">
                  <div
                    className="p-3 rounded-3 bg-pine-soft h-100"
                    style={{ border: '1px solid var(--accent-pine)' }}
                  >
                    <div className="form-label-caps text-pine mb-1">
                      With Choices
                    </div>
                    <div
                      className="mono fw-bold text-pine"
                      style={{ fontSize: '1.5rem' }}
                    >
                      {audit.effectiveIndoorPm25}
                      <span className="fs-6 fw-normal ms-1">µg/m³</span>
                    </div>
                    <div className="small fw-semibold text-pine">
                      ≈ {audit.cigarettesPerDayMitigatedIndoor} cig/day · I/O{' '}
                      {audit.ioRatio}
                    </div>
                  </div>
                </div>
              </div>

              {audit.lungDose && (
                <div className="mt-2 p-2 px-3 rounded-3 border d-flex justify-content-between align-items-center flex-wrap gap-2">
                  <div>
                    <div className="form-label-caps mb-0">
                      24h Inhaled Lung Dose
                    </div>
                    <div className="small text-body-secondary">
                      <span className="mono">{audit.lungDose.baselineTotalUgDay} µg</span>{' '}
                      →{' '}
                      <strong className="mono text-pine">
                        {audit.lungDose.mitigatedTotalUgDay} µg/day
                      </strong>
                    </div>
                  </div>
                  <span className="badge rounded-pill mono bg-pine-soft text-pine py-2 px-3">
                    -{audit.lungDose.doseReductionPct}% burden
                  </span>
                </div>
              )}
            </div>

            <div className={`p-3 rounded-3 border ${windowBoxClass}`}>
              <div className="d-flex align-items-center gap-2 fw-bold small">
                {bestWindow?.rating === 'avoid' ? (
                  <ShieldAlert size={16} className="text-terracotta" />
                ) : (
                  <Wind size={16} className="text-pine" />
                )}
                Window Ventilation Forecast:{' '}
                {bestWindow
                  ? `${bestWindow.startLabel} – ${bestWindow.endLabel}`
                  : 'Keep Sealed'}
              </div>
              <p className="mb-0 mt-1 small text-body-secondary">
                {bestWindow?.summary ??
                  'Keep exterior windows sealed and rely on indoor particle filtration.'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
