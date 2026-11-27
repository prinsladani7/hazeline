import React, { useMemo } from 'react';
import {
  Cloud,
  CloudFog,
  CloudRain,
  Moon,
  RotateCcw,
  Sun,
  Wind,
} from 'lucide-react';
import type { AirQualitySnapshot, DailyWeatherPoint, HourlyPoint } from '@shared/types';
import { formatTemp, type TimeOfDayPhase } from '../utils/skyTheme';
import { useElementWidth } from '../hooks/useTiming';

interface HourlyCurveWidgetProps {
  snapshot: AirQualitySnapshot;
  todayForecast?: DailyWeatherPoint;
  phase: TimeOfDayPhase;
  tempUnit: 'C' | 'F';
  hourlyInterval: '1h' | '3h';
  selectedPreviewHour: HourlyPoint | null;
  onSelectPreviewHour: (hour: HourlyPoint | null) => void;
  onClickPmBadge: () => void;
}

function getConditionText(
  point: HourlyPoint,
  phase: TimeOfDayPhase,
  todayForecast?: DailyWeatherPoint,
): string {
  if ((point.rainMm ?? 0) >= 0.4 || (!point.rainMm && todayForecast?.weatherIcon === 'rain')) {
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
  if ((slot.rainMm ?? 0) >= 0.4) {
    return <CloudRain size={17} className="text-sky" />;
  }
  if (slot.pm25 >= 120 && clouds >= 40) {
    return <CloudFog size={17} className="text-ochre" />;
  }
  if (clouds >= 65) {
    return <Cloud size={17} className="text-sky" />;
  }
  if (clouds >= 25) {
    return isNightHour ? (
      <span className="position-relative d-inline-flex align-items-center">
        <Cloud size={16} className="text-white opacity-90" />
        <Moon size={10} className="text-ochre ms-n1" />
      </span>
    ) : (
      <span className="position-relative d-inline-flex align-items-center">
        <Cloud size={16} />
        <Sun size={10} className="text-ochre ms-n1" />
      </span>
    );
  }
  return isNightHour ? (
    <Moon size={16} className="text-ochre" />
  ) : (
    <Sun size={16} className="text-ochre" />
  );
}

export const HourlyCurveWidget: React.FC<HourlyCurveWidgetProps> = ({
  snapshot,
  todayForecast,
  phase,
  tempUnit,
  hourlyInterval,
  selectedPreviewHour,
  onSelectPreviewHour,
  onClickPmBadge,
}) => {
  const [chartWrapRef, measuredWidth] = useElementWidth<HTMLDivElement>(680);
  const isCompactViewport = measuredWidth < 480;

  const nowHourlyIdx = Math.max(
    0,
    Math.min(snapshot.hourly.length - 1, snapshot.currentHourIndex ?? 0),
  );
  const nowPoint = snapshot.hourly[nowHourlyIdx] ?? snapshot.current;

  // Build full 24h span (-12h previous -> Now -> +12h next)
  const curveSlots = useMemo(() => {
    if (hourlyInterval === '3h') {
      const sampled = snapshot.hourly.filter(
        (_, i) => Math.abs(i - nowHourlyIdx) % 3 === 0,
      );
      return sampled.length >= 4 ? sampled : snapshot.hourly;
    }
    return snapshot.hourly;
  }, [snapshot.hourly, hourlyInterval, nowHourlyIdx]);

  const activeTime = selectedPreviewHour?.time ?? nowPoint.time;
  const selectedIdx = Math.max(
    0,
    curveSlots.findIndex((s) => s.time === activeTime),
  );
  const activeSlot = selectedPreviewHour ?? curveSlots[selectedIdx] ?? nowPoint;
  const isPreviewingPastOrFuture = Boolean(
    selectedPreviewHour && selectedPreviewHour.time !== nowPoint.time,
  );

  const heroTemp = formatTemp(activeSlot.temperatureC, tempUnit);
  const feelsLikeTemp = formatTemp(
    activeSlot.apparentTempC ?? activeSlot.temperatureC,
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
  const conditionText = getConditionText(activeSlot, phase, todayForecast);

  const svgW = Math.max(280, measuredWidth);
  const svgH = isCompactViewport ? 116 : 132;
  const padX = Math.max(22, Math.round(svgW * 0.055));
  const padTop = 32;
  const padBottom = 20;

  const temps = curveSlots.map((s) => formatTemp(s.temperatureC, tempUnit));
  const tMin = Math.min(...temps) - 2;
  const tMax = Math.max(...temps) + 2;
  const tSpan = Math.max(4, tMax - tMin);

  const nowIndexInCurve = curveSlots.findIndex((s) => s.time === nowPoint.time);

  const points = curveSlots.map((slot, i) => {
    const x =
      curveSlots.length <= 1
        ? svgW / 2
        : padX + (i / (curveSlots.length - 1)) * (svgW - padX * 2);
    const val = formatTemp(slot.temperatureC, tempUnit);
    const y = padTop + (1 - (val - tMin) / tSpan) * (svgH - padTop - padBottom);
    const hrNum = Number.parseInt(slot.time.slice(11, 13), 10) || 0;
    const isNowSlot = slot.time === nowPoint.time;
    const label = isNowSlot ? 'Now' : slot.time.slice(11, 16);
    return { x, y, val, label, hrNum, isNowSlot, slot };
  });

  // Choose evenly spaced label ticks (always keeping Now + first/last within 24h)
  const tickIndices = useMemo(() => {
    const n = points.length;
    if (n <= 9) return points.map((_, idx) => idx);
    const step = isCompactViewport ? 6 : 4;
    const set = new Set<number>([0, n - 1]);
    if (nowIndexInCurve >= 0) set.add(nowIndexInCurve);
    for (let i = 0; i < n; i += step) {
      // Avoid crowding immediately next to Now tick
      if (nowIndexInCurve < 0 || Math.abs(i - nowIndexInCurve) >= Math.ceil(step / 2)) {
        set.add(i);
      }
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [points, isCompactViewport, nowIndexInCurve]);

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
  const sliceW = points.length > 1 ? (svgW - padX * 2) / (points.length - 1) : svgW;

  return (
    <section className="pt-2 pb-3">
      {/* Top PM2.5 Quick Pill & Preview Reset */}
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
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
          <span className="mono fw-bold">{Math.round(activeSlot.pm25)}</span>
        </button>

        <div className="d-flex align-items-center gap-2">
          {isPreviewingPastOrFuture && (
            <button
              type="button"
              onClick={() => onSelectPreviewHour(null)}
              className="wx-pm-pill text-warning border-warning"
              title="Reset background sky and readout back to live current time"
            >
              <RotateCcw size={12} />
              <span className="small">Back to Now</span>
            </button>
          )}
          <span className="wx-pm-pill" style={{ cursor: 'default' }}>
            <Wind size={13} />
            <span className="small">{activeSlot.windSpeedKmh} km/h</span>
          </span>
        </div>
      </div>

      {/* Centered Temperature & Condition Hero reflecting live OR clicked hour */}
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
          <span>{heroTemp}</span>
          <span
            className="fw-light opacity-75"
            style={{ fontSize: '1.85rem', marginTop: '0.5rem', marginLeft: '0.15rem' }}
          >
            {unitLabel}
          </span>
        </div>
        <div className="small opacity-75 mt-1">
          {activeSlot.time === nowPoint.time ? 'Now · ' : 'Sky Preview · '}
          {activeSlot.time.slice(11, 16)} IST · Clouds {activeSlot.cloudCoverPct ?? 25}% · PM2.5{' '}
          {Math.round(activeSlot.pm25)} µg/m³
        </div>
      </div>

      {/* Interactive 24-Hour (-12h Past to +12h Next) Temperature Gradient Curve */}
      <div className="wx-glass-card p-3 p-md-4">
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2 small opacity-75">
          <span>◀ Past 12 Hours</span>
          <span className="fw-semibold">Tap any hour dot to preview sky &amp; weather</span>
          <span>Next 12 Hours ▶</span>
        </div>

        <div ref={chartWrapRef} className="position-relative w-100">
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="w-100"
            style={{ height: 'auto', display: 'block' }}
            role="img"
            aria-label="24-hour temperature forecast curve (12 hours previous and 12 hours next)"
          >
            <defs>
              <linearGradient id="wxCurveGrad" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#60a5fa" />
                <stop offset="50%" stopColor="#fbbf24" />
                <stop offset="100%" stopColor="#4ade80" />
              </linearGradient>
            </defs>

            {/* Subtle Now divider */}
            {nowIndexInCurve >= 0 && points[nowIndexInCurve] && (
              <line
                x1={points[nowIndexInCurve]!.x}
                y1={8}
                x2={points[nowIndexInCurve]!.x}
                y2={svgH}
                stroke="currentColor"
                strokeOpacity={0.18}
                strokeDasharray="2 3"
              />
            )}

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
                  strokeOpacity={0.35}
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

            {/* Interactive point dots & wide hit regions across all 24h */}
            {points.map((pt, i) => {
              const isActive = i === selectedIdx;
              const isTick = tickIndices.includes(i);
              return (
                <g
                  key={pt.slot.time}
                  style={{ cursor: 'pointer' }}
                  onClick={() =>
                    onSelectPreviewHour(pt.isNowSlot ? null : pt.slot)
                  }
                >
                  <rect
                    x={pt.x - sliceW / 2}
                    y={0}
                    width={sliceW}
                    height={svgH}
                    fill="transparent"
                  />
                  {isActive ? (
                    <>
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={14}
                        fill="#0f172a"
                        stroke="#fbbf24"
                        strokeWidth={2.5}
                      />
                      <text
                        x={pt.x}
                        y={pt.y + 4}
                        textAnchor="middle"
                        fill="#ffffff"
                        fontSize="11"
                        fontWeight="700"
                        fontFamily="var(--font-mono)"
                      >
                        {pt.val}°
                      </text>
                    </>
                  ) : (
                    <>
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isTick ? 3.5 : 2.2}
                        fill={pt.isNowSlot ? '#fbbf24' : '#ffffff'}
                        fillOpacity={isTick ? 0.9 : 0.45}
                      />
                      {isTick && (
                        <text
                          x={pt.x}
                          y={pt.y - 10}
                          textAnchor="middle"
                          fill="currentColor"
                          fillOpacity={0.78}
                          fontSize="10.5"
                          fontFamily="var(--font-mono)"
                        >
                          {pt.val}°
                        </text>
                      )}
                    </>
                  )}
                </g>
              );
            })}
          </svg>

          {/* Bottom Icons & Hourly Time Row across evenly spaced ticks */}
          <div
            className="d-grid text-center pt-1"
            style={{
              gridTemplateColumns: `repeat(${tickIndices.length}, minmax(0, 1fr))`,
            }}
          >
            {tickIndices.map((idx) => {
              const pt = points[idx]!;
              const active = pt.slot.time === activeSlot.time;
              return (
                <button
                  key={pt.slot.time}
                  type="button"
                  onClick={() =>
                    onSelectPreviewHour(pt.isNowSlot ? null : pt.slot)
                  }
                  className={`btn btn-link text-decoration-none p-1 d-flex flex-column align-items-center gap-1 ${
                    active ? 'opacity-100 fw-bold' : 'opacity-75'
                  }`}
                  style={{ color: 'inherit' }}
                >
                  {renderSlotIcon(pt.slot, pt.hrNum)}
                  <span
                    className={`mono ${pt.isNowSlot ? 'text-warning fw-bold' : ''}`}
                    style={{ fontSize: isCompactViewport ? '0.67rem' : '0.76rem' }}
                  >
                    {pt.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
