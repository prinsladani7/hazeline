import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudFog,
  CloudRain,
  Sun,
  Wind,
} from 'lucide-react';
import type { DailyWeatherPoint, WeatherTimeline } from '@shared/types';
import { formatTemp } from '../utils/skyTheme';

interface DailyForecastCardProps {
  timeline: WeatherTimeline | null;
  tempUnit: 'C' | 'F';
  multiDayMode: 'list' | 'chart';
  onOpenFullTimeline: () => void;
}

function renderWeatherMiniIcon(icon: DailyWeatherPoint['weatherIcon']) {
  switch (icon) {
    case 'rain':
      return <CloudRain size={17} className="text-sky" />;
    case 'smog':
      return <CloudFog size={17} className="text-ochre" />;
    case 'cloud':
      return <Cloud size={17} className="text-white opacity-75" />;
    case 'wind':
      return <Wind size={17} className="text-pine" />;
    case 'sun':
    default:
      return <Sun size={17} className="text-ochre" />;
  }
}

export const DailyForecastCard: React.FC<DailyForecastCardProps> = ({
  timeline,
  tempUnit,
  multiDayMode,
  onOpenFullTimeline,
}) => {
  const [expanded, setExpanded] = useState(false);

  if (!timeline) {
    return (
      <div className="wx-glass-card p-4 placeholder-glow">
        <div className="placeholder col-12 rounded mb-2" style={{ height: 28 }} />
        <div className="placeholder col-10 rounded mb-2" style={{ height: 28 }} />
        <div className="placeholder col-11 rounded" style={{ height: 28 }} />
      </div>
    );
  }

  const yesterday = timeline.past7Days[timeline.past7Days.length - 1];
  const baseRows = [
    ...(yesterday ? [{ ...yesterday, displayRole: 'Yesterday' }] : []),
    ...timeline.next7Days.map((d, idx) => ({
      ...d,
      displayRole:
        idx === 0
          ? 'Today'
          : idx === 1
            ? 'Tomorrow'
            : d.label.split(',')[0] ?? d.label,
    })),
  ];

  const visibleRows = expanded ? baseRows : baseRows.slice(0, 8);
  const allMin = Math.min(...baseRows.map((r) => formatTemp(r.tempMinC, tempUnit)));
  const allMax = Math.max(...baseRows.map((r) => formatTemp(r.tempMaxC, tempUnit)));
  const rangeSpan = Math.max(4, allMax - allMin);

  return (
    <div className="wx-glass-card p-3 p-md-4">
      <div className="d-grid gap-2">
        {visibleRows.map((row) => {
          const mmdd = `${row.date.slice(5, 7)}/${row.date.slice(8, 10)}`;
          const tMin = formatTemp(row.tempMinC, tempUnit);
          const tMax = formatTemp(row.tempMaxC, tempUnit);
          const barLeft = ((tMin - allMin) / rangeSpan) * 100;
          const barWidth = Math.max(12, ((tMax - tMin) / rangeSpan) * 100);
          const isPast = !row.isToday && !row.isFuture;

          return (
            <div
              key={row.date}
              className={`d-flex align-items-center justify-content-between py-2 px-2 rounded-3 ${
                isPast ? 'opacity-50' : ''
              } ${row.isToday ? 'bg-muted-warm' : ''}`}
            >
              <div className="d-flex align-items-center gap-3" style={{ minWidth: 145 }}>
                <span className="mono small opacity-75" style={{ width: 46 }}>
                  {mmdd}
                </span>
                <span className="fw-semibold">{row.displayRole}</span>
              </div>

              <div className="d-flex align-items-center gap-2">
                {renderWeatherMiniIcon(row.weatherIcon)}
                {row.usAqi !== null && (
                  <span
                    className="rounded-circle"
                    title={`AQI ${row.usAqi}`}
                    style={{
                      width: 7,
                      height: 7,
                      backgroundColor: row.color,
                      display: 'inline-block',
                    }}
                  />
                )}
              </div>

              {multiDayMode === 'chart' ? (
                <div className="d-flex align-items-center gap-2" style={{ width: 150 }}>
                  <span className="mono small opacity-75">{tMin}</span>
                  <div
                    className="flex-grow-1 rounded-pill position-relative"
                    style={{ height: 6, background: 'rgba(148, 163, 184, 0.25)' }}
                  >
                    <div
                      className="position-absolute top-0 bottom-0 rounded-pill"
                      style={{
                        left: `${barLeft}%`,
                        width: `${Math.min(100 - barLeft, barWidth)}%`,
                        background: 'linear-gradient(90deg, #38bdf8, #fbbf24)',
                      }}
                    />
                  </div>
                  <span className="mono fw-semibold">{tMax}</span>
                </div>
              ) : (
                <div
                  className="d-flex align-items-center justify-content-end gap-3 mono"
                  style={{ minWidth: 74 }}
                >
                  <span className="opacity-75">{tMin}</span>
                  <span className="fw-semibold">{tMax}</span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="d-flex justify-content-center gap-2 mt-3 pt-1">
        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          className="wx-pill-btn d-inline-flex align-items-center gap-1"
        >
          {expanded ? (
            <>
              <ChevronUp size={15} /> Show less
            </>
          ) : (
            <>
              <ChevronDown size={15} /> View more
            </>
          )}
        </button>

        {expanded && (
          <button
            type="button"
            onClick={onOpenFullTimeline}
            className="wx-pill-btn d-inline-flex align-items-center gap-1"
          >
            30-Day &amp; Hourly Archive →
          </button>
        )}
      </div>
    </div>
  );
};

