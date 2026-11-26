import React from 'react';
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

export const InversionChart: React.FC<InversionChartProps> = ({
  hourly,
  exposureCurve,
  ventilationWindows,
}) => {
  const data = hourly.slice(0, 24);
  if (data.length === 0) return null;

  const width = 760;
  const height = 250;
  const padL = 46;
  const padR = 46;
  const padT = 22;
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
    <div className="card" style={{ padding: 20, marginTop: 18 }}>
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
          <p style={{ margin: '2px 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>
            When mixing height (shaded slate) collapses below 250 m, urban exhaust traps at street level. Afternoon lift opens safer ventilation windows.
          </p>
        </div>

        <div
          style={{
            display: 'flex',
            gap: 14,
            fontSize: 12,
            fontWeight: 600,
            flexWrap: 'wrap',
          }}
        >
          <span style={{ color: 'var(--accent-terracotta)' }}>
            ━━ Outdoor PM2.5 (µg/m³)
          </span>
          <span style={{ color: 'var(--accent-pine)' }}>
            ━━ Your Indoor PM2.5
          </span>
          <span style={{ color: '#64748b' }}>
            ▮ Boundary Layer Height (m)
          </span>
        </div>
      </div>

      <div style={{ width: '100%', overflowX: 'auto' }}>
        <svg
          viewBox={`0 0 ${width} ${height}`}
          style={{ width: '100%', minWidth: 560, height: 'auto', display: 'block' }}
          role="img"
          aria-label="24-hour PM2.5 and thermal inversion boundary layer chart"
        >
          {/* Safe ventilation window highlight bands */}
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

          {/* Boundary layer shaded area */}
          <path d={pblArea} fill="rgba(100, 116, 139, 0.14)" />

          {/* Horizontal grid lines */}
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

          {/* WHO 15 ug/m3 reference line */}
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

          {/* Right Y-axis PBL labels */}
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

          {/* PM2.5 Curves */}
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

          {/* X-axis timestamps every 3 hours */}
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

