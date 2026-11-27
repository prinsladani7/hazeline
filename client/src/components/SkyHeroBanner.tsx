import React from 'react';
import { Clock, MoonStar, Sun, Sunrise, Sunset } from 'lucide-react';
import type { AirQualitySnapshot, LocationTarget } from '@shared/types';
import type { SkyMode, SkyThemeDescriptor } from '../utils/skyTheme';

interface SkyHeroBannerProps {
  skyMode: SkyMode;
  descriptor: SkyThemeDescriptor;
  clockLabel: string;
  location: LocationTarget;
  snapshot: AirQualitySnapshot | null;
  onChangeMode: (mode: SkyMode) => void;
}

const MODE_OPTIONS: Array<{ mode: SkyMode; label: string; short: string }> = [
  { mode: 'auto', label: 'Auto (IST)', short: 'Auto' },
  { mode: 'morning', label: 'Morning', short: '🌅' },
  { mode: 'afternoon', label: 'Afternoon', short: '☀️' },
  { mode: 'evening', label: 'Evening', short: '🌇' },
  { mode: 'night', label: 'Night', short: '🌙' },
];

export const SkyHeroBanner: React.FC<SkyHeroBannerProps> = ({
  skyMode,
  descriptor,
  clockLabel,
  location,
  snapshot,
  onChangeMode,
}) => {
  const CelestialIcon =
    descriptor.phase === 'morning'
      ? Sunrise
      : descriptor.phase === 'afternoon'
        ? Sun
        : descriptor.phase === 'evening'
          ? Sunset
          : MoonStar;

  return (
    <div className="sky-hero-banner mb-3">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3">
        <div className="d-flex align-items-center gap-3">
          <div className="sky-celestial-disc" aria-hidden="true">
            <CelestialIcon size={22} />
          </div>
          <div>
            <div className="d-flex align-items-center flex-wrap gap-2">
              <span className="fw-bold" style={{ fontSize: '1.05rem' }}>
                {descriptor.emoji} {descriptor.greeting}, {location.name}
              </span>
              <span className="badge rounded-pill bg-sky-soft text-sky mono d-inline-flex align-items-center gap-1">
                <Clock size={11} /> {clockLabel}
              </span>
              <span className="badge rounded-pill bg-ochre-soft text-ochre">
                {descriptor.badgeText}
              </span>
              {snapshot && (
                <span className="badge rounded-pill bg-pine-soft text-pine mono">
                  {snapshot.current.temperatureC}°C · {snapshot.current.windSpeedKmh} km/h
                </span>
              )}
            </div>
            <div className="small opacity-75 mt-1">{descriptor.airGuidance}</div>
          </div>
        </div>

        {/* Time-of-Day Sky Preview / Auto Switcher */}
        <div
          className="btn-group btn-group-sm no-print"
          role="group"
          aria-label="Time of day background theme"
        >
          {MODE_OPTIONS.map((opt) => {
            const active = skyMode === opt.mode;
            return (
              <button
                key={opt.mode}
                type="button"
                onClick={() => onChangeMode(opt.mode)}
                className={`btn ${
                  active ? 'btn-pine fw-semibold' : 'btn-outline-secondary'
                }`}
                title={`Switch sky theme to ${opt.label}`}
              >
                <span className="d-none d-md-inline">{opt.label}</span>
                <span className="d-inline d-md-none">{opt.short}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

