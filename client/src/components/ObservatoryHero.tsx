import React from 'react';
import { Wind, Layers, Thermometer, ShieldAlert } from 'lucide-react';
import type { AirQualitySnapshot, ExposureAudit } from '@shared/types';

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
      {/* Left: Outdoor Telemetry Bulletin */}
      <div className="card" style={{ padding: 22 }}>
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
              Ambient Station Telemetry ·{' '}
              {snapshot.source === 'open-meteo'
                ? 'Live Open-Meteo Copernicus'
                : 'Offline Model Snapshot'}
            </div>
            <h2 style={{ fontSize: 28, marginTop: 4 }}>
              {snapshot.location.name} Airshed Status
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
          style={{ marginTop: 18, paddingTop: 16, borderTop: '1px solid var(--border-hairline)' }}
        >
          <div>
            <div style={{ fontSize: 11.5, color: 'var(--text-muted)', fontWeight: 600 }}>
              OUTDOOR PM2.5
            </div>
            <div
              className="mono"
              style={{ fontSize: 28, fontWeight: 600, color: current.category.color }}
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
            <div style={{ fontSize: 11.5, color: 'var(--text-muted)', fontWeight: 600 }}>
              MIXING HEIGHT (PBL)
            </div>
            <div className="mono" style={{ fontSize: 24, fontWeight: 600, marginTop: 3 }}>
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
            <div style={{ fontSize: 11.5, color: 'var(--text-muted)', fontWeight: 600 }}>
              WIND &amp; TEMP
            </div>
            <div className="mono" style={{ fontSize: 22, fontWeight: 600, marginTop: 4 }}>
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
            <div style={{ fontSize: 11.5, color: 'var(--text-muted)', fontWeight: 600 }}>
              CO-POLLUTANTS
            </div>
            <div className="mono" style={{ fontSize: 14, fontWeight: 600, marginTop: 6 }}>
              NO₂ {current.no2} µg/m³
            </div>
            <div className="mono" style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              PM₁₀ {current.pm10} µg/m³
            </div>
            <div className="mono" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              O₃ {current.o3} µg/m³
            </div>
          </div>
        </div>

        <div
          style={{
            marginTop: 16,
            padding: '11px 14px',
            borderRadius: 'var(--radius-md)',
            background: 'var(--bg-surface-muted)',
            fontSize: 13.5,
            color: 'var(--text-secondary)',
          }}
        >
          <strong style={{ color: 'var(--text-primary)' }}>Health Advisory: </strong>
          {current.category.advisory} {snapshot.inversionSummary}
        </div>
      </div>

      {/* Right: Household Effective Dose & Ventilation Verdict */}
      <div className="card" style={{ padding: 22, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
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
            Your Indoor Breathing Zone vs. Street Air
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 14,
              marginTop: 14,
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
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)', fontWeight: 600 }}>
                UNMITIGATED INDOORS
              </div>
              <div className="mono" style={{ fontSize: 25, fontWeight: 600, marginTop: 4 }}>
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
              <div style={{ fontSize: 11.5, color: 'var(--accent-pine)', fontWeight: 700 }}>
                WITH YOUR ACTIVE CHOICES
              </div>
              <div
                className="mono"
                style={{
                  fontSize: 25,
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
        </div>

        <div
          style={{
            marginTop: 16,
            padding: 14,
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
          <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>
            {bestWindow?.summary ??
              'Keep exterior windows sealed and rely on indoor particle filtration.'}
          </p>
        </div>
      </div>
    </section>
  );
};

