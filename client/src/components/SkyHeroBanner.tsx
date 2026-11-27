import React from 'react';
import { Clock, Cloud, CloudFog, Compass, MoonStar, Sun, Sunrise, Sunset } from 'lucide-react';
import type { AirQualitySnapshot, LocationTarget } from '@shared/types';
import type {
  CelestialState,
  SkyAtmosphereState,
  SkyThemeDescriptor,
} from '../utils/skyTheme';

interface SkyHeroBannerProps {
  descriptor: SkyThemeDescriptor;
  atmosphere: SkyAtmosphereState;
  celestial: CelestialState;
  clockLabel: string;
  location: LocationTarget;
  snapshot: AirQualitySnapshot | null;
}

export const SkyHeroBanner: React.FC<SkyHeroBannerProps> = ({
  descriptor,
  atmosphere,
  celestial,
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

  const cloudLabel =
    atmosphere.isRaining
      ? 'Rain Clouds'
      : atmosphere.cloudDensity >= 0.6
        ? 'Cloudy Sky'
        : 'Clear Sky';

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
            <span className="badge rounded-pill bg-violet-soft text-violet d-inline-flex align-items-center gap-1">
              <Cloud size={11} /> {cloudLabel}
            </span>
            <span
              className="badge rounded-pill bg-muted-warm text-body mono d-inline-flex align-items-center gap-1"
              title={`Moon Age ${celestial.moonAgeDays}d · Solar Elevation ${celestial.sunElevationDeg}°`}
            >
              {celestial.moonEmoji} {celestial.moonPhaseName} ({celestial.moonIlluminationPct}%)
            </span>
            <span className="badge rounded-pill bg-teal-soft text-teal mono d-inline-flex align-items-center gap-1">
              <Compass size={11} />
              {celestial.sunAboveHorizon
                ? `Sun ${celestial.sunAzimuthDeg}° ${celestial.sunCardinal}`
                : `Moon ${celestial.moonAzimuthDeg}° ${celestial.moonCardinal}`}
            </span>
            {atmosphere.fogIntensity >= 0.25 && (
              <span className="badge rounded-pill bg-ochre-soft text-ochre d-inline-flex align-items-center gap-1">
                <CloudFog size={11} /> {atmosphere.isWinter ? 'Winter Fog' : 'Mist'}
              </span>
            )}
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
