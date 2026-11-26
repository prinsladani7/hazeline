import React from 'react';
import { Home, Users, RotateCcw, AlertCircle } from 'lucide-react';
import type { HouseholdProfile, VulnerableGroup } from '@shared/types';

interface HouseholdProfileFormProps {
  profile: HouseholdProfile;
  onChange: (next: HouseholdProfile) => void;
  onRequestReset?: () => void;
}

const VULNERABLE_OPTIONS: Array<{ id: VulnerableGroup; label: string }> = [
  { id: 'children', label: 'Young Children' },
  { id: 'seniors', label: 'Seniors (65+)' },
  { id: 'respiratory', label: 'Asthma / Heart' },
  { id: 'outdoor_workers', label: 'Outdoor Commuters' },
];

export const HouseholdProfileForm: React.FC<HouseholdProfileFormProps> = ({
  profile,
  onChange,
  onRequestReset,
}) => {
  function toggleGroup(group: VulnerableGroup) {
    const exists = profile.vulnerableGroups.includes(group);
    const vulnerableGroups = exists
      ? profile.vulnerableGroups.filter((g) => g !== group)
      : [...profile.vulnerableGroups, group];
    onChange({ ...profile, vulnerableGroups });
  }

  // Smart form validation warnings for high-risk combinations
  const hasSensitive = profile.vulnerableGroups.some(
    (g) => g === 'children' || g === 'seniors' || g === 'respiratory',
  );
  const indoorSolidRisk =
    (profile.cookingFuel === 'biomass_wood' ||
      profile.heatingSource === 'wood_coal') &&
    hasSensitive;
  const unventedGasRisk =
    profile.cookingFuel === 'gas_lpg' && !profile.hasVentedRangeHood;

  return (
    <aside className="card no-print">
      <div className="card-body p-3">
        <div className="d-flex align-items-center justify-content-between gap-2 pb-2 mb-3 border-bottom">
          <div className="d-flex align-items-center gap-2">
            <Home size={18} className="text-pine flex-shrink-0" />
            <div>
              <h3 className="h6 fw-bold mb-0">Household &amp; Lifestyle</h3>
              <div className="text-body-secondary" style={{ fontSize: '0.72rem' }}>
                Autosaves locally as you edit
              </div>
            </div>
          </div>
          {onRequestReset && (
            <button
              type="button"
              className="btn btn-link btn-sm text-danger p-0 text-decoration-none d-inline-flex align-items-center gap-1"
              onClick={onRequestReset}
              title="Reset household profile to defaults"
            >
              <RotateCcw size={13} /> Reset
            </button>
          )}
        </div>

        {/* Smart Form Validation Warnings */}
        {indoorSolidRisk && (
          <div className="alert alert-danger py-2 px-2 mb-3 small d-flex align-items-start gap-2">
            <AlertCircle size={15} className="flex-shrink-0 mt-1" />
            <span>
              <strong>High Indoor Risk:</strong> Solid-fuel cooking/heating with sensitive family members spikes indoor PM₂.₅ dangerously. Prioritize clean electric swaps.
            </span>
          </div>
        )}
        {!indoorSolidRisk && unventedGasRisk && (
          <div className="alert alert-warning py-2 px-2 mb-3 small d-flex align-items-start gap-2">
            <AlertCircle size={15} className="flex-shrink-0 mt-1" />
            <span>
              Gas cooking without a vented hood raises indoor NO₂; keep lids on &amp; try electric boiling.
            </span>
          </div>
        )}

        <div className="d-grid gap-3">
          <div>
            <span className="form-label-caps d-flex align-items-center gap-1">
              <Users size={11} />
              Household Sensitivities
            </span>
            <div className="d-flex flex-wrap gap-1 mt-1">
              {VULNERABLE_OPTIONS.map((opt) => {
                const active = profile.vulnerableGroups.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => toggleGroup(opt.id)}
                    className={`btn btn-sm rounded-pill py-1 px-2 ${
                      active
                        ? 'btn-outline-pine bg-pine-soft text-pine fw-semibold'
                        : 'btn-outline-secondary'
                    }`}
                    style={{ fontSize: '0.74rem' }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="row g-2">
            <div className="col-6">
              <label className="form-label-caps d-block" htmlFor="householdSize">
                People ({profile.householdSize})
              </label>
              <input
                id="householdSize"
                type="range"
                className="form-range"
                min={1}
                max={12}
                value={profile.householdSize}
                onChange={(e) =>
                  onChange({
                    ...profile,
                    householdSize: Number(e.target.value),
                  })
                }
              />
            </div>
            <div className="col-6">
              <label className="form-label-caps d-block" htmlFor="roomArea">
                Room ({profile.roomAreaM2} m²)
              </label>
              <input
                id="roomArea"
                type="range"
                className="form-range"
                min={10}
                max={120}
                step={2}
                value={profile.roomAreaM2}
                onChange={(e) =>
                  onChange({
                    ...profile,
                    roomAreaM2: Number(e.target.value),
                  })
                }
              />
            </div>
          </div>

          <div>
            <label className="form-label-caps d-block" htmlFor="housingSeal">
              Window &amp; Envelope Seal
            </label>
            <select
              id="housingSeal"
              className="form-select form-select-sm"
              value={profile.housingSeal}
              onChange={(e) =>
                onChange({
                  ...profile,
                  housingSeal: e.target.value as HouseholdProfile['housingSeal'],
                })
              }
            >
              <option value="drafty">Drafty / Older Sash (I/O ~0.65)</option>
              <option value="standard">Standard Flat (I/O ~0.45)</option>
              <option value="tight">Tightly Sealed Modern (I/O ~0.25)</option>
            </select>
          </div>

          <div>
            <label className="form-label-caps d-block" htmlFor="filtrationSetup">
              Current Filtration Setup
            </label>
            <select
              id="filtrationSetup"
              className="form-select form-select-sm"
              value={profile.filtrationSetup}
              onChange={(e) =>
                onChange({
                  ...profile,
                  filtrationSetup: e.target
                    .value as HouseholdProfile['filtrationSetup'],
                })
              }
            >
              <option value="none">No Active Air Purifier</option>
              <option value="single_hepa">Single Room HEPA (~200 CFM)</option>
              <option value="corsi_rosenthal">
                DIY Corsi-Rosenthal Cube (~450 CFM)
              </option>
              <option value="whole_home_merv13">
                Whole-Home MERV-13 / Multi-HEPA (~600 CFM)
              </option>
            </select>
          </div>

          <div>
            <label className="form-label-caps d-block" htmlFor="cookingFuel">
              Primary Cooking Fuel
            </label>
            <select
              id="cookingFuel"
              className="form-select form-select-sm"
              value={profile.cookingFuel}
              onChange={(e) =>
                onChange({
                  ...profile,
                  cookingFuel: e.target.value as HouseholdProfile['cookingFuel'],
                })
              }
            >
              <option value="gas_lpg">Gas / LPG Stove</option>
              <option value="induction_electric">Electric / Induction</option>
              <option value="biomass_wood">Solid Fuel / Wood / Biomass</option>
            </select>
          </div>

          <div className="form-check">
            <input
              id="ventedHood"
              type="checkbox"
              className="form-check-input"
              checked={profile.hasVentedRangeHood}
              onChange={(e) =>
                onChange({ ...profile, hasVentedRangeHood: e.target.checked })
              }
            />
            <label className="form-check-label small" htmlFor="ventedHood">
              Vented outdoor kitchen exhaust hood
            </label>
          </div>

          <div>
            <label className="form-label-caps d-block" htmlFor="heatingSource">
              Winter Space Heating
            </label>
            <select
              id="heatingSource"
              className="form-select form-select-sm"
              value={profile.heatingSource}
              onChange={(e) =>
                onChange({
                  ...profile,
                  heatingSource: e.target
                    .value as HouseholdProfile['heatingSource'],
                })
              }
            >
              <option value="gas_boiler">Gas Furnace / Boiler</option>
              <option value="heat_pump">Electric Heat Pump / Split AC</option>
              <option value="electric_space">Electric Space Radiator</option>
              <option value="wood_coal">Wood Stove / Coal Heater</option>
              <option value="none">No Active Space Heating</option>
            </select>
          </div>

          <div className="row g-2 align-items-end">
            <div className="col-7">
              <label className="form-label-caps d-block" htmlFor="commuteMode">
                Daily Commute
              </label>
              <select
                id="commuteMode"
                className="form-select form-select-sm"
                value={profile.commuteMode}
                onChange={(e) =>
                  onChange({
                    ...profile,
                    commuteMode: e.target.value as HouseholdProfile['commuteMode'],
                  })
                }
              >
                <option value="gas_car">Petrol Car</option>
                <option value="diesel_car">Diesel Car</option>
                <option value="two_wheeler">Motorbike / Scooter</option>
                <option value="public_transit">Bus / Metro Rail</option>
                <option value="walk_cycle">Walk / Cycle</option>
                <option value="remote">Work From Home</option>
              </select>
            </div>
            <div className="col-5">
              <label className="form-label-caps d-block" htmlFor="weeklyKm">
                {profile.weeklyCommuteKm} km/wk
              </label>
              <input
                id="weeklyKm"
                type="range"
                className="form-range"
                min={0}
                max={400}
                step={10}
                value={profile.weeklyCommuteKm}
                onChange={(e) =>
                  onChange({
                    ...profile,
                    weeklyCommuteKm: Number(e.target.value),
                  })
                }
              />
            </div>
          </div>

          <div>
            <label className="form-label-caps d-block" htmlFor="budgetTier">
              Upgrade Budget Comfort
            </label>
            <select
              id="budgetTier"
              className="form-select form-select-sm"
              value={profile.budgetTier}
              onChange={(e) =>
                onChange({
                  ...profile,
                  budgetTier: e.target.value as HouseholdProfile['budgetTier'],
                })
              }
            >
              <option value="zero_cost">Zero-Cost Habits Only ($0)</option>
              <option value="low_budget">DIY &amp; Low Budget (&lt;$100)</option>
              <option value="moderate_upgrade">
                Moderate Appliances ($100–$450)
              </option>
            </select>
          </div>

          <div className="d-grid gap-1">
            <div className="form-check">
              <input
                id="dieselGen"
                type="checkbox"
                className="form-check-input"
                checked={profile.usesDieselGenerator}
                onChange={(e) =>
                  onChange({ ...profile, usesDieselGenerator: e.target.checked })
                }
              />
              <label className="form-check-label small" htmlFor="dieselGen">
                Uses portable diesel/petrol backup generator
              </label>
            </div>

            <div className="form-check">
              <input
                id="gardenBurn"
                type="checkbox"
                className="form-check-input"
                checked={profile.burnsGardenWaste}
                onChange={(e) =>
                  onChange({ ...profile, burnsGardenWaste: e.target.checked })
                }
              />
              <label className="form-check-label small" htmlFor="gardenBurn">
                Yard leaves or trash burned nearby / at home
              </label>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
};
