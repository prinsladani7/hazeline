import React from 'react';
import { Home, Users } from 'lucide-react';
import type { HouseholdProfile, VulnerableGroup } from '@shared/types';

interface HouseholdProfileFormProps {
  profile: HouseholdProfile;
  onChange: (next: HouseholdProfile) => void;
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
}) => {
  function toggleGroup(group: VulnerableGroup) {
    const exists = profile.vulnerableGroups.includes(group);
    const vulnerableGroups = exists
      ? profile.vulnerableGroups.filter((g) => g !== group)
      : [...profile.vulnerableGroups, group];
    onChange({ ...profile, vulnerableGroups });
  }

  return (
    <aside className="card no-print" style={{ padding: 18 }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          paddingBottom: 12,
          borderBottom: '1px solid var(--border-hairline)',
        }}
      >
        <Home size={18} color="var(--accent-pine)" />
        <div>
          <h3 style={{ fontSize: 19 }}>Household &amp; Lifestyle</h3>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            Tailors indoor physics, routines &amp; GenAI plan
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gap: 13, marginTop: 14 }}>
        {/* Vulnerable Groups */}
        <div>
          <span className="field-label">
            <Users size={11} style={{ marginRight: 4, verticalAlign: 'middle' }} />
            Household Sensitivities
          </span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {VULNERABLE_OPTIONS.map((opt) => {
              const active = profile.vulnerableGroups.includes(opt.id);
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => toggleGroup(opt.id)}
                  style={{
                    border: `1px solid ${active ? 'var(--accent-pine)' : 'var(--border-strong)'}`,
                    background: active
                      ? 'var(--accent-pine-soft)'
                      : 'var(--bg-surface)',
                    color: active ? 'var(--accent-pine)' : 'var(--text-secondary)',
                    borderRadius: 999,
                    padding: '4px 10px',
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <div>
            <label className="field-label" htmlFor="householdSize">
              People ({profile.householdSize})
            </label>
            <input
              id="householdSize"
              type="range"
              min={1}
              max={12}
              value={profile.householdSize}
              onChange={(e) =>
                onChange({
                  ...profile,
                  householdSize: Number(e.target.value),
                })
              }
              style={{ width: '100%', accentColor: 'var(--accent-pine)' }}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="roomArea">
              Main Room ({profile.roomAreaM2} m²)
            </label>
            <input
              id="roomArea"
              type="range"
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
              style={{ width: '100%', accentColor: 'var(--accent-pine)' }}
            />
          </div>
        </div>

        <div>
          <label className="field-label" htmlFor="housingSeal">
            Window &amp; Envelope Seal
          </label>
          <select
            id="housingSeal"
            className="select"
            value={profile.housingSeal}
            onChange={(e) =>
              onChange({
                ...profile,
                housingSeal: e.target.value as HouseholdProfile['housingSeal'],
              })
            }
          >
            <option value="drafty">Drafty / Older Sash (I/O ~0.65)</option>
            <option value="standard">Standard Apartment (I/O ~0.45)</option>
            <option value="tight">Tightly Sealed Modern (I/O ~0.25)</option>
          </select>
        </div>

        <div>
          <label className="field-label" htmlFor="filtrationSetup">
            Current Filtration Setup
          </label>
          <select
            id="filtrationSetup"
            className="select"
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
          <label className="field-label" htmlFor="cookingFuel">
            Primary Cooking Fuel
          </label>
          <select
            id="cookingFuel"
            className="select"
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

        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            fontSize: 13,
            cursor: 'pointer',
          }}
        >
          <input
            type="checkbox"
            checked={profile.hasVentedRangeHood}
            onChange={(e) =>
              onChange({ ...profile, hasVentedRangeHood: e.target.checked })
            }
          />
          Vented outdoor kitchen exhaust hood
        </label>

        <div>
          <label className="field-label" htmlFor="heatingSource">
            Winter Space Heating
          </label>
          <select
            id="heatingSource"
            className="select"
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

        <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: 10 }}>
          <div>
            <label className="field-label" htmlFor="commuteMode">
              Daily Commute
            </label>
            <select
              id="commuteMode"
              className="select"
              value={profile.commuteMode}
              onChange={(e) =>
                onChange({
                  ...profile,
                  commuteMode: e.target.value as HouseholdProfile['commuteMode'],
                })
              }
            >
              <option value="gas_car">Gasoline Car</option>
              <option value="diesel_car">Diesel Car</option>
              <option value="two_wheeler">Motorbike / Scooter</option>
              <option value="public_transit">Bus / Metro Rail</option>
              <option value="walk_cycle">Walk / Cycle</option>
              <option value="remote">Work From Home</option>
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="weeklyKm">
              {profile.weeklyCommuteKm} km / week
            </label>
            <input
              id="weeklyKm"
              type="range"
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
              style={{ width: '100%', accentColor: 'var(--accent-pine)', marginTop: 8 }}
            />
          </div>
        </div>

        <div>
          <label className="field-label" htmlFor="budgetTier">
            Upgrade Budget Comfort
          </label>
          <select
            id="budgetTier"
            className="select"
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

        <div style={{ display: 'grid', gap: 6, paddingTop: 4 }}>
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              fontSize: 13,
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={profile.usesDieselGenerator}
              onChange={(e) =>
                onChange({ ...profile, usesDieselGenerator: e.target.checked })
              }
            />
            Uses portable diesel/petrol backup generator
          </label>

          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              fontSize: 13,
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={profile.burnsGardenWaste}
              onChange={(e) =>
                onChange({ ...profile, burnsGardenWaste: e.target.checked })
              }
            />
            Yard leaves or trash burned nearby / at home
          </label>
        </div>
      </div>
    </aside>
  );
};

