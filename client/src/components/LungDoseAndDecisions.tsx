import React from 'react';
import {
  Activity,
  ShieldCheck,
  AlertTriangle,
  OctagonAlert,
  Footprints,
  Bike,
  DoorOpen,
  Flame,
  Moon,
  Home,
  Utensils,
  Trees,
} from 'lucide-react';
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

const VERDICT_ICONS: Record<string, React.ComponentType<{ size?: number }>> = {
  school_walk: Footprints,
  outdoor_cardio: Bike,
  open_windows: DoorOpen,
  cooking_exhaust: Flame,
};

function segmentMeta(label: string) {
  if (label.startsWith('Sleep')) {
    return { Icon: Moon, cls: 'bg-violet-soft text-violet', bar: '#6d28d9' };
  }
  if (label.startsWith('Home')) {
    return { Icon: Home, cls: 'bg-sky-soft text-sky', bar: '#0369a1' };
  }
  if (label.startsWith('Cooking')) {
    return { Icon: Utensils, cls: 'bg-ochre-soft text-ochre', bar: '#b45309' };
  }
  return { Icon: Trees, cls: 'bg-pine-soft text-pine', bar: '#15803d' };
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
        cardCls: 'bg-pine-soft border-success',
        pillCls: 'text-bg-success',
        iconBg: '#15803d',
        label: '✅ Safe Now',
        StatusIcon: ShieldCheck,
      };
    }
    if (status === 'caution') {
      return {
        cardCls: 'bg-ochre-soft border-warning',
        pillCls: 'text-bg-warning',
        iconBg: '#b45309',
        label: '⚠️ Be Careful',
        StatusIcon: AlertTriangle,
      };
    }
    return {
      cardCls: 'bg-crimson-soft border-danger',
      pillCls: 'text-bg-danger',
      iconBg: '#b91c1c',
      label: '⛔ Skip / Protect',
      StatusIcon: OctagonAlert,
    };
  };

  return (
    <div className="d-grid gap-3">
      {/* Traffic-Light Daily Decision Guide */}
      <section className="card">
        <div className="card-body p-3 p-md-4">
          <div className="mb-3">
            <div className="form-label-caps text-sky mb-0">
              Quick Traffic-Light Guide
            </div>
            <h3 className="h4 mb-0">
              What Is Safe for Your Family Right Now?
            </h3>
          </div>

          <div className="row g-2">
            {verdicts.map((v) => {
              const st = badgeStyle(v.status);
              const ActIcon = VERDICT_ICONS[v.id] ?? ShieldCheck;
              return (
                <div key={v.id} className="col-12 col-md-6">
                  <div className={`p-3 rounded-3 border h-100 ${st.cardCls}`}>
                    <div className="d-flex justify-content-between align-items-center gap-2">
                      <div className="d-flex align-items-center gap-2">
                        <span
                          className="icon-tile text-white"
                          style={{ backgroundColor: st.iconBg }}
                        >
                          <ActIcon size={17} />
                        </span>
                        <strong className="small">{v.activity}</strong>
                      </div>
                      <span
                        className={`badge rounded-pill ${st.pillCls}`}
                        style={{ fontSize: '0.72rem' }}
                      >
                        {st.label}
                      </span>
                    </div>
                    <p className="mb-0 mt-2 small text-body">{v.guidance}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Color-Coded Daily Lung Burden Visualizer */}
      {dose && (
        <section className="card">
          <div className="card-body p-3 p-md-4">
            <div className="d-flex justify-content-between align-items-start flex-wrap gap-2">
              <div className="d-flex align-items-center gap-2">
                <span className="icon-tile bg-terracotta-soft text-terracotta">
                  <Activity size={19} />
                </span>
                <div>
                  <div className="form-label-caps text-terracotta mb-0">
                    Daily Breathing Tracker
                  </div>
                  <h3 className="h4 mb-0">
                    Where Does Pollution Enter Your Lungs Today?
                  </h3>
                </div>
              </div>

              <div className="text-md-end">
                <div className="mono small text-body-secondary">
                  Without mask/filter: <del>{dose.baselineTotalUgDay} µg</del>
                </div>
                <span className="badge rounded-pill text-bg-success fs-6 mono">
                  {dose.mitigatedTotalUgDay} µg/day (-{dose.doseReductionPct}%)
                </span>
              </div>
            </div>

            <div className="row g-2 mt-3 p-2 rounded-3 bg-muted-warm no-print">
              <div className="col-12 col-md-4">
                <label className="form-label-caps d-block" htmlFor="outdoorMinutes">
                  🚶 Time Outside ({profile.outdoorMinutesPerDay ?? 45} min)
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
                  🏃 Activity Speed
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
                  <option value="light_commute">🚌 Bus / Car / Easy</option>
                  <option value="walking">🚶 Brisk Walk (2× breathing)</option>
                  <option value="cycling_run">
                    🚴 Run / Cycle (5–8× breathing)
                  </option>
                </select>
              </div>

              <div className="col-12 col-sm-6 col-md-4">
                <label className="form-label-caps d-block" htmlFor="maskType">
                  😷 Mask Outside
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
                  <option value="none">No Mask (0% blocked)</option>
                  <option value="surgical_cloth">
                    Cloth / Blue Mask (~35% blocked)
                  </option>
                  <option value="n95_kn95">
                    N95 / KN95 Mask (~90% blocked)
                  </option>
                </select>
              </div>
            </div>

            <div className="d-grid gap-3 mt-3">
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
                const meta = segmentMeta(seg.label);
                const SegIcon = meta.Icon;

                return (
                  <div key={seg.label} className="p-2 px-3 rounded-3 border bg-paper-soft">
                    <div className="d-flex justify-content-between align-items-center small mb-2">
                      <div className="d-flex align-items-center gap-2">
                        <span className={`icon-tile ${meta.cls}`}>
                          <SegIcon size={16} />
                        </span>
                        <strong>{seg.label}</strong>
                      </div>
                      <span className="mono text-body-secondary">
                        <del>{seg.baselineUg} µg</del> →{' '}
                        <strong className="text-pine">{seg.mitigatedUg} µg</strong>
                      </span>
                    </div>
                    <div className="progress mb-1" style={{ height: 6 }}>
                      <div
                        className="progress-bar"
                        style={{
                          width: `${baseW}%`,
                          backgroundColor: '#dc262655',
                        }}
                      />
                    </div>
                    <div className="progress" style={{ height: 9 }}>
                      <div
                        className="progress-bar"
                        style={{
                          width: `${mitW}%`,
                          backgroundColor: meta.bar,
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
