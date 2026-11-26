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
  Database,
  Clock,
} from 'lucide-react';
import type {
  DailyWeatherPoint,
  DatabaseStatus,
  WeatherTimeline,
} from '@shared/types';
import { classifyPm25 } from '@shared/aqi';

interface WeatherOutlookPanelProps {
  timeline: WeatherTimeline;
  dbStatus?: DatabaseStatus | null;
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

function formatHourShort(iso: string): string {
  const m = iso.match(/T(\d{2}):(\d{2})/);
  if (!m) return iso;
  const h = Number(m[1]);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:00 ${suffix}`;
}

export const WeatherOutlookPanel: React.FC<WeatherOutlookPanelProps> = ({
  timeline,
  dbStatus,
}) => {
  const [rangeTab, setRangeTab] = useState<TimelineRangeTab>('next7');
  const [selectedDayDate, setSelectedDayDate] = useState<string>(
    timeline.next7Days[0]?.date ?? timeline.past7Days[0]?.date ?? '',
  );

  useEffect(() => {
    if (rangeTab === 'next7') {
      setSelectedDayDate(timeline.next7Days[0]?.date ?? '');
    } else if (rangeTab === 'past7') {
      setSelectedDayDate(
        timeline.past7Days[timeline.past7Days.length - 1]?.date ?? '',
      );
    } else {
      setSelectedDayDate(
        timeline.past30Days[timeline.past30Days.length - 1]?.date ?? '',
      );
    }
  }, [timeline, rangeTab]);

  const activeList =
    rangeTab === 'next7'
      ? timeline.next7Days
      : rangeTab === 'past7'
        ? timeline.past7Days
        : timeline.past30Days;

  const selectedDayObj =
    activeList.find((d) => d.date === selectedDayDate) ??
    timeline.next7Days[0] ??
    timeline.past30Days[timeline.past30Days.length - 1] ??
    null;

  const selectedDayHours =
    (selectedDayObj && timeline.hourlyByDate?.[selectedDayObj.date]) ?? [];

  const maxMonthPm = Math.max(
    60,
    ...timeline.past30Days.map((d) => d.avgPm25 ?? 0),
  );

  return (
    <div className="d-grid gap-3">
      {/* Header + Database Sync Pill + Next Week Prediction Summary */}
      <div className="card">
        <div className="card-body p-3 p-md-4">
          <div className="d-flex justify-content-between align-items-start flex-wrap gap-3">
            <div className="d-flex align-items-center gap-2">
              <span className="icon-tile bg-sky-soft text-sky">
                <CalendarRange size={20} />
              </span>
              <div>
                <div className="form-label-caps text-sky mb-0">
                  Weather &amp; Smog History + Prediction ·{' '}
                  {timeline.location.name}
                </div>
                <h2 className="h3 mb-0">
                  Past Week, Past Month &amp; Next 7 Days Forecast
                </h2>
              </div>
            </div>

            <div className="d-flex flex-wrap gap-1 align-items-center">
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

          {/* Database Storage Status Strip */}
          {dbStatus && (
            <div className="mt-3 p-2 px-3 rounded-3 bg-muted-warm border d-flex flex-wrap justify-content-between align-items-center gap-2 small">
              <span className="d-inline-flex align-items-center gap-2 fw-semibold">
                <Database size={15} className="text-pine" />
                {dbStatus.provider === 'supabase'
                  ? 'Supabase Cloud DB Connected'
                  : 'Local Persistent DB Active (Supabase schema ready in .env)'}
              </span>
              <span className="mono text-body-secondary">
                Stored: <strong>{dbStatus.storedDailyRows}</strong> days ·{' '}
                <strong>{dbStatus.storedHourlyRows}</strong> hourly records
              </span>
            </div>
          )}

          {/* Easy-to-read Next Week Outlook Banner */}
          <div className="mt-2 p-3 rounded-3 bg-sky-soft border d-flex flex-wrap justify-content-between align-items-center gap-2">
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
                  {timeline.monthStats.minTempC}° to{' '}
                  {timeline.monthStats.maxTempC}°C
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

      {/* Past 30-Day Color Bar Chart OR Past/Next 7-Day Clickable Cards */}
      {rangeTab === 'past30' ? (
        <div className="card">
          <div className="card-body p-3 p-md-4">
            <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
              <div>
                <h3 className="h4 mb-0">
                  Last 30 Days Daily Air &amp; Weather Strip
                </h3>
                <div className="small text-body-secondary">
                  Click any day bar below to inspect all 24 hours of that day.
                </div>
              </div>
              {selectedDayObj && (
                <div className="p-2 px-3 rounded-3 bg-paper-soft border small">
                  <strong className="me-2">{selectedDayObj.label}:</strong>
                  <span className="mono me-2">
                    🌡️ {selectedDayObj.tempMinC}°–{selectedDayObj.tempMaxC}°C
                  </span>
                  <span className="mono me-2">
                    💨 {selectedDayObj.windMaxKmh} km/h
                  </span>
                  {selectedDayObj.rainMm > 0 && (
                    <span className="mono me-2">
                      🌧️ {selectedDayObj.rainMm} mm
                    </span>
                  )}
                  <strong className="mono" style={{ color: selectedDayObj.color }}>
                    PM₂.₅: {selectedDayObj.avgPm25 ?? '—'} µg/m³ (
                    {selectedDayObj.band ?? 'N/A'})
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
                const heightPct = Math.max(
                  12,
                  Math.round((pm / maxMonthPm) * 100),
                );
                const isSelected = selectedDayObj?.date === day.date;
                return (
                  <button
                    key={day.date}
                    type="button"
                    onClick={() => setSelectedDayDate(day.date)}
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
                        opacity: isSelected ? 1 : 0.78,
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
        <div className="row g-2">
          {activeList.map((day) => {
            const isSelected = selectedDayObj?.date === day.date;
            return (
              <div key={day.date} className="col-12 col-sm-6 col-xl-4">
                <button
                  type="button"
                  onClick={() => setSelectedDayDate(day.date)}
                  className="card h-100 w-100 text-start p-0 bg-white"
                  style={{
                    borderTop: `4px solid ${day.color}`,
                    outline: isSelected ? '2px solid #0369a1' : 'none',
                    cursor: 'pointer',
                  }}
                >
                  <div className="card-body p-3">
                    <div className="d-flex justify-content-between align-items-center gap-1">
                      <div className="d-flex align-items-center gap-2">
                        <span className="icon-tile bg-muted-warm">
                          <WeatherSymbol icon={day.weatherIcon} size={18} />
                        </span>
                        <div>
                          <div className="fw-bold small">
                            {day.isToday ? '📍 Today' : day.label}
                          </div>
                          <div
                            className="mono text-body-secondary"
                            style={{ fontSize: '0.72rem' }}
                          >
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
                        <Wind size={13} className="text-teal" /> {day.windMaxKmh}{' '}
                        km/h
                      </span>
                      {day.rainMm > 0 && (
                        <span className="text-sky fw-semibold">
                          <CloudRain size={13} /> {day.rainMm} mm
                        </span>
                      )}
                    </div>

                    <p className="mb-0 mt-2 small text-body-secondary">
                      {day.summary}
                      {day.isPredictedPm25 && (
                        <span className="badge bg-sky-soft text-sky ms-2">
                          🔮 Wind/Rain Model
                        </span>
                      )}
                    </p>
                  </div>
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Selected Day 24-Hour Drilldown Table */}
      {selectedDayObj && selectedDayHours.length > 0 && (
        <div className="card">
          <div className="card-body p-3 p-md-4">
            <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
              <div className="d-flex align-items-center gap-2">
                <span className="icon-tile bg-sky-soft text-sky">
                  <Clock size={18} />
                </span>
                <div>
                  <div className="form-label-caps text-sky mb-0">
                    Every Hour Breakdown
                  </div>
                  <h3 className="h4 mb-0">
                    All {selectedDayHours.length} Hours for{' '}
                    {selectedDayObj.isToday ? 'Today' : selectedDayObj.label} (
                    {selectedDayObj.date})
                  </h3>
                </div>
              </div>
              {selectedDayObj.isPredictedPm25 && (
                <span className="badge rounded-pill bg-sky-soft text-sky">
                  🔮 Days 6–7 PM₂.₅ predicted from Open-Meteo wind, PBL &amp; rain
                </span>
              )}
            </div>

            <div className="table-responsive" style={{ maxHeight: 360 }}>
              <table className="table table-sm table-hover align-middle mb-0 small">
                <thead className="table-light sticky-top">
                  <tr>
                    <th>Time</th>
                    <th>Temp</th>
                    <th>Humidity</th>
                    <th>Wind</th>
                    <th>Air Lid (PBL)</th>
                    <th>PM₂.₅</th>
                    <th>AQI</th>
                    <th>Air Level</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedDayHours.map((h) => {
                    const cat = classifyPm25(h.pm25);
                    return (
                      <tr key={h.time}>
                        <td className="mono fw-semibold">
                          {formatHourShort(h.time)}
                        </td>
                        <td className="mono">{h.temperatureC}°C</td>
                        <td className="mono">{h.humidityPct}%</td>
                        <td className="mono">{h.windSpeedKmh} km/h</td>
                        <td className="mono">{h.boundaryLayerM} m</td>
                        <td className="mono fw-bold" style={{ color: cat.color }}>
                          {h.pm25} µg/m³
                        </td>
                        <td className="mono">{h.usAqi}</td>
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
          </div>
        </div>
      )}
    </div>
  );
};
