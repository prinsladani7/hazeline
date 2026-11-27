import React from 'react';
import {
  Activity,
  Bike,
  Bug,
  Fan,
  ShieldCheck,
  Sparkles,
  ThermometerSnowflake,
} from 'lucide-react';
import type { AirQualitySnapshot, ExposureAudit } from '@shared/types';
import { formatLocalSlotIst } from '../utils/timeFormat';

interface AirAndSunCardsProps {
  snapshot: AirQualitySnapshot;
  audit: ExposureAudit;
  onOpenAdvisorTab: (tab: 'overview' | 'outlook' | 'metrics' | 'air' | 'briefing') => void;
}

function getAqiSeverityLabel(pm25: number): string {
  if (pm25 <= 12) return 'Clean air';
  if (pm25 <= 35) return 'Moderate';
  if (pm25 <= 55) return 'Sensitive';
  if (pm25 <= 120) return 'Unhealthy';
  return 'Heavily polluted';
}

export const AirAndSunCards: React.FC<AirAndSunCardsProps> = ({
  snapshot,
  audit,
  onOpenAdvisorTab,
}) => {
  const { current } = snapshot;
  const pm25Rounded = Math.round(current.pm25);
  const ratio = Math.max(0.05, Math.min(1, pm25Rounded / 250));
  const arcTotalDeg = 250;
  const activeAngleDeg = -215 + ratio * arcTotalDeg;
  const rad = (activeAngleDeg * Math.PI) / 180;
  const thumbX = 72 + 52 * Math.cos(rad);
  const thumbY = 72 + 52 * Math.sin(rad);

  const sunriseStr = snapshot.sunriseIso ? snapshot.sunriseIso.slice(11, 16) : '07:03';
  const sunsetStr = snapshot.sunsetIso ? snapshot.sunsetIso.slice(11, 16) : '17:52';

  // Position glowing orb along the sunrise-sunset parabolic horizon
  const nowHour = Number.parseInt(current.time.slice(11, 13), 10) || 20;
  const dayFrac = Math.max(0.05, Math.min(0.95, (nowHour - 7) / 11));
  const sunOrbX = 30 + dayFrac * 240;
  const sunOrbY = 82 - Math.sin(dayFrac * Math.PI) * 58;

  const outdoorRating = current.pm25 <= 35 ? 'Good' : current.pm25 <= 80 ? 'Fair' : 'Poor';
  const stargazeRating =
    (current.cloudCoverPct ?? 30) <= 30 && current.pm25 <= 60 ? 'Good' : 'Poor';
  const purifierRating =
    audit.effectiveIndoorPm25 <= 25 ? 'Protected' : 'Run HEPA';
  const maskRating = current.pm25 >= 55 ? 'N95 Advised' : 'Optional';
  const coldRating = current.temperatureC <= 13 ? 'Likely' : 'Unlikely';
  const mosquitoRating =
    current.temperatureC >= 20 && current.humidityPct >= 45 ? 'High' : 'Low';

  const pollutants = [
    { label: 'PM2.5', value: pm25Rounded, max: 200, color: '#ec4899' },
    { label: 'PM10', value: Math.round(current.pm10), max: 250, color: '#f59e0b' },
    { label: 'SO₂', value: Math.round(current.so2 ?? 9), max: 80, color: '#4ade80' },
    { label: 'CO', value: Math.round(current.co / 100), max: 25, color: '#fbbf24' },
  ];

  const activityTiles: Array<{
    title: string;
    value: string;
    Icon: React.ComponentType<{ size?: number; className?: string }>;
    onClick?: () => void;
  }> = [
    {
      title: 'Outdoor activities',
      value: outdoorRating,
      Icon: Bike,
      onClick: () => onOpenAdvisorTab('briefing'),
    },
    {
      title: 'Stargazing',
      value: stargazeRating,
      Icon: Sparkles,
      onClick: () => onOpenAdvisorTab('outlook'),
    },
    {
      title: 'Indoor air safety',
      value: purifierRating,
      Icon: Fan,
      onClick: () => onOpenAdvisorTab('briefing'),
    },
    {
      title: 'Mask & commute',
      value: maskRating,
      Icon: ShieldCheck,
      onClick: () => onOpenAdvisorTab('briefing'),
    },
    {
      title: 'Cold risk',
      value: coldRating,
      Icon: ThermometerSnowflake,
    },
    {
      title: 'Mosquito activity',
      value: mosquitoRating,
      Icon: Bug,
    },
  ];

  return (
    <div className="d-grid gap-3">
      {/* Screenshot 4: Air Quality Arc Card */}
      <div className="wx-glass-card p-3 p-md-4" id="wx-air-quality-card">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <span className="small fw-semibold opacity-75">Air quality</span>
          <span className="mono small opacity-75">
            {formatLocalSlotIst(current.time)}
          </span>
        </div>

        <div className="row g-3 align-items-center">
          <div className="col-12 col-sm-5 d-flex justify-content-center">
            <svg viewBox="0 0 144 134" width="152" height="142" aria-label="Air quality arc gauge">
              <defs>
                <linearGradient id="wxAqiArcGrad" x1="0" y1="1" x2="1" y2="0">
                  <stop offset="0%" stopColor="#22c55e" />
                  <stop offset="35%" stopColor="#eab308" />
                  <stop offset="65%" stopColor="#f97316" />
                  <stop offset="85%" stopColor="#ec4899" />
                  <stop offset="100%" stopColor="#9333ea" />
                </linearGradient>
              </defs>
              <path
                d="M 30 105 A 52 52 0 1 1 114 105"
                fill="none"
                stroke="url(#wxAqiArcGrad)"
                strokeWidth="7"
                strokeLinecap="round"
              />
              <circle
                cx={thumbX}
                cy={thumbY}
                r="5.5"
                fill="#ffffff"
                stroke="rgba(15,23,42,0.4)"
                strokeWidth="1.5"
              />
              <text
                x="72"
                y="62"
                textAnchor="middle"
                fill="currentColor"
                fontSize="10.5"
                opacity="0.88"
              >
                {getAqiSeverityLabel(current.pm25)}
              </text>
              <text
                x="72"
                y="96"
                textAnchor="middle"
                fill="currentColor"
                fontSize="24"
                fontWeight="500"
                fontFamily="var(--font-mono)"
              >
                {pm25Rounded}
              </text>
            </svg>
          </div>

          <div className="col-12 col-sm-7">
            <div className="row g-3">
              {pollutants.map((p) => {
                const fillPct = Math.max(8, Math.min(100, (p.value / p.max) * 100));
                return (
                  <div key={p.label} className="col-6">
                    <div className="small opacity-75">{p.label}</div>
                    <div className="mono fs-4 fw-normal my-1">{p.value}</div>
                    <div
                      className="rounded-pill overflow-hidden"
                      style={{ height: 6, background: 'rgba(148, 163, 184, 0.25)' }}
                    >
                      <div
                        className="h-100 rounded-pill"
                        style={{ width: `${fillPct}%`, backgroundColor: p.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Screenshot 3 & 4: Sunrise & Sunset + Moonrise & Moonset Arc Card */}
      <div className="wx-glass-card p-3 p-md-4">
        <div className="small fw-semibold opacity-75 mb-2">
          Sunrise &amp; sunset
        </div>
        <svg viewBox="0 0 300 96" className="w-100" style={{ maxHeight: 112 }} aria-label="Sun arc trajectory">
          <defs>
            <linearGradient id="sunArcStroke" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="rgba(255,255,255,0.22)" />
              <stop offset="50%" stopColor="rgba(255,255,255,0.65)" />
              <stop offset="100%" stopColor="rgba(255,255,255,0.22)" />
            </linearGradient>
          </defs>
          <line x1="0" y1="84" x2="300" y2="84" stroke="currentColor" strokeOpacity="0.16" />
          <path
            d="M 30 84 Q 150 -10 270 84"
            fill="none"
            stroke="url(#sunArcStroke)"
            strokeWidth="2.5"
          />
          <path
            d="M 62 84 Q 150 22 238 84"
            fill="none"
            stroke="currentColor"
            strokeOpacity={0.14}
            strokeWidth="1.5"
          />
          {nowHour >= 6 && nowHour <= 18 && (
            <circle cx={sunOrbX} cy={sunOrbY} r="5.5" fill="#fde047" />
          )}
        </svg>

        <div className="row g-2 mt-1">
          <div className="col-6">
            <div className="small opacity-60">Sunrise</div>
            <div className="mono fw-semibold">{sunriseStr}</div>
            <div className="small opacity-60 mt-2">Moonrise</div>
            <div className="mono fw-semibold">20:48</div>
          </div>
          <div className="col-6 text-end">
            <div className="small opacity-60">Sunset</div>
            <div className="mono fw-semibold">{sunsetStr}</div>
            <div className="small opacity-60 mt-2">Moonset</div>
            <div className="mono fw-semibold">Tomorrow 10:46</div>
          </div>
        </div>
      </div>

      {/* Screenshot 3: 2x3 Activity & Clean-Air Advice Grid */}
      <div className="row g-3">
        {activityTiles.map(({ title, value, Icon, onClick }) => (
          <div key={title} className="col-6">
            <button
              type="button"
              onClick={onClick}
              className="wx-glass-card wx-glass-card-hover p-3 w-100 h-100 text-center border-0"
              style={{ color: 'inherit', cursor: onClick ? 'pointer' : 'default' }}
            >
              <div className="mb-2 d-flex justify-content-center">
                <Icon size={24} className="opacity-90" />
              </div>
              <div className="fw-semibold" style={{ fontSize: '0.94rem' }}>
                {title}
              </div>
              <div className="small opacity-75 mt-1">{value}</div>
            </button>
          </div>
        ))}
      </div>

      <div className="d-none">
        <Activity size={12} />
      </div>
    </div>
  );
};

