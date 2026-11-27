import React from 'react';
import { Clock, MoonStar, Sun, Sunrise, Sunset } from 'lucide-react';
import type { AirQualitySnapshot, LocationTarget } from '@shared/types';
import type { SkyThemeDescriptor } from '../utils/skyTheme';

interface SkyHeroBannerProps {
  descriptor: SkyThemeDescriptor;
  clockLabel: string;
  location: LocationTarget;
  snapshot: AirQualitySnapshot | null;
}

export const SkyHeroBanner: React.FC<SkyHeroBannerProps> = ({
  descriptor,
  clockLabel,
  location,
  snapshot,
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
    </div>
  );
};
