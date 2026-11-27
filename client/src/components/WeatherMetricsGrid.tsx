import React from 'react';
import {
  Compass,
  Droplets,
  Eye,
  Gauge,
  Sun,
  Thermometer,
} from 'lucide-react';
import type { AirQualitySnapshot } from '@shared/types';
import {
  beaufortForce,
  degToCardinal,
  formatTemp,
} from '../utils/skyTheme';

interface WeatherMetricsGridProps {
  snapshot: AirQualitySnapshot;
  tempUnit: 'C' | 'F';
}

function getComfortLabel(tempC: number): string {
  if (tempC <= 12) return 'Chilly';
  if (tempC <= 19) return 'Cool';
  if (tempC <= 28) return 'Comfortable';
  if (tempC <= 34) return 'Warm';
  return 'Hot';
}

function getHumidityLabel(pct: number): string {
  if (pct < 35) return 'Dry';
  if (pct <= 65) return 'Moderate';
  return 'Humid';
}

function getUvLabel(uv: number): { level: number; label: string } {
  const lvl = Math.max(0, Math.round(uv));
  if (lvl <= 2) return { level: Math.max(1, lvl), label: 'Weakest' };
  if (lvl <= 5) return { level: lvl, label: 'Moderate' };
  if (lvl <= 7) return { level: lvl, label: 'High' };
  return { level: lvl, label: 'Very high' };
}

export const WeatherMetricsGrid: React.FC<WeatherMetricsGridProps> = ({
  snapshot,
  tempUnit,
}) => {
  const { current } = snapshot;
  const feelsC = current.apparentTempC ?? current.temperatureC;
  const feelsDisplay = formatTemp(feelsC, tempUnit);
  const feelsPct = Math.max(5, Math.min(95, ((feelsC - 5) / 38) * 100));

  const windDirDeg = current.windDirectionDeg ?? 25;
  const windCardinal = degToCardinal(windDirDeg);
  const forceNum = beaufortForce(current.windSpeedKmh);

  const uvInfo = getUvLabel(current.uvIndex ?? 1);
  const uvPct = Math.max(4, Math.min(96, ((current.uvIndex ?? 1) / 11) * 100));

  const visKm = current.visibilityKm ?? 10.5;
  const visLabel = visKm >= 10 ? 'Good' : visKm >= 4 ? 'Hazy' : 'Foggy';
  const pressure = current.pressureHpa ?? 1016;
  const pressureAngle = -70 + Math.max(0, Math.min(1, (pressure - 985) / 55)) * 140;

  return (
    <div className="row g-3">
      {/* 1. Feels Like */}
      <div className="col-6 col-md-4">
        <div className="wx-glass-card wx-glass-card-hover p-3 h-100 d-flex flex-column justify-content-between">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <span className="small fw-semibold opacity-75">Feels like</span>
            <Thermometer size={16} className="opacity-75" />
          </div>
          <div className="my-2">
            <div className="wx-gradient-bar">
              <span
                className="wx-gradient-thumb"
                style={{ left: `${feelsPct}%` }}
              />
            </div>
          </div>
          <div className="mt-2">
            <div className="mono fw-normal" style={{ fontSize: '1.85rem', lineHeight: 1.1 }}>
              {feelsDisplay}
              <span className="fs-6 ms-1 opacity-75">
                {tempUnit === 'F' ? '°F' : '°c'}
              </span>
            </div>
            <div className="small opacity-90 fw-semibold mt-1">
              {getComfortLabel(feelsC)}
            </div>
          </div>
        </div>
      </div>

      {/* 2. Wind Compass */}
      <div className="col-6 col-md-4">
        <div className="wx-glass-card wx-glass-card-hover p-3 h-100 d-flex flex-column justify-content-between">
          <div className="d-flex justify-content-between align-items-center mb-1">
            <span className="small fw-semibold opacity-75">{windCardinal}</span>
            <Compass size={16} className="opacity-75" />
          </div>
          <div className="d-flex align-items-center justify-content-center my-1">
            <svg viewBox="0 0 110 110" width="96" height="96" aria-label="Wind compass">
              <circle
                cx="55"
                cy="55"
                r="42"
                fill="none"
                stroke="currentColor"
                strokeOpacity={0.28}
                strokeWidth="2"
                strokeDasharray="2 5"
              />
              <text x="55" y="21" textAnchor="middle" fill="currentColor" fontSize="9" opacity="0.75">N</text>
              <text x="92" y="58" textAnchor="middle" fill="currentColor" fontSize="9" opacity="0.75">E</text>
              <text x="55" y="96" textAnchor="middle" fill="currentColor" fontSize="9" opacity="0.75">S</text>
              <text x="18" y="58" textAnchor="middle" fill="currentColor" fontSize="9" opacity="0.75">W</text>
              <circle cx="55" cy="55" r="22" fill="rgba(255,255,255,0.12)" />
              <g transform={`rotate(${windDirDeg} 55 55)`}>
                <line x1="55" y1="24" x2="55" y2="85" stroke="currentColor" strokeOpacity={0.65} strokeWidth="1.5" />
                <polygon points="55,89 51,80 59,80" fill="#ffffff" />
                <circle cx="55" cy="24" r="2.5" fill="#ffffff" />
              </g>
              <text x="55" y="58" textAnchor="middle" fill="currentColor" fontSize="10.5" fontWeight="600">
                Force {forceNum}
              </text>
            </svg>
          </div>
          <div className="small opacity-75 mono text-center" style={{ fontSize: '0.72rem' }}>
            {current.windSpeedKmh} km/h
          </div>
        </div>
      </div>

      {/* 3. Humidity */}
      <div className="col-6 col-md-4">
        <div className="wx-glass-card wx-glass-card-hover p-3 h-100 d-flex flex-column justify-content-between">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <span className="small fw-semibold opacity-75">Humidity</span>
            <Droplets size={16} className="opacity-75" />
          </div>
          <div className="mt-4">
            <div className="mono fw-normal" style={{ fontSize: '1.85rem', lineHeight: 1.1 }}>
              {current.humidityPct}
              <span className="fs-6 ms-1 opacity-75">%</span>
            </div>
            <div className="small opacity-90 fw-semibold mt-1">
              {getHumidityLabel(current.humidityPct)}
            </div>
          </div>
        </div>
      </div>

      {/* 4. UV Index */}
      <div className="col-6 col-md-4">
        <div className="wx-glass-card wx-glass-card-hover p-3 h-100 d-flex flex-column justify-content-between">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <span className="small fw-semibold opacity-75">UV</span>
            <span
              className="rounded-circle d-inline-flex align-items-center justify-content-center bg-white text-dark fw-bold"
              style={{ width: 20, height: 20, fontSize: '0.58rem' }}
            >
              UV
            </span>
          </div>
          <div className="my-2">
            <div className="wx-gradient-bar-uv">
              <span
                className="wx-gradient-thumb"
                style={{ left: `${uvPct}%` }}
              />
            </div>
          </div>
          <div className="mt-2">
            <div className="mono fw-normal" style={{ fontSize: '1.55rem', lineHeight: 1.1 }}>
              <span className="fs-6 opacity-75 me-1">Level</span>
              <span style={{ fontSize: '1.85rem' }}>{uvInfo.level}</span>
            </div>
            <div className="small opacity-90 fw-semibold mt-1">{uvInfo.label}</div>
          </div>
        </div>
      </div>

      {/* 5. Visibility Radar Cone */}
      <div className="col-6 col-md-4">
        <div className="wx-glass-card wx-glass-card-hover p-3 h-100 d-flex flex-column justify-content-between">
          <div className="d-flex justify-content-between align-items-center">
            <span className="small fw-semibold opacity-75">Visibility</span>
            <Eye size={16} className="opacity-75" />
          </div>
          <div className="d-flex justify-content-center my-1">
            <svg viewBox="0 0 120 72" width="108" height="64" aria-label="Visibility beam">
              {[0, 1, 2, 3, 4].map((row) =>
                Array.from({ length: row + 1 }, (_, col) => {
                  const spread = (col - row / 2) * 16;
                  const y = 60 - row * 12;
                  const active = col === Math.floor(row / 2);
                  return (
                    <circle
                      key={`${row}-${col}`}
                      cx={60 + spread}
                      cy={y}
                      r={3.2}
                      fill="#ffffff"
                      fillOpacity={active ? 0.92 : 0.32}
                    />
                  );
                }),
              )}
              <line x1="60" y1="62" x2="60" y2="10" stroke="#ffffff" strokeWidth="3.5" strokeLinecap="round" strokeOpacity="0.85" />
            </svg>
          </div>
          <div>
            <div className="mono fw-normal" style={{ fontSize: '1.75rem', lineHeight: 1.1 }}>
              {visKm}
              <span className="fs-6 ms-1 opacity-75">km</span>
            </div>
            <div className="small opacity-90 fw-semibold mt-1">{visLabel}</div>
          </div>
        </div>
      </div>

      {/* 6. Pressure Arc Gauge */}
      <div className="col-6 col-md-4">
        <div className="wx-glass-card wx-glass-card-hover p-3 h-100 d-flex flex-column justify-content-between">
          <div className="d-flex justify-content-between align-items-center">
            <span className="small fw-semibold opacity-75">Pressure</span>
            <Gauge size={16} className="opacity-75" />
          </div>
          <div className="d-flex justify-content-center my-1">
            <svg viewBox="0 0 120 74" width="110" height="68" aria-label="Barometric pressure gauge">
              <path
                d="M 16 62 A 44 44 0 0 1 104 62"
                fill="none"
                stroke="currentColor"
                strokeOpacity={0.25}
                strokeWidth="9"
                strokeDasharray="3 3"
              />
              <g transform={`rotate(${pressureAngle} 60 62)`}>
                <line x1="60" y1="22" x2="60" y2="12" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" />
              </g>
              <text x="60" y="54" textAnchor="middle" fill="currentColor" fontSize="10" opacity="0.82">
                ↑ Steady
              </text>
            </svg>
          </div>
          <div>
            <div className="mono fw-normal" style={{ fontSize: '1.75rem', lineHeight: 1.1 }}>
              {pressure}
              <span className="fs-6 ms-1 opacity-75">hPa</span>
            </div>
          </div>
        </div>
      </div>

      <div className="d-none">
        <Sun size={12} />
      </div>
    </div>
  );
};

