import React from 'react';

export type WeatherGlyphKind =
  | 'night_clear'
  | 'night_partly'
  | 'day_clear'
  | 'day_partly'
  | 'cloudy'
  | 'rain'
  | 'haze_bars'
  | 'wind';

interface WeatherGlyphProps {
  kind: WeatherGlyphKind;
  size?: number;
}

/**
 * Custom filled weather icons matching the reference weather UI:
 * - Solid golden crescent moon for clear night slots
 * - Crisp white cloud with golden moon behind for partly cloudy nights
 * - Stacked horizontal haze/mist bars for foggy/hazy days
 */
export const WeatherGlyph: React.FC<WeatherGlyphProps> = ({
  kind,
  size = 20,
}) => {
  switch (kind) {
    case 'night_clear':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
          <defs>
            <linearGradient id="wgMoonGold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fde047" />
              <stop offset="100%" stopColor="#eab308" />
            </linearGradient>
          </defs>
          <path
            d="M19.8 14.3A7.8 7.8 0 0 1 9.7 4.2a8 8 0 1 0 10.1 10.1Z"
            fill="url(#wgMoonGold)"
          />
        </svg>
      );

    case 'night_partly':
      return (
        <svg width={size} height={size} viewBox="0 0 28 24" aria-hidden="true">
          {/* Peeking golden crescent moon behind cloud */}
          <path
            d="M23.5 9.6a4.8 4.8 0 0 1-5.6-5.6 5.2 5.2 0 1 0 5.6 5.6Z"
            fill="#facc15"
          />
          {/* Solid white cumulus cloud in front */}
          <path
            d="M8.2 19.5h11.3a4 4 0 0 0 .5-7.97 5.5 5.5 0 0 0-10.62-1.26A4.5 4.5 0 0 0 8.2 19.5Z"
            fill="#ffffff"
          />
        </svg>
      );

    case 'day_clear':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="5.5" fill="#facc15" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <line
              key={deg}
              x1="12"
              y1="2.2"
              x2="12"
              y2="4.4"
              stroke="#facc15"
              strokeWidth="2"
              strokeLinecap="round"
              transform={`rotate(${deg} 12 12)`}
            />
          ))}
        </svg>
      );

    case 'day_partly':
      return (
        <svg width={size} height={size} viewBox="0 0 28 24" aria-hidden="true">
          <circle cx="19.5" cy="8" r="4.3" fill="#facc15" />
          <path
            d="M8.2 19.5h11.3a4 4 0 0 0 .5-7.97 5.5 5.5 0 0 0-10.62-1.26A4.5 4.5 0 0 0 8.2 19.5Z"
            fill="#ffffff"
          />
        </svg>
      );

    case 'cloudy':
      return (
        <svg width={size} height={size} viewBox="0 0 28 24" aria-hidden="true">
          <path
            d="M12.5 14.5h9.2a3.1 3.1 0 0 0 .35-6.18 4.2 4.2 0 0 0-8.1-.96 3.5 3.5 0 0 0-1.45 7.14Z"
            fill="rgba(226, 232, 240, 0.72)"
          />
          <path
            d="M6.8 19.5h11.3a4 4 0 0 0 .5-7.97 5.5 5.5 0 0 0-10.62-1.26A4.5 4.5 0 0 0 6.8 19.5Z"
            fill="#ffffff"
          />
        </svg>
      );

    case 'rain':
      return (
        <svg width={size} height={size} viewBox="0 0 28 24" aria-hidden="true">
          <path
            d="M7.5 16h11.2a3.7 3.7 0 0 0 .46-7.37A5.2 5.2 0 0 0 9.1 7.45 4.2 4.2 0 0 0 7.5 16Z"
            fill="#ffffff"
          />
          <line x1="10" y1="18.2" x2="8.6" y2="21.5" stroke="#60a5fa" strokeWidth="2" strokeLinecap="round" />
          <line x1="14.2" y1="18.2" x2="12.8" y2="21.5" stroke="#60a5fa" strokeWidth="2" strokeLinecap="round" />
          <line x1="18.4" y1="18.2" x2="17" y2="21.5" stroke="#60a5fa" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    case 'wind':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M3 8h11a2.5 2.5 0 1 0-2.5-2.5M3 12h15a2.5 2.5 0 1 1-2.5 2.5M3 16h7"
            fill="none"
            stroke="#e2e8f0"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'haze_bars':
    default:
      // Exact 4 stacked horizontal mist/haze bars matching screenshot daily rows
      return (
        <svg width={size} height={size} viewBox="0 0 24 20" aria-hidden="true">
          <rect x="4" y="3.5" width="16" height="2.2" rx="1.1" fill="currentColor" opacity="0.92" />
          <rect x="4" y="7.8" width="16" height="2.2" rx="1.1" fill="currentColor" opacity="0.92" />
          <rect x="4" y="12.1" width="10.5" height="2.2" rx="1.1" fill="currentColor" opacity="0.88" />
          <circle cx="17.8" cy="13.2" r="1.35" fill="currentColor" opacity="0.9" />
          <rect x="4" y="16.2" width="13.5" height="2.2" rx="1.1" fill="currentColor" opacity="0.72" />
        </svg>
      );
  }
};

/**
 * Stacked "PM / 2.5" compact logo matching the screenshot hero air-quality pill.
 */
export const PmStackLogo: React.FC = () => (
  <span
    className="d-inline-flex flex-column align-items-center justify-content-center mono lh-1 pe-2 me-1"
    style={{
      borderRight: '1px solid rgba(255, 255, 255, 0.22)',
      fontSize: '0.6rem',
      letterSpacing: '0.04em',
    }}
  >
    <span className="fw-bold opacity-90">PM</span>
    <span
      className="my-0.5 w-100"
      style={{ height: 1, backgroundColor: 'currentColor', opacity: 0.35 }}
    />
    <span className="opacity-75">2.5</span>
  </span>
);

