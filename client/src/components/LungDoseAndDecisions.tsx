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
        bg: 'var(--accent-pine-soft)',
        fg: 'var(--accent-pine)',
        label: 'Safe Now',
        Icon: ShieldCheck,
      };
    }
    if (status === 'caution') {
      return {
        bg: 'var(--accent-ochre-soft)',
        fg: 'var(--accent-ochre)',
        label: 'Caution',
        Icon: AlertTriangle,
      };
    }
    return {
      bg: 'var(--accent-terracotta-soft)',
      fg: 'var(--accent-terracotta)',
      label: 'Avoid',
      Icon: XCircle,
    };
  };

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      {/* Instant Go / Caution / Avoid Decision Strip */}
      <section className="card" style={{ padding: 20 }}>
        <div style={{ marginBottom: 12 }}>
          <div
            style={{
              fontSize: 11.5,
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              color: 'var(--text-muted)',
            }}
          >
            Right-Now Behavioral Guidance
          </div>
          <h3 style={{ fontSize: 20, marginTop: 2 }}>
            Should Your Family Do These Activities Today?
          </h3>
        </div>

        <div className="grid-2">
          {verdicts.map((v) => {
            const st = badgeStyle(v.status);
            const Icon = st.Icon;
            return (
              <div
                key={v.id}
                style={{
                  padding: 13,
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--border-hairline)',
                  background: 'var(--bg-paper)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <strong style={{ fontSize: 14 }}>{v.activity}</strong>
                  <span
                    className="pill"
                    style={{ background: st.bg, color: st.fg, fontSize: 11 }}
                  >
                    <Icon size={12} /> {st.label}
                  </span>
                </div>
                <p
                  style={{
                    margin: '6px 0 0',
                    fontSize: 12.5,
                    color: 'var(--text-secondary)',
                  }}
                >
                  {v.guidance}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 24-Hour Respiratory Lung-Dose Waterfall Simulator */}
      {dose && (
        <section className="card" style={{ padding: 20 }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              flexWrap: 'wrap',
              gap: 12,
            }}
          >
            <div>
              <div
                style={{
                  fontSize: 11.5,
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                  color: 'var(--text-muted)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <Activity size={13} color="var(--accent-terracotta)" />
                EPA Minute-Ventilation Exposure Model
              </div>
              <h3 style={{ fontSize: 21, marginTop: 3 }}>
                24-Hour Lung-Dose Breakdown (µg PM₂.₅ Inhaled)
              </h3>
              <p
                style={{
                  margin: '3px 0 0',
                  fontSize: 12.5,
                  color: 'var(--text-secondary)',
                }}
              >
                Vigorous outdoor effort raises breathing rate 5–8×; see which part of the day dominates your actual lung burden.
              </p>
            </div>

            <div style={{ textAlign: 'right' }}>
              <div className="mono" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                Unprotected: <del>{dose.baselineTotalUgDay} µg</del>
              </div>
              <div
                className="mono"
                style={{
                  fontSize: 22,
                  fontWeight: 700,
                  color: 'var(--accent-pine)',
                }}
              >
                {dose.mitigatedTotalUgDay} µg/day (-{dose.doseReductionPct}%)
              </div>
            </div>
          </div>

          {/* Interactive Exertion & Mask Controls */}
          <div
            className="grid-3 no-print"
            style={{
              marginTop: 14,
              padding: 12,
              borderRadius: 'var(--radius-md)',
              background: 'var(--bg-surface-muted)',
            }}
          >
            <div>
              <label className="field-label" htmlFor="outdoorMinutes">
                Time Outdoors Today ({profile.outdoorMinutesPerDay ?? 45} min)
              </label>
              <input
                id="outdoorMinutes"
                type="range"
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
                style={{ width: '100%', accentColor: 'var(--accent-pine)' }}
              />
            </div>

            <div>
              <label className="field-label" htmlFor="outdoorExertion">
                Outdoor Exertion Level
              </label>
              <select
                id="outdoorExertion"
                className="select"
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
                <option value="cycling_run">
                  Cycling / Jogging (50 L/min)
                </option>
              </select>
            </div>

            <div>
              <label className="field-label" htmlFor="maskType">
                Outdoor Respirator
              </label>
              <select
                id="maskType"
                className="select"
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

          {/* 4-Segment Comparative Bars */}
          <div style={{ display: 'grid', gap: 10, marginTop: 14 }}>
            {dose.segments.map((seg) => {
              const maxSeg = Math.max(
                20,
                ...dose.segments.map((s) => s.baselineUg),
              );
              const baseW = Math.min(100, Math.round((seg.baselineUg / maxSeg) * 100));
              const mitW = Math.min(100, Math.round((seg.mitigatedUg / maxSeg) * 100));
              return (
                <div key={seg.label}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: 12.5,
                      marginBottom: 4,
                    }}
                  >
                    <strong>{seg.label}</strong>
                    <span className="mono" style={{ color: 'var(--text-secondary)' }}>
                      {seg.baselineUg} µg →{' '}
                      <strong style={{ color: 'var(--accent-pine)' }}>
                        {seg.mitigatedUg} µg
                      </strong>
                    </span>
                  </div>
                  <div
                    style={{
                      display: 'grid',
                      gap: 3,
                    }}
                  >
                    <div
                      style={{
                        height: 6,
                        width: `${baseW}%`,
                        background: 'rgba(180, 75, 36, 0.35)',
                        borderRadius: 999,
                      }}
                    />
                    <div
                      style={{
                        height: 8,
                        width: `${mitW}%`,
                        background: 'var(--accent-pine)',
                        borderRadius: 999,
                        transition: 'width 0.2s ease',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};

