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
    <div className="card no-print mt-3">
      <div className="card-body py-3 px-3 px-md-4">
        <div className="row g-3 align-items-center justify-content-between">
          <div className="col-12 col-lg-5 d-flex align-items-center gap-2">
            <MapPin size={18} className="text-terracotta flex-shrink-0" />
            <div>
              <div className="fw-bold" style={{ fontSize: '0.96rem' }}>
                {currentLocation.name}
                {currentLocation.admin1 ? `, ${currentLocation.admin1}` : ''},{' '}
                {currentLocation.country}
              </div>
              <div className="mono text-body-secondary" style={{ fontSize: '0.73rem' }}>
                {currentLocation.latitude.toFixed(3)}°N,{' '}
                {currentLocation.longitude.toFixed(3)}°E
              </div>
            </div>
          </div>

          <div className="col-12 col-lg-7">
            <form onSubmit={handleSearch} className="d-flex gap-2 justify-content-lg-end">
              <div className="input-group" style={{ maxWidth: 420 }}>
                <input
                  type="text"
                  className="form-control form-control-sm"
                  placeholder="Search any city or town (e.g. Delhi, Milan, Salt Lake)..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  aria-label="Search city"
                />
                <button
                  type="submit"
                  className="btn btn-dark btn-sm d-inline-flex align-items-center gap-1"
                  disabled={searching}
                >
                  <Search size={14} />
                  {searching ? 'Finding...' : 'Search'}
                </button>
              </div>
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center"
                onClick={onRefresh}
                disabled={isLoading}
                title="Refresh air quality telemetry"
                aria-label="Refresh air quality telemetry"
              >
                <RefreshCw size={14} />
              </button>
            </form>
          </div>
        </div>

        {results.length > 0 && (
          <div className="mt-2 pt-2 border-top d-flex flex-wrap gap-2 align-items-center">
            <span className="text-body-secondary small fw-semibold">Matches:</span>
            {results.map((loc) => (
              <button
                key={`${loc.name}-${loc.latitude}-${loc.longitude}`}
                type="button"
                className="btn btn-outline-secondary btn-sm py-1 px-2"
                style={{ fontSize: '0.78rem' }}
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

        <div className="mt-3 d-flex flex-wrap gap-2 align-items-center">
          <span
            className="text-uppercase fw-bold text-body-secondary"
            style={{ fontSize: '0.7rem', letterSpacing: '0.06em' }}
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
                className={`btn btn-sm rounded-pill py-1 px-3 ${
                  active ? 'btn-dark' : 'btn-outline-secondary bg-muted-warm border-0'
                }`}
                style={{ fontSize: '0.76rem', fontWeight: 600 }}
              >
                {preset.name}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
