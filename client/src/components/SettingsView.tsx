import React, { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface SettingsViewProps {
  open: boolean;
  tempUnit: 'C' | 'F';
  hourlyInterval: '1h' | '3h';
  multiDayMode: 'list' | 'chart';
  onClose: () => void;
  onChangeTempUnit: (u: 'C' | 'F') => void;
  onChangeHourlyInterval: (i: '1h' | '3h') => void;
  onChangeMultiDayMode: (m: 'list' | 'chart') => void;
  onDetectGps: () => void;
  onOpenAdvisorWorkspace: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  open,
  tempUnit,
  hourlyInterval,
  multiDayMode,
  onClose,
  onChangeTempUnit,
  onChangeHourlyInterval,
  onChangeMultiDayMode,
  onDetectGps,
  onOpenAdvisorWorkspace,
}) => {
  const [infoNote, setInfoNote] = useState<string | null>(null);

  if (!open) return null;

  const groupStyle: React.CSSProperties = {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 20,
    overflow: 'hidden',
    border: '1px solid rgba(255, 255, 255, 0.08)',
  };

  const rowDivider: React.CSSProperties = {
    borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
  };

  return (
    <div
      className="wx-oled-backdrop text-white p-3 p-md-4"
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
    >
      <div className="container" style={{ maxWidth: 640 }}>
        {/* Header Bar matching Screenshot 1 */}
        <div className="d-flex align-items-center gap-3 mb-4 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="btn btn-link text-white p-1"
            aria-label="Back to weather"
          >
            <ChevronLeft size={26} />
          </button>
          <h2 className="h4 mb-0 fw-semibold text-white">Settings</h2>
        </div>

        <div className="d-grid gap-3">
          {/* Group 1 */}
          <div style={groupStyle}>
            <button
              type="button"
              onClick={() => {
                onDetectGps();
                onClose();
              }}
              className="btn btn-link text-white text-decoration-none w-100 d-flex justify-content-between align-items-center px-4 py-3"
              style={rowDivider}
            >
              <span>Home Screen Weather (Auto GPS)</span>
              <ChevronRight size={17} className="text-white-50" />
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAdvisorWorkspace();
              }}
              className="btn btn-link text-white text-decoration-none w-100 d-flex justify-content-between align-items-center px-4 py-3"
            >
              <span>Home Air Lab, AI Plan &amp; 30-Day History</span>
              <ChevronRight size={17} className="text-white-50" />
            </button>
          </div>

          {/* Group 2: Live Interactive Units & Forecast Settings */}
          <div style={groupStyle}>
            <button
              type="button"
              onClick={() => onChangeTempUnit(tempUnit === 'C' ? 'F' : 'C')}
              className="btn btn-link text-white text-decoration-none w-100 d-flex justify-content-between align-items-center px-4 py-3"
              style={rowDivider}
            >
              <span>Temperature unit</span>
              <span className="text-white-50 d-inline-flex align-items-center gap-1 small">
                {tempUnit === 'C' ? 'Celsius (°C)' : 'Fahrenheit (°F)'}
                <ChevronRight size={17} />
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                onChangeHourlyInterval(hourlyInterval === '1h' ? '3h' : '1h')
              }
              className="btn btn-link text-white text-decoration-none w-100 d-flex justify-content-between align-items-center px-4 py-3"
              style={rowDivider}
            >
              <span className="text-start">Hourly forecast interval</span>
              <span className="text-white-50 d-inline-flex align-items-center gap-1 small">
                {hourlyInterval === '1h' ? '1-hour interval' : '3-hour interval'}
                <ChevronRight size={17} />
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                onChangeMultiDayMode(multiDayMode === 'list' ? 'chart' : 'list')
              }
              className="btn btn-link text-white text-decoration-none w-100 d-flex justify-content-between align-items-center px-4 py-3"
            >
              <span>Multi-day forecast</span>
              <span className="text-white-50 d-inline-flex align-items-center gap-1 small">
                {multiDayMode === 'list' ? 'List' : 'Chart'}
                <ChevronRight size={17} />
              </span>
            </button>
          </div>

          {/* Group 3: Info & Legal Statements */}
          <div style={groupStyle}>
            <button
              type="button"
              onClick={() =>
                setInfoNote(
                  'Weather & Air Quality telemetry powered by Open-Meteo Copernicus CAMS + India weather stations, cached in Supabase PostgreSQL.',
                )
              }
              className="btn btn-link text-white text-decoration-none w-100 d-flex justify-content-between align-items-center px-4 py-3"
              style={rowDivider}
            >
              <span>Open-Source Software Statement</span>
              <ChevronRight size={17} className="text-white-50" />
            </button>
            <button
              type="button"
              onClick={() =>
                setInfoNote(
                  'HazeLine India is an informational air-quality and weather companion. Health guidance does not replace medical advice.',
                )
              }
              className="btn btn-link text-white text-decoration-none w-100 d-flex justify-content-between align-items-center px-4 py-3"
              style={rowDivider}
            >
              <span>User Agreement</span>
              <ChevronRight size={17} className="text-white-50" />
            </button>
            <button
              type="button"
              onClick={() =>
                setInfoNote(
                  'Your household settings and optional BYOK Gemini key never leave your session unless explicitly submitted to synthesize a plan.',
                )
              }
              className="btn btn-link text-white text-decoration-none w-100 d-flex justify-content-between align-items-center px-4 py-3"
              style={rowDivider}
            >
              <span>Privacy Terms</span>
              <ChevronRight size={17} className="text-white-50" />
            </button>
            <div className="d-flex justify-content-between align-items-center px-4 py-3">
              <span>Version</span>
              <span className="text-white-50 mono small">V9.3.3.02 · India</span>
            </div>
          </div>

          {infoNote && (
            <div className="p-3 rounded-4 small text-white-50 border border-secondary">
              {infoNote}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

