import React from 'react';
import { Activity, ShieldCheck, AlertTriangle, XCircle } from 'lucide-react';
import type {
  ActivityVerdict,
  ExposureAudit,
  HouseholdProfile,
  MaskType,
  OutdoorExertion,
} from '@shared/types';

interface LungDoseAndDecisionsProps {
  verdicts: ActivityVerdict[];
  audit: ExposureAudit;
  profile: HouseholdProfile;
  onChangeProfile: (next: HouseholdProfile) => void;
}

export const LungDoseAndDecisions: React.FC<LungDoseAndDecisionsProps> = ({
  verdicts,
  audit,
  profile,
  onChangeProfile,
}) => {
  const dose = audit.lungDose;

  const badgeStyle = (status: ActivityVerdict['status']) => {
    if (status === 'safe') {
      return {
        cls: 'bg-pine-soft text-pine',
        label: 'Safe Now',
        Icon: ShieldCheck,
      };
    }
    if (status === 'caution') {
      return {
        cls: 'bg-ochre-soft text-ochre',
        label: 'Caution',
        Icon: AlertTriangle,
      };
    }
    return {
      cls: 'bg-terracotta-soft text-terracotta',
      label: 'Avoid',
      Icon: XCircle,
    };
  };

  return (
    <div className="d-grid gap-3">
      {/* Right-Now Activity Decision Matrix */}
      <section className="card">
        <div className="card-body p-3 p-md-4">
          <div className="mb-3">
            <div
              className="text-uppercase fw-bold text-body-secondary"
              style={{ fontSize: '0.7rem', letterSpacing: '0.08em' }}
            >
              Right-Now Behavioral Guidance
            </div>
            <h3 className="h4 mt-1 mb-0">
              Should Your Family Do These Activities Today?
            </h3>
          </div>

          <div className="row g-2">
            {verdicts.map((v) => {
              const st = badgeStyle(v.status);
              const Icon = st.Icon;
              return (
                <div key={v.id} className="col-12 col-md-6">
                  <div className="p-3 rounded-3 border bg-paper-soft h-100">
                    <div className="d-flex justify-content-between align-items-center gap-2">
                      <strong className="small">{v.activity}</strong>
                      <span
                        className={`badge rounded-pill d-inline-flex align-items-center gap-1 ${st.cls}`}
                        style={{ fontSize: '0.68rem' }}
                      >
                        <Icon size={12} /> {st.label}
                      </span>
                    </div>
                    <p className="mb-0 mt-2 small text-body-secondary">
                      {v.guidance}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 24-Hour Respiratory Lung-Dose Waterfall */}
      {dose && (
        <section className="card">
          <div className="card-body p-3 p-md-4">
            <div className="d-flex justify-content-between align-items-start flex-wrap gap-2">
              <div>
                <div
                  className="text-uppercase fw-bold text-body-secondary d-flex align-items-center gap-1"
                  style={{ fontSize: '0.7rem', letterSpacing: '0.08em' }}
                >
                  <Activity size={13} className="text-terracotta" />
                  EPA Minute-Ventilation Exposure Model
                </div>
                <h3 className="h4 mt-1 mb-1">
                  24-Hour Lung-Dose Breakdown (µg PM₂.₅ Inhaled)
                </h3>
                <p className="small text-body-secondary mb-0">
                  Vigorous outdoor effort raises breathing rate 5–8×; compare where your actual particulate lung burden comes from.
                </p>
              </div>

              <div className="text-md-end">
                <div className="mono small text-body-secondary">
                  Unprotected: <del>{dose.baselineTotalUgDay} µg</del>
                </div>
                <div className="mono fw-bold text-pine fs-5">
                  {dose.mitigatedTotalUgDay} µg/day (-{dose.doseReductionPct}%)
                </div>
              </div>
            </div>

            <div className="row g-2 mt-2 p-2 rounded-3 bg-muted-warm no-print">
              <div className="col-12 col-md-4">
                <label className="form-label-caps d-block" htmlFor="outdoorMinutes">
                  Time Outdoors ({profile.outdoorMinutesPerDay ?? 45} min)
                </label>
                <input
                  id="outdoorMinutes"
                  type="range"
                  className="form-range mt-1"
                  min={0}
                  max={180}
                  step={15}
                  value={profile.outdoorMinutesPerDay ?? 45}
                  onChange={(e) =>
                    onChangeProfile({
                      ...profile,
                      outdoorMinutesPerDay: Number(e.target.value),
                    })
                  }
                />
              </div>

              <div className="col-12 col-sm-6 col-md-4">
                <label className="form-label-caps d-block" htmlFor="outdoorExertion">
                  Outdoor Exertion Level
                </label>
                <select
                  id="outdoorExertion"
                  className="form-select form-select-sm"
                  value={profile.outdoorExertion ?? 'walking'}
                  onChange={(e) =>
                    onChangeProfile({
                      ...profile,
                      outdoorExertion: e.target.value as OutdoorExertion,
                    })
                  }
                >
                  <option value="light_commute">Light / Transit (9 L/min)</option>
                  <option value="walking">Brisk Walking (20 L/min)</option>
                  <option value="cycling_run">Cycling / Jogging (50 L/min)</option>
                </select>
              </div>

              <div className="col-12 col-sm-6 col-md-4">
                <label className="form-label-caps d-block" htmlFor="maskType">
                  Outdoor Respirator
                </label>
                <select
                  id="maskType"
                  className="form-select form-select-sm"
                  value={profile.maskType ?? 'none'}
                  onChange={(e) =>
                    onChangeProfile({
                      ...profile,
                      maskType: e.target.value as MaskType,
                    })
                  }
                >
                  <option value="none">No Mask (0% filter)</option>
                  <option value="surgical_cloth">
                    Surgical / Cloth (~35% cut)
                  </option>
                  <option value="n95_kn95">Fitted N95 / KN95 (~90% cut)</option>
                </select>
              </div>
            </div>

            <div className="d-grid gap-2 mt-3">
              {dose.segments.map((seg) => {
                const maxSeg = Math.max(
                  20,
                  ...dose.segments.map((s) => s.baselineUg),
                );
                const baseW = Math.min(
                  100,
                  Math.round((seg.baselineUg / maxSeg) * 100),
                );
                const mitW = Math.min(
                  100,
                  Math.round((seg.mitigatedUg / maxSeg) * 100),
                );
                return (
                  <div key={seg.label}>
                    <div className="d-flex justify-content-between small mb-1">
                      <strong>{seg.label}</strong>
                      <span className="mono text-body-secondary">
                        {seg.baselineUg} µg →{' '}
                        <strong className="text-pine">{seg.mitigatedUg} µg</strong>
                      </span>
                    </div>
                    <div
                      className="progress mb-1"
                      style={{ height: 6, backgroundColor: 'transparent' }}
                    >
                      <div
                        className="progress-bar"
                        style={{
                          width: `${baseW}%`,
                          backgroundColor: 'rgba(180, 75, 36, 0.35)',
                          borderRadius: 999,
                        }}
                      />
                    </div>
                    <div
                      className="progress"
                      style={{ height: 8, backgroundColor: 'transparent' }}
                    >
                      <div
                        className="progress-bar"
                        style={{
                          width: `${mitW}%`,
                          backgroundColor: 'var(--accent-pine)',
                          borderRadius: 999,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
