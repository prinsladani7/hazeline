import React, { useState } from 'react';
import { Sparkles, CheckCircle2, ArrowRight, X } from 'lucide-react';
import type {
  HouseholdProfile,
  LocationTarget,
  VulnerableGroup,
} from '@shared/types';

interface OnboardingModalProps {
  open: boolean;
  presets: LocationTarget[];
  currentLocation: LocationTarget;
  profile: HouseholdProfile;
  onComplete: (nextLoc: LocationTarget, nextProfile: HouseholdProfile) => void;
  onDismiss: () => void;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  open,
  presets,
  currentLocation,
  profile,
  onComplete,
  onDismiss,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [draftLoc, setDraftLoc] = useState<LocationTarget>(currentLocation);
  const [draftProfile, setDraftProfile] = useState<HouseholdProfile>(profile);

  if (!open) return null;

  function toggleGroup(group: VulnerableGroup) {
    const exists = draftProfile.vulnerableGroups.includes(group);
    setDraftProfile({
      ...draftProfile,
      vulnerableGroups: exists
        ? draftProfile.vulnerableGroups.filter((g) => g !== group)
        : [...draftProfile.vulnerableGroups, group],
    });
  }

  return (
    <div
      className="modal d-block no-print"
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="Quick household setup"
      style={{ backgroundColor: 'rgba(24, 26, 29, 0.55)' }}
    >
      <div className="modal-dialog modal-dialog-centered">
        <div className="modal-content border-0 shadow-lg">
          <div className="modal-header bg-pine-soft border-bottom">
            <div>
              <div className="form-label-caps text-pine mb-0">
                Step {step} of 3 · 30-Second Setup
              </div>
              <h5 className="modal-title fw-bold d-flex align-items-center gap-2">
                <Sparkles size={18} className="text-pine" />
                Personalize HazeLine India for Your Family
              </h5>
            </div>
            <button
              type="button"
              className="btn btn-sm btn-link text-body p-1"
              onClick={onDismiss}
              aria-label="Skip setup"
            >
              <X size={18} />
            </button>
          </div>

          <div className="modal-body p-4">
            <div className="progress mb-3" style={{ height: 6 }}>
              <div
                className="progress-bar bg-success"
                style={{ width: `${(step / 3) * 100}%` }}
              />
            </div>

            {step === 1 && (
              <div className="d-grid gap-3">
                <div>
                  <label className="form-label-caps d-block">
                    🇮🇳 Select Your Indian City
                  </label>
                  <select
                    className="form-select"
                    value={draftLoc.name}
                    onChange={(e) => {
                      const found = presets.find((p) => p.name === e.target.value);
                      if (found) setDraftLoc(found);
                    }}
                  >
                    {presets.map((p) => (
                      <option key={p.name} value={p.name}>
                        {p.name} ({p.admin1 ?? 'India'})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <span className="form-label-caps d-block">
                    Who Lives With You? (Helps prioritize health advice)
                  </span>
                  <div className="d-flex flex-wrap gap-2 mt-1">
                    {(
                      [
                        ['children', '👶 Young Kids'],
                        ['seniors', '👵 Seniors (65+)'],
                        ['respiratory', '🫁 Asthma / Breathing'],
                        ['outdoor_workers', '🛵 Daily Outdoor Commute'],
                      ] as Array<[VulnerableGroup, string]>
                    ).map(([id, label]) => {
                      const active = draftProfile.vulnerableGroups.includes(id);
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => toggleGroup(id)}
                          className={`btn btn-sm rounded-pill ${
                            active
                              ? 'btn-pine'
                              : 'btn-outline-secondary bg-muted-warm border-0'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="d-grid gap-3">
                <div>
                  <label className="form-label-caps d-block">
                    🪟 Home Window Tightness
                  </label>
                  <select
                    className="form-select"
                    value={draftProfile.housingSeal}
                    onChange={(e) =>
                      setDraftProfile({
                        ...draftProfile,
                        housingSeal: e.target
                          .value as HouseholdProfile['housingSeal'],
                      })
                    }
                  >
                    <option value="drafty">Drafty / Older Windows</option>
                    <option value="standard">Standard Indian Flat / Home</option>
                    <option value="tight">Tightly Sealed AC / Modern</option>
                  </select>
                </div>

                <div>
                  <label className="form-label-caps d-block">
                    🍳 Primary Kitchen Cooking Fuel
                  </label>
                  <select
                    className="form-select"
                    value={draftProfile.cookingFuel}
                    onChange={(e) =>
                      setDraftProfile({
                        ...draftProfile,
                        cookingFuel: e.target
                          .value as HouseholdProfile['cookingFuel'],
                      })
                    }
                  >
                    <option value="gas_lpg">LPG / Piped Gas Stove</option>
                    <option value="induction_electric">
                      Electric / Induction
                    </option>
                    <option value="biomass_wood">Wood / Chulha / Biomass</option>
                  </select>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="d-grid gap-3">
                <div>
                  <label className="form-label-caps d-block">
                    🚗 Primary Daily Commute
                  </label>
                  <select
                    className="form-select"
                    value={draftProfile.commuteMode}
                    onChange={(e) =>
                      setDraftProfile({
                        ...draftProfile,
                        commuteMode: e.target
                          .value as HouseholdProfile['commuteMode'],
                      })
                    }
                  >
                    <option value="gas_car">Petrol Car</option>
                    <option value="diesel_car">Diesel Car</option>
                    <option value="two_wheeler">Two-Wheeler / Scooter</option>
                    <option value="public_transit">Metro / Bus</option>
                    <option value="walk_cycle">Walk / Cycle</option>
                    <option value="remote">Work From Home</option>
                  </select>
                </div>

                <div>
                  <label className="form-label-caps d-block">
                    😷 Mask Outside on Smog Days
                  </label>
                  <select
                    className="form-select"
                    value={draftProfile.maskType ?? 'none'}
                    onChange={(e) =>
                      setDraftProfile({
                        ...draftProfile,
                        maskType: e.target.value as HouseholdProfile['maskType'],
                      })
                    }
                  >
                    <option value="none">No Mask Yet</option>
                    <option value="surgical_cloth">Cloth / Blue Mask</option>
                    <option value="n95_kn95">Fitted N95 / KN95</option>
                  </select>
                </div>
              </div>
            )}
          </div>

          <div className="modal-footer justify-content-between bg-paper-soft">
            <button
              type="button"
              className="btn btn-link btn-sm text-body-secondary text-decoration-none"
              onClick={onDismiss}
            >
              Skip for now
            </button>
            <div className="d-flex gap-2">
              {step > 1 && (
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm"
                  onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
                >
                  Back
                </button>
              )}
              {step < 3 ? (
                <button
                  type="button"
                  className="btn btn-dark btn-sm d-inline-flex align-items-center gap-1"
                  onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
                >
                  Next <ArrowRight size={14} />
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-pine btn-sm d-inline-flex align-items-center gap-1"
                  onClick={() => onComplete(draftLoc, draftProfile)}
                >
                  <CheckCircle2 size={15} /> Build My Clean-Air Plan
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

