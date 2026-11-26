import React, { useState } from 'react';
import { MapPin, Search, RefreshCw } from 'lucide-react';
import type { LocationTarget } from '@shared/types';
import { searchLocationsApi } from '../api/client';

interface LocationBarProps {
  currentLocation: LocationTarget;
  presets: LocationTarget[];
  onSelectLocation: (loc: LocationTarget) => void;
  onRefresh: () => void;
  isLoading: boolean;
}

export const LocationBar: React.FC<LocationBarProps> = ({
  currentLocation,
  presets,
  onSelectLocation,
  onRefresh,
  isLoading,
}) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<LocationTarget[]>([]);
  const [searching, setSearching] = useState(false);

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    try {
      const found = await searchLocationsApi(query.trim());
      setResults(found);
    } finally {
      setSearching(false);
    }
  }

  return (
    <div
      className="card no-print"
      style={{ padding: '14px 18px', marginTop: 18 }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 12,
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <MapPin size={18} color="var(--accent-terracotta)" />
          <div>
            <div style={{ fontWeight: 700, fontSize: 15 }}>
              {currentLocation.name}
              {currentLocation.admin1 ? `, ${currentLocation.admin1}` : ''},{' '}
              {currentLocation.country}
            </div>
            <div
              className="mono"
              style={{ fontSize: 11.5, color: 'var(--text-muted)' }}
            >
              {currentLocation.latitude.toFixed(3)}°N,{' '}
              {currentLocation.longitude.toFixed(3)}°E
            </div>
          </div>
        </div>

        <form
          onSubmit={handleSearch}
          style={{
            display: 'flex',
            gap: 8,
            flex: '1 1 280px',
            maxWidth: 420,
          }}
        >
          <div style={{ position: 'relative', flex: 1 }}>
            <input
              type="text"
              className="input"
              placeholder="Search any city or town (e.g. Delhi, Milan, Salt Lake)..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search city"
            />
          </div>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={searching}
          >
            <Search size={14} />
            {searching ? 'Finding...' : 'Search'}
          </button>
          <button
            type="button"
            className="btn"
            onClick={onRefresh}
            disabled={isLoading}
            title="Refresh air quality telemetry"
          >
            <RefreshCw size={14} />
          </button>
        </form>
      </div>

      {results.length > 0 && (
        <div
          style={{
            marginTop: 10,
            paddingTop: 10,
            borderTop: '1px solid var(--border-hairline)',
            display: 'flex',
            flexWrap: 'wrap',
            gap: 8,
            alignItems: 'center',
          }}
        >
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            Matches:
          </span>
          {results.map((loc) => (
            <button
              key={`${loc.name}-${loc.latitude}-${loc.longitude}`}
              type="button"
              className="btn"
              style={{ padding: '5px 10px', fontSize: 12.5 }}
              onClick={() => {
                onSelectLocation(loc);
                setResults([]);
                setQuery('');
              }}
            >
              {loc.name}
              {loc.admin1 ? `, ${loc.admin1}` : ''} ({loc.country})
            </button>
          ))}
        </div>
      )}

      <div
        style={{
          marginTop: 12,
          display: 'flex',
          flexWrap: 'wrap',
          gap: 7,
          alignItems: 'center',
        }}
      >
        <span
          style={{
            fontSize: 11.5,
            fontWeight: 600,
            color: 'var(--text-muted)',
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
          }}
        >
          Winter Smog Watchlist:
        </span>
        {presets.map((preset) => {
          const active =
            preset.name === currentLocation.name &&
            preset.country === currentLocation.country;
          return (
            <button
              key={`${preset.name}-${preset.country}`}
              type="button"
              onClick={() => onSelectLocation(preset)}
              style={{
                border: `1px solid ${active ? 'var(--bg-ink)' : 'var(--border-hairline)'}`,
                background: active ? 'var(--bg-ink)' : 'var(--bg-surface-muted)',
                color: active ? '#fff' : 'var(--text-secondary)',
                borderRadius: 999,
                padding: '3px 10px',
                fontSize: 12,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              {preset.name}
            </button>
          );
        })}
      </div>
    </div>
  );
};

