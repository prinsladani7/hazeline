import React from 'react';
import {
  Activity,
  Bike,
  Bug,
  Compass,
  Fan,
  ShieldCheck,
  Sparkles,
  ThermometerSnowflake,
} from 'lucide-react';
import type { AirQualitySnapshot, ExposureAudit } from '@shared/types';
import type { CelestialState } from '../utils/skyTheme';
import { formatLocalSlotIst } from '../utils/timeFormat';

interface AirAndSunCardsProps {
  snapshot: AirQualitySnapshot;
  audit: ExposureAudit;
  celestial: CelestialState;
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
  celestial,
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

  // Position glowing Sun orb & Moon orb along East->South->West trajectory arc
  const sunOrbX = 30 + celestial.sunArcProgress * 240;
  const sunOrbY = 82 - Math.sin(celestial.sunArcProgress * Math.PI) * 58;
  const moonOrbX = 30 + celestial.moonArcProgress * 240;
  const moonOrbY = 82 - Math.sin(celestial.moonArcProgress * Math.PI) * 56;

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

      {/* Screenshot 3 & 4: Sunrise/Sunset, Daily Moon Phase & Sun/Moon Direction Card */}
      <div className="wx-glass-card p-3 p-md-4">
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
          <span className="small fw-semibold opacity-75">
            Sun &amp; Moon Trajectory ({celestial.moonEmoji} {celestial.moonPhaseName})
          </span>
          <span className="badge rounded-pill bg-muted-warm text-body mono small">
            {celestial.moonIlluminationPct}% lit · Day {celestial.moonAgeDays}/29.5
          </span>
        </div>

        <svg viewBox="0 0 300 104" className="w-100" style={{ maxHeight: 120 }} aria-label="Sun and Moon sky trajectory">
          <defs>
            <linearGradient id="sunArcStroke" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="rgba(255,255,255,0.22)" />
              <stop offset="50%" stopColor="rgba(255,255,255,0.65)" />
              <stop offset="100%" stopColor="rgba(255,255,255,0.22)" />
            </linearGradient>
          </defs>
          <text x="16" y="98" fontSize="9" fill="currentColor" opacity="0.6" fontFamily="var(--font-mono)">E</text>
          <text x="150" y="98" textAnchor="middle" fontSize="9" fill="currentColor" opacity="0.6" fontFamily="var(--font-mono)">S</text>
          <text x="284" y="98" textAnchor="end" fontSize="9" fill="currentColor" opacity="0.6" fontFamily="var(--font-mono)">W</text>
          <line x1="0" y1="84" x2="300" y2="84" stroke="currentColor" strokeOpacity="0.18" />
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
          {celestial.sunAboveHorizon && (
            <g>
              <circle cx={sunOrbX} cy={sunOrbY} r="10" fill="#fde047" fillOpacity="0.24" />
              <circle cx={sunOrbX} cy={sunOrbY} r="5.5" fill="#fde047" />
            </g>
          )}
          <g>
            <circle cx={moonOrbX} cy={moonOrbY} r="9" fill="#bae6fd" fillOpacity="0.2" />
            <circle cx={moonOrbX} cy={moonOrbY} r="5" fill="#e2e8f0" />
          </g>
        </svg>

        {/* Sun & Moon Direction Strips */}
        <div className="row g-2 mt-2">
          <div className="col-6">
            <div className="p-2 px-3 rounded-3 bg-muted-warm border d-flex align-items-center justify-content-between">
              <div>
                <div className="small opacity-75">☀️ Sun Direction</div>
                <div className="mono fw-bold">
                  {celestial.sunAzimuthDeg}° {celestial.sunCardinal}
                </div>
                <div className="mono opacity-75" style={{ fontSize: '0.7rem' }}>
                  {celestial.sunAboveHorizon
                    ? `Alt ${celestial.sunElevationDeg}° (Up)`
                    : 'Below horizon'}
                </div>
              </div>
              <Compass
                size={20}
                className="text-ochre"
                style={{ transform: `rotate(${celestial.sunAzimuthDeg}deg)` }}
              />
            </div>
          </div>

          <div className="col-6">
            <div className="p-2 px-3 rounded-3 bg-muted-warm border d-flex align-items-center justify-content-between">
              <div>
                <div className="small opacity-75">{celestial.moonEmoji} Moon Direction</div>
                <div className="mono fw-bold">
                  {celestial.moonAzimuthDeg}° {celestial.moonCardinal}
                </div>
                <div className="mono opacity-75" style={{ fontSize: '0.7rem' }}>
                  {celestial.moonAboveHorizon
                    ? `Alt ${celestial.moonElevationDeg}° (Up)`
                    : 'Below horizon'}
                </div>
              </div>
              <Compass
                size={20}
                className="text-sky"
                style={{ transform: `rotate(${celestial.moonAzimuthDeg}deg)` }}
              />
            </div>
          </div>
        </div>

        <div className="row g-2 mt-2 pt-1">
          <div className="col-6">
            <div className="small opacity-60">Sunrise</div>
            <div className="mono fw-semibold">{sunriseStr}</div>
            <div className="small opacity-60 mt-2">Moonrise</div>
            <div className="mono fw-semibold">{celestial.moonriseLabel}</div>
          </div>
          <div className="col-6 text-end">
            <div className="small opacity-60">Sunset</div>
            <div className="mono fw-semibold">{sunsetStr}</div>
            <div className="small opacity-60 mt-2">Moonset</div>
            <div className="mono fw-semibold">{celestial.moonsetLabel}</div>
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

