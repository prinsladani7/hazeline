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
          bg: 'var(--accent-terracotta-soft)',
          fg: 'var(--accent-terracotta)',
        }
      : current.inversionRisk === 'moderate'
        ? {
            label: 'Shallow Mixing Layer',
            bg: 'var(--accent-ochre-soft)',
            fg: 'var(--accent-ochre)',
          }
        : {
            label: 'Active Dispersion',
            bg: 'var(--accent-pine-soft)',
            fg: 'var(--accent-pine)',
          };

  return (
    <section className="observatory-hero">
      {/* Left: Ambient Telemetry + Chemical Source Attribution */}
      <div className="card" style={{ padding: 20 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: 12,
            flexWrap: 'wrap',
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
              Airshed Diagnostics ·{' '}
              {snapshot.source === 'open-meteo'
                ? 'Live Copernicus Telemetry'
                : 'Offline Model Snapshot'}
            </div>
            <h2 style={{ fontSize: 'clamp(22px, 2.4vw, 28px)', marginTop: 4 }}>
              {snapshot.location.name} Smog &amp; Source Fingerprint
            </h2>
          </div>

          <span
            className="pill"
            style={{
              backgroundColor: current.category.bgTint,
              color: current.category.color,
              border: `1px solid ${current.category.color}33`,
            }}
          >
            US EPA AQI {current.category.aqi} · {current.category.band}
          </span>
        </div>

        <div
          className="grid-4"
          style={{
            marginTop: 16,
            paddingTop: 14,
            borderTop: '1px solid var(--border-hairline)',
          }}
        >
          <div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>
              OUTDOOR PM₂.₅
            </div>
            <div
              className="mono"
              style={{ fontSize: 27, fontWeight: 600, color: current.category.color }}
            >
              {current.pm25}
              <span style={{ fontSize: 12, marginLeft: 4, color: 'var(--text-muted)' }}>
                µg/m³
              </span>
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
              {(current.pm25 / 15).toFixed(1)}× WHO 24h limit
            </div>
          </div>

          <div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>
              MIXING LID (PBL)
            </div>
            <div className="mono" style={{ fontSize: 23, fontWeight: 600, marginTop: 3 }}>
              {current.boundaryLayerM}
              <span style={{ fontSize: 12, marginLeft: 4, color: 'var(--text-muted)' }}>
                m
              </span>
            </div>
            <span
              className="pill"
              style={{
                background: inversionBadge.bg,
                color: inversionBadge.fg,
                marginTop: 4,
                fontSize: 11,
                padding: '2px 8px',
              }}
            >
              <Layers size={11} />
              {inversionBadge.label}
            </span>
          </div>

          <div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>
              WIND &amp; TEMP
            </div>
            <div className="mono" style={{ fontSize: 21, fontWeight: 600, marginTop: 4 }}>
              {current.windSpeedKmh}
              <span style={{ fontSize: 11.5, marginLeft: 3, color: 'var(--text-muted)' }}>
                km/h
              </span>
            </div>
            <div
              className="mono"
              style={{
                fontSize: 12,
                color: 'var(--text-secondary)',
                display: 'flex',
                alignItems: 'center',
                gap: 4,
                marginTop: 4,
              }}
            >
              <Thermometer size={12} /> {current.temperatureC}°C · {current.humidityPct}% RH
            </div>
          </div>

          <div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>
              TRACERS (NO₂ / CO)
            </div>
            <div className="mono" style={{ fontSize: 13.5, fontWeight: 600, marginTop: 6 }}>
              NO₂ {current.no2} µg/m³
            </div>
            <div className="mono" style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
              PM₁₀ {current.pm10} µg/m³
            </div>
            <div className="mono" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              CO {current.co} µg/m³
            </div>
          </div>
        </div>

        {/* Source Attribution Box — differentiates from generic weather/AQI widgets */}
        <div
          style={{
            marginTop: 14,
            padding: '11px 14px',
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--border-strong)',
            background: 'var(--bg-paper)',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 8,
            }}
          >
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                fontWeight: 700,
                fontSize: 13,
              }}
            >
              <FlaskConical size={15} color="var(--accent-terracotta)" />
              Likely Smog Regime: {fingerprint.label}
            </span>
            <span className="mono" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
              PM₂.₅/PM₁₀ = {fingerprint.pm25ToPm10Ratio}
            </span>
          </div>
          <p style={{ margin: '5px 0 0', fontSize: 12.5, color: 'var(--text-secondary)' }}>
            {fingerprint.explanation}{' '}
            <strong style={{ color: 'var(--text-primary)' }}>
              {fingerprint.bestCountermeasure}
            </strong>
          </p>
        </div>

        <div
          style={{
            marginTop: 10,
            padding: '10px 13px',
            borderRadius: 'var(--radius-md)',
            background: 'var(--bg-surface-muted)',
            fontSize: 13,
            color: 'var(--text-secondary)',
          }}
        >
          <strong style={{ color: 'var(--text-primary)' }}>Health Advisory: </strong>
          {current.category.advisory} {snapshot.inversionSummary}
        </div>
      </div>

      {/* Right: Indoor Exposure vs Outdoor + Daily Lung Dose Summary + Ventilation Verdict */}
      <div
        className="card"
        style={{
          padding: 20,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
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
            Indoor Breathing Zone vs. Street Air
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 12,
              marginTop: 12,
            }}
          >
            <div
              style={{
                padding: 12,
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-hairline)',
                background: 'var(--bg-paper)',
              }}
            >
              <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700 }}>
                UNMITIGATED INDOORS
              </div>
              <div className="mono" style={{ fontSize: 24, fontWeight: 600, marginTop: 4 }}>
                {audit.baselineIndoorPm25}
                <span style={{ fontSize: 11.5, marginLeft: 3 }}>µg/m³</span>
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                ≈ {audit.cigarettesPerDayBaselineIndoor} cig/day eq.
              </div>
            </div>

            <div
              style={{
                padding: 12,
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--accent-pine)',
                background: 'var(--accent-pine-soft)',
              }}
            >
              <div style={{ fontSize: 11, color: 'var(--accent-pine)', fontWeight: 700 }}>
                WITH YOUR CHOICES
              </div>
              <div
                className="mono"
                style={{
                  fontSize: 24,
                  fontWeight: 700,
                  color: 'var(--accent-pine)',
                  marginTop: 4,
                }}
              >
                {audit.effectiveIndoorPm25}
                <span style={{ fontSize: 11.5, marginLeft: 3 }}>µg/m³</span>
              </div>
              <div style={{ fontSize: 12, color: 'var(--accent-pine)', fontWeight: 600 }}>
                ≈ {audit.cigarettesPerDayMitigatedIndoor} cig/day · I/O {audit.ioRatio}
              </div>
            </div>
          </div>

          {audit.lungDose && (
            <div
              style={{
                marginTop: 12,
                padding: '10px 12px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-hairline)',
                background: 'var(--bg-surface)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 8,
                flexWrap: 'wrap',
              }}
            >
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>
                  24H INHALED LUNG DOSE
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                  Down from{' '}
                  <span className="mono">{audit.lungDose.baselineTotalUgDay} µg</span> to{' '}
                  <strong className="mono" style={{ color: 'var(--accent-pine)' }}>
                    {audit.lungDose.mitigatedTotalUgDay} µg/day
                  </strong>
                </div>
              </div>
              <span
                className="pill mono"
                style={{
                  background: 'var(--accent-pine-soft)',
                  color: 'var(--accent-pine)',
                }}
              >
                -{audit.lungDose.doseReductionPct}% burden
              </span>
            </div>
          )}
        </div>

        <div
          style={{
            padding: 13,
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--border-hairline)',
            background:
              bestWindow?.rating === 'optimal'
                ? 'var(--accent-pine-soft)'
                : bestWindow?.rating === 'brief'
                  ? 'var(--accent-ochre-soft)'
                  : 'var(--accent-terracotta-soft)',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 7,
              fontWeight: 700,
              fontSize: 13.5,
            }}
          >
            {bestWindow?.rating === 'avoid' ? (
              <ShieldAlert size={16} color="var(--accent-terracotta)" />
            ) : (
              <Wind size={16} color="var(--accent-pine)" />
            )}
            Window Ventilation Forecast:{' '}
            {bestWindow
              ? `${bestWindow.startLabel} – ${bestWindow.endLabel}`
              : 'Keep Sealed'}
          </div>
          <p style={{ margin: '5px 0 0', fontSize: 12.5, color: 'var(--text-secondary)' }}>
            {bestWindow?.summary ??
              'Keep exterior windows sealed and rely on indoor particle filtration.'}
          </p>
        </div>
      </div>
    </section>
  );
};
