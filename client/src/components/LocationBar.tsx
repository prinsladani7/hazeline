import React, { useState } from 'react';
import { MapPin, Search, RefreshCw, LocateFixed, Clock } from 'lucide-react';
import type { LocationTarget } from '@shared/types';
import { searchLocationsApi } from '../api/client';
import { formatLocalSlotIst, formatUtcToIst } from '../utils/timeFormat';

interface LocationBarProps {
  currentLocation: LocationTarget;
  presets: LocationTarget[];
  onSelectLocation: (loc: LocationTarget) => void;
  onRefresh: () => void;
  onDetectLocation: () => void;
  isLoading: boolean;
  detectingLocation: boolean;
  geoStatusNote: string | null;
  currentReadingTime?: string;
  lastUpdatedIso?: string;
}

export const LocationBar: React.FC<LocationBarProps> = ({
  currentLocation,
  presets,
  onSelectLocation,
  onRefresh,
  onDetectLocation,
  isLoading,
  detectingLocation,
  geoStatusNote,
  currentReadingTime,
  lastUpdatedIso,
}) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<LocationTarget[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchFeedback, setSearchFeedback] = useState<string | null>(null);

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      setSearchFeedback('Please type an Indian city name to search.');
      return;
    }
    setSearching(true);
    setSearchFeedback(null);
    try {
      const found = await searchLocationsApi(trimmed);
      setResults(found);
      if (found.length === 0) {
        setSearchFeedback(
          `No Indian city matched "${trimmed}". Try Delhi, Mumbai, Surat, Pune, or Patna.`,
        );
      }
    } catch (err) {
      setResults([]);
      setSearchFeedback(
        err instanceof Error ? err.message : 'Unable to search cities right now.',
      );
    } finally {
      setSearching(false);
    }
  }

  return (
    <div className="card no-print mt-3">
      <div className="card-body py-3 px-3 px-md-4">
        <div className="row g-3 align-items-center justify-content-between">
          <div className="col-12 col-lg-5 d-flex align-items-center gap-2">
            <span className="icon-tile bg-terracotta-soft text-terracotta">
              <MapPin size={18} />
            </span>
            <div>
              <div className="fw-bold" style={{ fontSize: '0.98rem' }}>
                🇮🇳 {currentLocation.name}
                {currentLocation.admin1 ? `, ${currentLocation.admin1}` : ''}
              </div>
              <div className="mono text-body-secondary" style={{ fontSize: '0.73rem' }}>
                {currentLocation.latitude.toFixed(3)}°N,{' '}
                {currentLocation.longitude.toFixed(3)}°E · India
              </div>
              {(currentReadingTime || lastUpdatedIso) && (
                <div
                  className="mono text-sky fw-semibold d-flex flex-wrap align-items-center gap-2 mt-1"
                  style={{ fontSize: '0.72rem' }}
                >
                  <Clock size={12} />
                  {currentReadingTime && (
                    <span>Reading: {formatLocalSlotIst(currentReadingTime)}</span>
                  )}
                  {lastUpdatedIso && (
                    <span className="text-body-secondary">
                      · Updated: {formatUtcToIst(lastUpdatedIso)}
                    </span>
                  )}
                </div>
              )}
              {geoStatusNote && (
                <div className="small text-pine fw-semibold mt-1" style={{ fontSize: '0.74rem' }}>
                  {geoStatusNote}
                </div>
              )}
            </div>
          </div>

          <div className="col-12 col-lg-7">
            <form
              onSubmit={handleSearch}
              className="d-flex flex-wrap gap-2 justify-content-lg-end"
            >
              <button
                type="button"
                className="btn btn-outline-pine btn-sm d-inline-flex align-items-center gap-1"
                onClick={onDetectLocation}
                disabled={detectingLocation}
              >
                <LocateFixed size={14} />
                {detectingLocation ? 'Detecting...' : 'Use My City'}
              </button>

              <div className="input-group input-group-sm" style={{ maxWidth: 360 }}>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Search Indian city (Delhi, Surat, Pune...)"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  aria-label="Search Indian city"
                />
                <button
                  type="submit"
                  className="btn btn-dark d-inline-flex align-items-center gap-1"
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
                title="Refresh telemetry"
                aria-label="Refresh telemetry"
              >
                <RefreshCw size={14} />
              </button>
            </form>
          </div>
        </div>

        {searchFeedback && (
          <div className="alert alert-warning py-2 px-3 mt-2 mb-0 small" role="status">
            {searchFeedback}
          </div>
        )}

        {results.length > 0 && (
          <div className="mt-2 pt-2 border-top d-flex flex-wrap gap-2 align-items-center">
            <span className="text-body-secondary small fw-semibold">
              Indian Cities Found:
            </span>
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
                {loc.admin1 ? `, ${loc.admin1}` : ''}
              </button>
            ))}
          </div>
        )}

        <div className="mt-3 d-flex flex-wrap gap-2 align-items-center">
          <span
            className="text-uppercase fw-bold text-body-secondary"
            style={{ fontSize: '0.7rem', letterSpacing: '0.06em' }}
          >
            🇮🇳 Indian Cities Watchlist:
          </span>
          {presets.map((preset) => {
            const active =
              preset.name === currentLocation.name &&
              preset.admin1 === currentLocation.admin1;
            return (
              <button
                key={`${preset.name}-${preset.latitude}`}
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
