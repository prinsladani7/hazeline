import React, { useEffect, useState } from 'react';
import {
  CalendarRange,
  Sun,
  CloudRain,
  Wind,
  CloudFog,
  Cloud,
  Thermometer,
  Sparkles,
  AlertTriangle,
} from 'lucide-react';
import type { DailyWeatherPoint, WeatherTimeline } from '@shared/types';

interface WeatherOutlookPanelProps {
  timeline: WeatherTimeline;
}

type TimelineRangeTab = 'next7' | 'past7' | 'past30';

function WeatherSymbol({
  icon,
  size = 18,
}: {
  icon: DailyWeatherPoint['weatherIcon'];
  size?: number;
}) {
  if (icon === 'rain') return <CloudRain size={size} className="text-sky" />;
  if (icon === 'wind') return <Wind size={size} className="text-teal" />;
  if (icon === 'smog') return <CloudFog size={size} className="text-crimson" />;
  if (icon === 'cloud') return <Cloud size={size} className="text-ochre" />;
  return <Sun size={size} className="text-ochre" />;
}

export const WeatherOutlookPanel: React.FC<WeatherOutlookPanelProps> = ({
  timeline,
}) => {
  const [rangeTab, setRangeTab] = useState<TimelineRangeTab>('next7');
  const [selectedMonthDay, setSelectedMonthDay] =
    useState<DailyWeatherPoint | null>(
      timeline.past30Days[timeline.past30Days.length - 1] ?? null,
    );

  useEffect(() => {
    setSelectedMonthDay(
      timeline.past30Days[timeline.past30Days.length - 1] ?? null,
    );
  }, [timeline]);

  const activeList =
    rangeTab === 'next7'
      ? timeline.next7Days
      : rangeTab === 'past7'
        ? timeline.past7Days
        : timeline.past30Days;

  const maxMonthPm = Math.max(
    60,
    ...timeline.past30Days.map((d) => d.avgPm25 ?? 0),
  );

  return (
    <div className="d-grid gap-3">
      {/* Header + Next Week Prediction Summary */}
      <div className="card">
        <div className="card-body p-3 p-md-4">
          <div className="d-flex justify-content-between align-items-start flex-wrap gap-3">
            <div className="d-flex align-items-center gap-2">
              <span className="icon-tile bg-sky-soft text-sky">
                <CalendarRange size={20} />
              </span>
              <div>
                <div className="form-label-caps text-sky mb-0">
                  Weather &amp; Smog History + Prediction · {timeline.location.name}
                </div>
                <h2 className="h3 mb-0">
                  Past Week, Past Month &amp; Next 7 Days Forecast
                </h2>
              </div>
            </div>

            <div className="d-flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() => setRangeTab('next7')}
                className={`btn btn-sm rounded-pill px-3 ${
                  rangeTab === 'next7'
                    ? 'btn-dark'
                    : 'bg-sky-soft text-sky border-0 fw-semibold'
                }`}
              >
                🔮 Next 7 Days
              </button>
              <button
                type="button"
                onClick={() => setRangeTab('past7')}
                className={`btn btn-sm rounded-pill px-3 ${
                  rangeTab === 'past7'
                    ? 'btn-dark'
                    : 'bg-ochre-soft text-ochre border-0 fw-semibold'
                }`}
              >
                📆 Past 7 Days
              </button>
              <button
                type="button"
                onClick={() => setRangeTab('past30')}
                className={`btn btn-sm rounded-pill px-3 ${
                  rangeTab === 'past30'
                    ? 'btn-dark'
                    : 'bg-violet-soft text-violet border-0 fw-semibold'
                }`}
              >
                🗓️ Past 30 Days
              </button>
            </div>
          </div>

          {/* Easy-to-read Next Week Outlook Banner */}
          <div className="mt-3 p-3 rounded-3 bg-sky-soft border d-flex flex-wrap justify-content-between align-items-center gap-2">
            <div className="small text-body">
              <strong className="text-sky">🔮 Next Week Prediction: </strong>
              {timeline.nextWeekOutlook.headline}
            </div>
            <div className="d-flex flex-wrap gap-2">
              <span className="badge rounded-pill bg-pine-soft text-pine border">
                <Sparkles size={11} /> Best Day:{' '}
                {timeline.nextWeekOutlook.bestDayLabel}
              </span>
              <span className="badge rounded-pill bg-terracotta-soft text-terracotta border">
                <AlertTriangle size={11} /> Peak Smog:{' '}
                {timeline.nextWeekOutlook.worstDayLabel}
              </span>
            </div>
          </div>

          {/* Monthly Snapshot Tiles when viewing Past 30 Days (or always as quick context) */}
          <div className="row g-2 mt-2">
            <div className="col-6 col-md-3">
              <div className="p-2 px-3 rounded-3 bg-ochre-soft h-100">
                <div className="form-label-caps text-ochre mb-0">
                  🌡️ 30-Day Temp
                </div>
                <div className="mono fw-bold fs-5 text-ochre">
                  {timeline.monthStats.avgTempC}°C avg
                </div>
                <div className="small text-body-secondary">
                  {timeline.monthStats.minTempC}° to {timeline.monthStats.maxTempC}°C
                </div>
              </div>
            </div>

            <div className="col-6 col-md-3">
              <div className="p-2 px-3 rounded-3 bg-sky-soft h-100">
                <div className="form-label-caps text-sky mb-0">
                  🌧️ 30-Day Rain
                </div>
                <div className="mono fw-bold fs-5 text-sky">
                  {timeline.monthStats.totalRainMm} mm
                </div>
                <div className="small text-body-secondary">
                  {timeline.monthStats.totalRainMm > 5
                    ? 'Helped wash smog'
                    : 'Dry month'}
                </div>
              </div>
            </div>

            <div className="col-6 col-md-3">
              <div className="p-2 px-3 rounded-3 bg-pine-soft h-100">
                <div className="form-label-caps text-pine mb-0">
                  🟢 Clean Days
                </div>
                <div className="mono fw-bold fs-5 text-pine">
                  {timeline.monthStats.cleanDaysCount} / 30
                </div>
                <div className="small text-body-secondary">
                  Days with safe PM₂.₅
                </div>
              </div>
            </div>

            <div className="col-6 col-md-3">
              <div className="p-2 px-3 rounded-3 bg-crimson-soft h-100">
                <div className="form-label-caps text-crimson mb-0">
                  🔴 High Smog Days
                </div>
                <div className="mono fw-bold fs-5 text-crimson">
                  {timeline.monthStats.badSmogDaysCount} / 30
                </div>
                <div className="small text-body-secondary">
                  Month avg: {timeline.monthStats.avgPm25} µg/m³
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Past 30-Day Color Bar Chart */}
      {rangeTab === 'past30' ? (
        <div className="card">
          <div className="card-body p-3 p-md-4">
            <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
              <div>
                <h3 className="h4 mb-0">
                  Last 30 Days Daily Air &amp; Weather Strip
                </h3>
                <div className="small text-body-secondary">
                  Tap or hover any day bar below to inspect that day’s weather &amp; smog level.
                </div>
              </div>
              {selectedMonthDay && (
                <div className="p-2 px-3 rounded-3 bg-paper-soft border small">
                  <strong className="me-2">{selectedMonthDay.label}:</strong>
                  <span className="mono me-2">
                    🌡️ {selectedMonthDay.tempMinC}°–{selectedMonthDay.tempMaxC}°C
                  </span>
                  <span className="mono me-2">
                    💨 {selectedMonthDay.windMaxKmh} km/h
                  </span>
                  {selectedMonthDay.rainMm > 0 && (
                    <span className="mono me-2">
                      🌧️ {selectedMonthDay.rainMm} mm
                    </span>
                  )}
                  <strong
                    className="mono"
                    style={{ color: selectedMonthDay.color }}
                  >
                    PM₂.₅: {selectedMonthDay.avgPm25 ?? '—'} µg/m³ (
                    {selectedMonthDay.band ?? 'N/A'})
                  </strong>
                </div>
              )}
            </div>

            <div
              className="d-flex align-items-end gap-1 p-3 rounded-3 bg-paper-soft border"
              style={{ height: 185, overflowX: 'auto' }}
            >
              {timeline.past30Days.map((day) => {
                const pm = day.avgPm25 ?? 20;
                const heightPct = Math.max(12, Math.round((pm / maxMonthPm) * 100));
                const isSelected = selectedMonthDay?.date === day.date;
                return (
                  <button
                    key={day.date}
                    type="button"
                    onMouseEnter={() => setSelectedMonthDay(day)}
                    onClick={() => setSelectedMonthDay(day)}
                    title={`${day.label}: ${day.avgPm25 ?? '—'} µg/m³, ${day.tempMaxC}°C`}
                    className="btn p-0 border-0 d-flex flex-column align-items-center justify-content-end flex-grow-1"
                    style={{ minWidth: 14, height: '100%' }}
                  >
                    <div
                      style={{
                        width: '100%',
                        maxWidth: 22,
                        height: `${heightPct}%`,
                        backgroundColor: day.color,
                        opacity: isSelected ? 1 : 0.8,
                        borderRadius: '4px 4px 0 0',
                        outline: isSelected ? '2px solid #181a1d' : 'none',
                      }}
                    />
                    <span
                      className="mono text-body-secondary mt-1"
                      style={{ fontSize: '0.62rem' }}
                    >
                      {day.date.slice(8)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        /* Next 7 Days or Past 7 Days Cards */
        <div className="row g-2">
          {activeList.map((day) => (
            <div key={day.date} className="col-12 col-sm-6 col-xl-4">
              <div
                className="card h-100"
                style={{
                  borderTop: `4px solid ${day.color}`,
                }}
              >
                <div className="card-body p-3">
                  <div className="d-flex justify-content-between align-items-center">
                    <div className="d-flex align-items-center gap-2">
                      <span className="icon-tile bg-muted-warm">
                        <WeatherSymbol icon={day.weatherIcon} size={18} />
                      </span>
                      <div>
                        <div className="fw-bold small">
                          {day.isToday ? '📍 Today' : day.label}
                        </div>
                        <div className="mono text-body-secondary" style={{ fontSize: '0.72rem' }}>
                          {day.date}
                        </div>
                      </div>
                    </div>

                    {day.band ? (
                      <span
                        className="badge rounded-pill mono"
                        style={{
                          backgroundColor: `${day.color}20`,
                          color: day.color,
                          border: `1px solid ${day.color}55`,
                        }}
                      >
                        {day.band} · {day.avgPm25} µg
                      </span>
                    ) : (
                      <span className="badge rounded-pill text-bg-light border">
                        Weather Only
                      </span>
                    )}
                  </div>

                  <div className="d-flex flex-wrap gap-3 mt-3 small mono">
                    <span>
                      <Thermometer size={13} className="text-terracotta" />{' '}
                      <strong>{day.tempMaxC}°</strong> / {day.tempMinC}°C
                    </span>
                    <span>
                      <Wind size={13} className="text-teal" /> {day.windMaxKmh} km/h
                    </span>
                    {day.rainMm > 0 && (
                      <span className="text-sky fw-semibold">
                        <CloudRain size={13} /> {day.rainMm} mm
                      </span>
                    )}
                  </div>

                  <p className="mb-0 mt-2 small text-body-secondary">
                    {day.summary}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

