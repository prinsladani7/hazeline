import React, { useState } from 'react';
import type { HourlyExposurePoint, HourlyPoint, VentilationWindow } from '@shared/types';

interface InversionChartProps {
  hourly: HourlyPoint[];
  exposureCurve: HourlyExposurePoint[];
  ventilationWindows: VentilationWindow[];
}

function shortHour(iso: string): string {
  const m = iso.match(/T(\d{2}):/);
  if (!m) return iso;
  const h = Number(m[1]);
  if (h === 0) return '12a';
  if (h === 12) return '12p';
  return h > 12 ? `${h - 12}p` : `${h}a`;
}

function fullHourLabel(iso: string): string {
  const m = iso.match(/T(\d{2}):(\d{2})/);
  if (!m) return iso;
  const h = Number(m[1]);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:00 ${suffix}`;
}

export const InversionChart: React.FC<InversionChartProps> = ({
  hourly,
  exposureCurve,
  ventilationWindows,
}) => {
  const data = hourly.slice(0, 24);
  const [selectedIdx, setSelectedIdx] = useState<number>(0);

  if (data.length === 0) return null;

  const activeIdx = Math.min(selectedIdx, data.length - 1);
  const activeHour = data[activeIdx]!;
  const activeIndoor = exposureCurve[activeIdx]?.mitigatedIndoorPm25 ?? activeHour.pm25;

  const width = 760;
  const height = 250;
  const padL = 44;
  const padR = 48;
  const padT = 20;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const maxPm = Math.max(
    45,
    ...data.map((d) => d.pm25),
    ...exposureCurve.map((e) => e.mitigatedIndoorPm25),
  );
  const maxPbl = Math.max(800, ...data.map((d) => d.boundaryLayerM));

  const xAt = (idx: number) =>
    padL + (data.length <= 1 ? 0 : (idx / (data.length - 1)) * plotW);
  const yPm = (val: number) => padT + plotH - (val / maxPm) * plotH;
  const yPbl = (val: number) => padT + plotH - (val / maxPbl) * plotH;

  const outdoorPath = data
    .map((d, i) => `${i === 0 ? 'M' : 'L'} ${xAt(i).toFixed(1)} ${yPm(d.pm25).toFixed(1)}`)
    .join(' ');

  const indoorPath = exposureCurve
    .slice(0, data.length)
    .map(
      (d, i) =>
        `${i === 0 ? 'M' : 'L'} ${xAt(i).toFixed(1)} ${yPm(d.mitigatedIndoorPm25).toFixed(1)}`,
    )
    .join(' ');

  const pblArea =
    data
      .map(
        (d, i) =>
          `${i === 0 ? 'M' : 'L'} ${xAt(i).toFixed(1)} ${yPbl(d.boundaryLayerM).toFixed(1)}`,
      )
      .join(' ') +
    ` L ${xAt(data.length - 1).toFixed(1)} ${(padT + plotH).toFixed(1)} L ${xAt(0).toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;

  const whoY = yPm(15);

  return (
    <div className="card" style={{ padding: 20 }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'baseline',
          flexWrap: 'wrap',
          gap: 10,
          marginBottom: 10,
        }}
      >
        <div>
          <h3 style={{ fontSize: 20 }}>
            24-Hour Smog &amp; Boundary-Layer Mixing Forecast
          </h3>
          <p style={{ margin: '2px 0 0', fontSize: 12.5, color: 'var(--text-secondary)' }}>
            Hover or tap any hour to inspect outdoor vs. indoor concentration and inversion height.
          </p>
        </div>

        <div
          style={{
            display: 'flex',
            gap: 12,
            fontSize: 12,
            fontWeight: 600,
            flexWrap: 'wrap',
          }}
        >
          <span style={{ color: 'var(--accent-terracotta)' }}>━━ Outdoor PM₂.₅</span>
          <span style={{ color: 'var(--accent-pine)' }}>━━ Your Indoor PM₂.₅</span>
          <span style={{ color: '#64748b' }}>▮ Mixing Height (m)</span>
        </div>
      </div>

      {/* Interactive Selected-Hour Inspection Bar */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 12,
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '8px 12px',
          borderRadius: 'var(--radius-sm)',
          background: 'var(--bg-paper)',
          border: '1px solid var(--border-hairline)',
          marginBottom: 10,
          fontSize: 12.5,
        }}
      >
        <strong className="mono">{fullHourLabel(activeHour.time)}</strong>
        <div className="mono" style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }}>
          <span style={{ color: 'var(--accent-terracotta)' }}>
            Street: {activeHour.pm25} µg/m³
          </span>
          <span style={{ color: 'var(--accent-pine)' }}>
            Indoors: {activeIndoor} µg/m³
          </span>
          <span>PBL: {activeHour.boundaryLayerM} m</span>
          <span>Wind: {activeHour.windSpeedKmh} km/h</span>
          <span style={{ textTransform: 'capitalize' }}>
            State: <strong>{activeHour.inversionRisk}</strong>
          </span>
        </div>
      </div>

      <div style={{ width: '100%', overflowX: 'auto' }}>
        <svg
          viewBox={`0 0 ${width} ${height}`}
          style={{ width: '100%', minWidth: 500, height: 'auto', display: 'block' }}
          role="img"
          aria-label="24-hour PM2.5 and thermal inversion boundary layer chart"
        >
          {ventilationWindows.map((win) => {
            const startIdx = data.findIndex((d) => d.time === win.startIso);
            const endIdx = data.findIndex((d) => d.time === win.endIso);
            if (startIdx < 0 || win.rating === 'avoid') return null;
            const x1 = xAt(startIdx) - 8;
            const x2 = xAt(endIdx >= startIdx ? endIdx : startIdx) + 8;
            return (
              <rect
                key={win.startIso}
                x={x1}
                y={padT}
                width={Math.max(16, x2 - x1)}
                height={plotH}
                fill={win.rating === 'optimal' ? '#1f6e4a1f' : '#a1620718'}
                rx={4}
              />
            );
          })}

          <path d={pblArea} fill="rgba(100, 116, 139, 0.14)" />

          {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
            const y = padT + plotH * (1 - frac);
            const val = Math.round(maxPm * frac);
            return (
              <g key={frac}>
                <line
                  x1={padL}
                  y1={y}
                  x2={padL + plotW}
                  y2={y}
                  stroke="#e7e1d5"
                  strokeDasharray={frac === 0 ? undefined : '3 3'}
                />
                <text
                  x={padL - 8}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="10.5"
                  fill="#6c727a"
                  fontFamily="var(--font-mono)"
                >
                  {val}
                </text>
              </g>
            );
          })}

          {whoY >= padT && whoY <= padT + plotH && (
            <g>
              <line
                x1={padL}
                y1={whoY}
                x2={padL + plotW}
                y2={whoY}
                stroke="#1f6e4a"
                strokeDasharray="4 4"
                strokeOpacity={0.6}
              />
              <text
                x={padL + 4}
                y={whoY - 4}
                fontSize="10"
                fill="#1f6e4a"
                fontWeight="600"
              >
                WHO 24h (15 µg/m³)
              </text>
            </g>
          )}

          {[0, 0.5, 1].map((frac) => {
            const y = padT + plotH * (1 - frac);
            const mVal = Math.round(maxPbl * frac);
            return (
              <text
                key={`pbl-${frac}`}
                x={padL + plotW + 6}
                y={y + 4}
                textAnchor="start"
                fontSize="10"
                fill="#64748b"
                fontFamily="var(--font-mono)"
              >
                {mVal}m
              </text>
            );
          })}

          <path
            d={outdoorPath}
            fill="none"
            stroke="#b44b24"
            strokeWidth={2.5}
            strokeLinejoin="round"
          />
          {indoorPath && (
            <path
              d={indoorPath}
              fill="none"
              stroke="#1f6e4a"
              strokeWidth={2.5}
              strokeLinejoin="round"
            />
          )}

          {/* Selected crosshair and hover/tap targets */}
          <line
            x1={xAt(activeIdx)}
            y1={padT}
            x2={xAt(activeIdx)}
            y2={padT + plotH}
            stroke="#181a1d"
            strokeOpacity={0.25}
            strokeDasharray="2 2"
          />
          <circle
            cx={xAt(activeIdx)}
            cy={yPm(activeHour.pm25)}
            r={4.5}
            fill="#b44b24"
            stroke="#fff"
            strokeWidth={1.5}
          />
          <circle
            cx={xAt(activeIdx)}
            cy={yPm(activeIndoor)}
            r={4.5}
            fill="#1f6e4a"
            stroke="#fff"
            strokeWidth={1.5}
          />

          {data.map((d, i) => {
            const sliceW = plotW / Math.max(1, data.length);
            return (
              <rect
                key={`hit-${d.time}`}
                x={xAt(i) - sliceW / 2}
                y={padT}
                width={sliceW}
                height={plotH}
                fill="transparent"
                style={{ cursor: 'pointer' }}
                onMouseEnter={() => setSelectedIdx(i)}
                onClick={() => setSelectedIdx(i)}
              />
            );
          })}

          {data.map((d, i) => {
            if (i % 3 !== 0 && i !== data.length - 1) return null;
            return (
              <text
                key={d.time}
                x={xAt(i)}
                y={height - 10}
                textAnchor="middle"
                fontSize="10.5"
                fill="#6c727a"
                fontFamily="var(--font-mono)"
              >
                {shortHour(d.time)}
              </text>
            );
          })}
        </svg>
      </div>
    </div>
  );
};
