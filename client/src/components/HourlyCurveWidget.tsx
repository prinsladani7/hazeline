import React, { useMemo, useState } from 'react';
import { Cloud, CloudFog, CloudRain, Moon, Sun, Wind } from 'lucide-react';
import type { AirQualitySnapshot, DailyWeatherPoint, HourlyPoint } from '@shared/types';
import { formatTemp, type TimeOfDayPhase } from '../utils/skyTheme';
import { useElementWidth } from '../hooks/useTiming';

interface HourlyCurveWidgetProps {
  snapshot: AirQualitySnapshot;
  todayForecast?: DailyWeatherPoint;
  phase: TimeOfDayPhase;
  tempUnit: 'C' | 'F';
  hourlyInterval: '1h' | '3h';
  onClickPmBadge: () => void;
}

function getConditionText(
  point: HourlyPoint,
  phase: TimeOfDayPhase,
  todayForecast?: DailyWeatherPoint,
): string {
  if (todayForecast?.weatherIcon === 'rain' || (todayForecast?.rainMm ?? 0) >= 1.5) {
    return 'Light rain showers';
  }
  const clouds = point.cloudCoverPct ?? 25;
  if (point.pm25 >= 110) return 'Heavy winter haze';
  if (clouds >= 70) return 'Overcast clouds';
  if (clouds >= 30) return 'Intermittent clouds';
  return phase === 'night' ? 'Clear starry night' : 'Mostly clear sky';
}

function renderSlotIcon(
  slot: HourlyPoint,
  hourNum: number,
): React.ReactNode {
  const isNightHour = hourNum >= 19 || hourNum < 6;
  const clouds = slot.cloudCoverPct ?? 25;
  if (slot.pm25 >= 120 && clouds >= 40) {
    return <CloudFog size={18} className="text-ochre" />;
  }
  if (clouds >= 65) {
    return <Cloud size={18} className="text-sky" />;
  }
  if (clouds >= 25) {
    return isNightHour ? (
      <span className="position-relative d-inline-flex align-items-center">
        <Cloud size={17} className="text-white opacity-90" />
        <Moon size={10} className="text-ochre ms-n1" />
      </span>
    ) : (
      <span className="position-relative d-inline-flex align-items-center">
        <Cloud size={17} />
        <Sun size={10} className="text-ochre ms-n1" />
      </span>
    );
  }
  return isNightHour ? (
    <Moon size={17} className="text-ochre" />
  ) : (
    <Sun size={17} className="text-ochre" />
  );
}

export const HourlyCurveWidget: React.FC<HourlyCurveWidgetProps> = ({
  snapshot,
  todayForecast,
  phase,
  tempUnit,
  hourlyInterval,
  onClickPmBadge,
}) => {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [chartWrapRef, measuredWidth] = useElementWidth<HTMLDivElement>(680);

  const isCompactViewport = measuredWidth < 460;

  const curveSlots = useMemo(() => {
    const step = hourlyInterval === '3h' ? 3 : 1;
    const maxSlots = isCompactViewport ? 6 : 8;
    const picked: HourlyPoint[] = [];
    for (let i = 0; i < snapshot.hourly.length && picked.length < maxSlots; i += step) {
      const pt = snapshot.hourly[i];
      if (pt) picked.push(pt);
    }
    return picked.length > 0 ? picked : snapshot.hourly.slice(0, maxSlots);
  }, [snapshot.hourly, hourlyInterval, isCompactViewport]);

  const activeSlot = curveSlots[selectedIdx] ?? snapshot.current;
  const currentTemp = formatTemp(snapshot.current.temperatureC, tempUnit);
  const feelsLikeTemp = formatTemp(
    snapshot.current.apparentTempC ?? snapshot.current.temperatureC,
    tempUnit,
  );
  const minTemp = formatTemp(
    todayForecast?.tempMinC ?? Math.min(...snapshot.hourly.map((h) => h.temperatureC)),
    tempUnit,
  );
  const maxTemp = formatTemp(
    todayForecast?.tempMaxC ?? Math.max(...snapshot.hourly.map((h) => h.temperatureC)),
    tempUnit,
  );
  const unitLabel = tempUnit === 'F' ? '°F' : '°c';
  const conditionText = getConditionText(snapshot.current, phase, todayForecast);

  // Build responsive fluid SVG coordinates sized directly to container width
  const svgW = Math.max(280, measuredWidth);
  const svgH = isCompactViewport ? 112 : 128;
  const padX = Math.max(24, Math.round(svgW * (isCompactViewport ? 0.08 : 0.068)));
  const padTop = 32;
  const padBottom = 20;

  const temps = curveSlots.map((s) => formatTemp(s.temperatureC, tempUnit));
  const tMin = Math.min(...temps) - 2;
  const tMax = Math.max(...temps) + 2;
  const tSpan = Math.max(4, tMax - tMin);

  const points = curveSlots.map((slot, i) => {
    const x =
      curveSlots.length <= 1
        ? svgW / 2
        : padX + (i / (curveSlots.length - 1)) * (svgW - padX * 2);
    const val = formatTemp(slot.temperatureC, tempUnit);
    const y = padTop + (1 - (val - tMin) / tSpan) * (svgH - padTop - padBottom);
    const hrNum = Number.parseInt(slot.time.slice(11, 13), 10) || 0;
    const label = i === 0 ? 'Now' : slot.time.slice(11, 16);
    return { x, y, val, label, hrNum, slot };
  });

  const smoothPath = useMemo(() => {
    if (points.length === 0) return '';
    if (points.length === 1) return `M ${points[0]!.x} ${points[0]!.y}`;
    let d = `M ${points[0]!.x.toFixed(1)} ${points[0]!.y.toFixed(1)}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i]!;
      const p1 = points[i + 1]!;
      const midX = (p0.x + p1.x) / 2;
      d += ` C ${midX.toFixed(1)} ${p0.y.toFixed(1)}, ${midX.toFixed(1)} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
    }
    return d;
  }, [points]);

  const activePt = points[selectedIdx] ?? points[0];

  return (
    <section className="pt-2 pb-3">
      {/* Top PM2.5 Quick Pill + Hero Central Readout */}
      <div className="d-flex justify-content-between align-items-start mb-2">
        <button
          type="button"
          onClick={onClickPmBadge}
          className="wx-pm-pill text-reset"
          title="Jump to Air Quality card"
        >
          <span
            className="badge rounded-pill"
            style={{
              backgroundColor: snapshot.current.category.color,
              color: '#ffffff',
              fontSize: '0.68rem',
            }}
          >
            PM2.5
          </span>
          <span className="mono fw-bold">{Math.round(snapshot.current.pm25)}</span>
        </button>

        <span className="wx-pm-pill" style={{ cursor: 'default' }}>
          <Wind size={13} />
          <span className="small">{snapshot.current.windSpeedKmh} km/h</span>
        </span>
      </div>

      {/* Centered Temperature & Condition Hero */}
      <div className="text-center my-3 my-md-4">
        <div className="fw-semibold opacity-90" style={{ fontSize: '1.15rem' }}>
          {conditionText}
        </div>
        <div className="small opacity-75 mt-1 mono">
          {minTemp} ~ {maxTemp}
          {tempUnit === 'F' ? '°F' : '°C'} &nbsp;·&nbsp; Feels like {feelsLikeTemp}
          {tempUnit === 'F' ? '°F' : '°C'}
        </div>
        <div className="wx-hero-temp mt-2 d-inline-flex align-items-start justify-content-center">
          <span>{currentTemp}</span>
          <span
            className="fw-light opacity-75"
            style={{ fontSize: '1.85rem', marginTop: '0.5rem', marginLeft: '0.15rem' }}
          >
            {unitLabel}
          </span>
        </div>
        <div className="small opacity-75 mt-1">
          {activeSlot.time.slice(11, 16)} IST · Wind {activeSlot.windSpeedKmh} km/h · PM2.5{' '}
          {Math.round(activeSlot.pm25)} µg/m³
        </div>
      </div>

      {/* Interactive Responsive Temperature Gradient Curve + Hourly Strip */}
      <div className="wx-glass-card p-3 p-md-4">
        <div ref={chartWrapRef} className="position-relative w-100">
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="w-100"
            style={{ height: 'auto', display: 'block' }}
            role="img"
            aria-label="24-hour temperature forecast curve"
          >
              <defs>
                <linearGradient id="wxCurveGrad" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#fbbf24" />
                  <stop offset="45%" stopColor="#86efac" />
                  <stop offset="100%" stopColor="#38bdf8" />
                </linearGradient>
              </defs>

              {activePt && (
                <>
                  <line
                    x1={0}
                    y1={activePt.y}
                    x2={svgW}
                    y2={activePt.y}
                    stroke="currentColor"
                    strokeOpacity={0.22}
                    strokeDasharray="3 4"
                  />
                  <line
                    x1={activePt.x}
                    y1={activePt.y}
                    x2={activePt.x}
                    y2={svgH}
                    stroke="currentColor"
                    strokeOpacity={0.3}
                    strokeDasharray="3 3"
                  />
                </>
              )}

              <path
                d={smoothPath}
                fill="none"
                stroke="url(#wxCurveGrad)"
                strokeWidth={3}
                strokeLinecap="round"
              />

              {points.map((pt, i) => {
                const isActive = i === selectedIdx;
                return (
                  <g
                    key={pt.slot.time}
                    style={{ cursor: 'pointer' }}
                    onClick={() => setSelectedIdx(i)}
                  >
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isActive ? 14 : 18}
                      fill={isActive ? '#0f172a' : 'transparent'}
                      stroke={isActive ? '#fbbf24' : 'transparent'}
                      strokeWidth={2.5}
                    />
                    {isActive ? (
                      <text
                        x={pt.x}
                        y={pt.y + 4}
                        textAnchor="middle"
                        fill="#ffffff"
                        fontSize="11.5"
                        fontWeight="700"
                        fontFamily="var(--font-mono)"
                      >
                        {pt.val}°
                      </text>
                    ) : (
                      <text
                        x={pt.x}
                        y={pt.y - 10}
                        textAnchor="middle"
                        fill="currentColor"
                        fillOpacity={0.72}
                        fontSize="11"
                        fontFamily="var(--font-mono)"
                      >
                        {pt.val}°
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>

            {/* Bottom Icons & Hourly Time Row */}
            <div
              className="d-grid text-center pt-1"
              style={{
                gridTemplateColumns: `repeat(${curveSlots.length}, minmax(0, 1fr))`,
              }}
            >
              {points.map((pt, i) => {
                const active = i === selectedIdx;
                return (
                  <button
                    key={pt.slot.time}
                    type="button"
                    onClick={() => setSelectedIdx(i)}
                    className={`btn btn-link text-decoration-none p-1 d-flex flex-column align-items-center gap-1 ${
                      active ? 'opacity-100 fw-bold' : 'opacity-75'
                    }`}
                    style={{ color: 'inherit' }}
                  >
                    {renderSlotIcon(pt.slot, pt.hrNum)}
                    <span
                      className="mono"
                      style={{ fontSize: isCompactViewport ? '0.68rem' : '0.78rem' }}
                    >
                      {pt.label}
                    </span>
                  </button>
                );
              })}
            </div>
        </div>

        <div className="d-none">
          <CloudRain size={12} />
        </div>
      </div>
    </section>
  );
};

