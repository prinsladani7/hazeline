import React, { useState } from 'react';
import { Clock, ChevronDown, ChevronUp } from 'lucide-react';
import type { HourlyExposurePoint, HourlyPoint, VentilationWindow } from '@shared/types';
import { classifyPm25 } from '@shared/aqi';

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
  const [showAllHours, setShowAllHours] = useState<boolean>(true);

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
    <div className="card">
      <div className="card-body p-3 p-md-4">
        <div className="d-flex justify-content-between align-items-baseline flex-wrap gap-2 mb-2">
          <div>
            <h3 className="h4 mb-1">
              24-Hour Smog &amp; Boundary-Layer Mixing Forecast
            </h3>
            <p className="small text-body-secondary mb-0">
              Hover or tap any hour to inspect outdoor vs. indoor PM₂.₅ and inversion height.
            </p>
          </div>

          <div className="d-flex gap-3 small fw-semibold flex-wrap">
            <span className="text-terracotta">━━ Outdoor PM₂.₅</span>
            <span className="text-pine">━━ Your Indoor PM₂.₅</span>
            <span className="text-secondary">▮ Mixing Height (m)</span>
          </div>
        </div>

        <div className="d-flex flex-wrap gap-3 align-items-center justify-content-between p-2 px-3 rounded-2 bg-paper-soft border mb-3 small">
          <strong className="mono">{fullHourLabel(activeHour.time)}</strong>
          <div className="mono d-flex flex-wrap gap-3">
            <span className="text-terracotta">Street: {activeHour.pm25} µg/m³</span>
            <span className="text-pine">Indoors: {activeIndoor} µg/m³</span>
            <span>PBL: {activeHour.boundaryLayerM} m</span>
            <span>Wind: {activeHour.windSpeedKmh} km/h</span>
            <span className="text-capitalize">
              State: <strong>{activeHour.inversionRisk}</strong>
            </span>
          </div>
        </div>

        <div className="table-responsive">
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

        {/* Full 24-Hour Hour-by-Hour Breakdown Table */}
        <div className="mt-3 pt-3 border-top">
          <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
            <div className="d-flex align-items-center gap-2 fw-bold small">
              <Clock size={15} className="text-sky" />
              Every Hour Data (Next 24 Hours)
            </div>
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm rounded-pill py-1 px-3 d-inline-flex align-items-center gap-1"
              onClick={() => setShowAllHours((v) => !v)}
            >
              {showAllHours ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              {showAllHours ? 'Hide Hourly Table' : 'Show All 24 Hours'}
            </button>
          </div>

          {showAllHours && (
            <div className="table-responsive" style={{ maxHeight: 340 }}>
              <table className="table table-sm table-hover align-middle mb-0 small">
                <thead className="table-light sticky-top">
                  <tr>
                    <th>Hour</th>
                    <th>Street PM₂.₅</th>
                    <th>Your Home</th>
                    <th>Temp</th>
                    <th>Humidity</th>
                    <th>Wind</th>
                    <th>Air Lid</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data.map((h, i) => {
                    const cat = classifyPm25(h.pm25);
                    const indoorVal =
                      exposureCurve[i]?.mitigatedIndoorPm25 ?? h.pm25;
                    const isRowSelected = i === activeIdx;
                    return (
                      <tr
                        key={h.time}
                        onClick={() => setSelectedIdx(i)}
                        style={{
                          cursor: 'pointer',
                          backgroundColor: isRowSelected
                            ? 'var(--accent-sky-soft)'
                            : undefined,
                        }}
                      >
                        <td className="mono fw-semibold">{fullHourLabel(h.time)}</td>
                        <td className="mono fw-bold" style={{ color: cat.color }}>
                          {h.pm25} µg
                        </td>
                        <td className="mono fw-bold text-pine">{indoorVal} µg</td>
                        <td className="mono">{h.temperatureC}°C</td>
                        <td className="mono">{h.humidityPct}%</td>
                        <td className="mono">{h.windSpeedKmh} km/h</td>
                        <td className="mono">{h.boundaryLayerM} m</td>
                        <td>
                          <span
                            className="badge rounded-pill"
                            style={{
                              backgroundColor: cat.bgTint,
                              color: cat.color,
                              fontSize: '0.68rem',
                            }}
                          >
                            {cat.band}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
