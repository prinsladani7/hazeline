import React, { useState } from 'react';
import {
  ChevronLeft,
  Edit3,
  LocateFixed,
  MapPin,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type { AirQualitySnapshot, LocationTarget } from '@shared/types';
import { searchLocationsApi } from '../api/client';
import { formatTemp } from '../utils/skyTheme';

interface SavedCitySummary {
  location: LocationTarget;
  tempC?: number;
  minC?: number;
  maxC?: number;
  condition?: string;
}

interface CityManagementViewProps {
  open: boolean;
  currentLocation: LocationTarget;
  savedCities: SavedCitySummary[];
  presets: LocationTarget[];
  currentSnapshot: AirQualitySnapshot | null;
  tempUnit: 'C' | 'F';
  detectingLocation: boolean;
  onClose: () => void;
  onSelectCity: (loc: LocationTarget) => void;
  onAddCity: (loc: LocationTarget) => void;
  onRemoveCity: (loc: LocationTarget) => void;
  onDetectGps: () => void;
}

export const CityManagementView: React.FC<CityManagementViewProps> = ({
  open,
  currentLocation,
  savedCities,
  presets,
  tempUnit,
  detectingLocation,
  onClose,
  onSelectCity,
  onAddCity,
  onRemoveCity,
  onDetectGps,
}) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<LocationTarget[]>([]);
  const [searching, setSearching] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  if (!open) return null;

  async function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    setSearching(true);
    setSearchError(null);
    try {
      const found = await searchLocationsApi(trimmed);
      setResults(found);
      if (found.length === 0) {
        setSearchError(`No Indian city matched "${trimmed}".`);
      }
    } catch (err) {
      setSearchError(
        err instanceof Error ? err.message : 'Unable to search cities.',
      );
    } finally {
      setSearching(false);
    }
  }

  return (
    <div
      className="wx-oled-backdrop text-white p-3 p-md-4"
      role="dialog"
      aria-modal="true"
      aria-label="City management"
    >
      <div className="container" style={{ maxWidth: 640 }}>
        {/* Header Bar matching Screenshot 2 */}
        <div className="d-flex align-items-center justify-content-between mb-4 pt-1">
          <div className="d-flex align-items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="btn btn-link text-white p-1"
              aria-label="Back to weather"
            >
              <ChevronLeft size={26} />
            </button>
            <h2 className="h4 mb-0 fw-semibold text-white">City management</h2>
          </div>

          <div className="d-flex align-items-center gap-2">
            <button
              type="button"
              onClick={() => setEditMode((v) => !v)}
              className={`btn btn-sm ${
                editMode ? 'btn-light text-dark' : 'btn-link text-white'
              }`}
              title="Edit saved cities"
              aria-label="Edit saved cities"
            >
              <Edit3 size={20} />
            </button>
            <button
              type="button"
              onClick={() => setAddOpen((v) => !v)}
              className="btn btn-link text-white p-1"
              title="Add city from watchlist"
              aria-label="Add city"
            >
              <Plus size={24} />
            </button>
          </div>
        </div>

        {/* Search Pill Input */}
        <form onSubmit={handleSearchSubmit} className="mb-3">
          <div
            className="d-flex align-items-center gap-2 px-3 py-2 rounded-pill"
            style={{ backgroundColor: 'rgba(255, 255, 255, 0.12)' }}
          >
            <Search size={17} className="text-white-50" />
            <input
              type="text"
              className="form-control form-control-sm border-0 bg-transparent text-white shadow-none p-0"
              placeholder="Search for a city"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search for an Indian city"
            />
            <button
              type="button"
              onClick={onDetectGps}
              disabled={detectingLocation}
              className="btn btn-sm btn-link text-info p-0 text-decoration-none d-inline-flex align-items-center gap-1"
              title="Detect current city via GPS"
            >
              <LocateFixed size={15} />
              <span className="small">{detectingLocation ? '...' : 'GPS'}</span>
            </button>
            {query.trim() && (
              <button type="submit" className="btn btn-sm btn-light rounded-pill py-0 px-2" disabled={searching}>
                {searching ? '...' : 'Go'}
              </button>
            )}
          </div>
        </form>

        {searchError && (
          <div className="alert alert-warning py-2 px-3 small mb-3">
            {searchError}
          </div>
        )}

        {/* Search Results */}
        {results.length > 0 && (
          <div className="mb-3 p-3 rounded-4" style={{ backgroundColor: 'rgba(255,255,255,0.08)' }}>
            <div className="small text-white-50 mb-2">Matching Indian Cities (click to add):</div>
            <div className="d-flex flex-wrap gap-2">
              {results.map((loc) => (
                <button
                  key={`${loc.name}-${loc.latitude}-${loc.longitude}`}
                  type="button"
                  onClick={() => {
                    onAddCity(loc);
                    onSelectCity(loc);
                    setResults([]);
                    setQuery('');
                    onClose();
                  }}
                  className="btn btn-sm btn-outline-light rounded-pill"
                >
                  + {loc.name}{loc.admin1 ? `, ${loc.admin1}` : ''}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Quick Watchlist Picker when '+' is toggled */}
        {addOpen && (
          <div className="mb-3 p-3 rounded-4" style={{ backgroundColor: 'rgba(255,255,255,0.08)' }}>
            <div className="small text-white-50 mb-2">🇮🇳 Indian Cities Watchlist:</div>
            <div className="d-flex flex-wrap gap-2">
              {presets.map((p) => (
                <button
                  key={`${p.name}-${p.latitude}`}
                  type="button"
                  onClick={() => {
                    onAddCity(p);
                    onSelectCity(p);
                    setAddOpen(false);
                    onClose();
                  }}
                  className="btn btn-sm btn-outline-light rounded-pill"
                >
                  + {p.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Saved Textured Atmospheric City Cards */}
        <div className="d-grid gap-3 mt-3">
          {savedCities.map((entry) => {
            const isCurrent =
              entry.location.name === currentLocation.name &&
              entry.location.admin1 === currentLocation.admin1;
            const tempVal =
              entry.tempC !== undefined ? formatTemp(entry.tempC, tempUnit) : '--';
            const minVal =
              entry.minC !== undefined ? formatTemp(entry.minC, tempUnit) : '--';
            const maxVal =
              entry.maxC !== undefined ? formatTemp(entry.maxC, tempUnit) : '--';
            const unitSym = tempUnit === 'F' ? '°F' : '°c';

            return (
              <div
                key={`${entry.location.name}-${entry.location.latitude}`}
                className="wx-city-card d-flex justify-content-between align-items-center"
                onClick={() => {
                  if (!editMode) {
                    onSelectCity(entry.location);
                    onClose();
                  }
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !editMode) {
                    onSelectCity(entry.location);
                    onClose();
                  }
                }}
              >
                <div>
                  <div className="d-flex align-items-center gap-2">
                    <span className="fw-semibold" style={{ fontSize: '1.25rem' }}>
                      {entry.location.name}
                    </span>
                    {isCurrent && <MapPin size={16} className="text-white" />}
                  </div>
                  <div className="small text-white-50 mt-1">
                    {entry.condition ?? (entry.location.admin1 || 'India')} &nbsp;&nbsp;
                    <span className="mono">
                      {minVal} ~ {maxVal}
                      {tempUnit === 'F' ? '°F' : '°C'}
                    </span>
                  </div>
                </div>

                <div className="d-flex align-items-center gap-3">
                  <div className="d-flex align-items-start mono">
                    <span style={{ fontSize: '2.35rem', fontWeight: 300, lineHeight: 1 }}>
                      {tempVal}
                    </span>
                    <span className="small opacity-75 ms-1">{unitSym}</span>
                  </div>
                  {editMode && savedCities.length > 1 && (
                    <button
                      type="button"
                      className="btn btn-sm btn-danger rounded-circle p-2"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveCity(entry.location);
                      }}
                      aria-label={`Remove ${entry.location.name}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

