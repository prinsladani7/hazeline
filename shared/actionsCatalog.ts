import type {
  AirQualitySnapshot,
  HouseholdProfile,
  InterventionAction,
} from './types.js';
import { auditIndoorExposure } from './indoorModel.js';

interface ActionBlueprint {
  id: string;
  title: string;
  pillar: InterventionAction['pillar'];
  effort: InterventionAction['effort'];
  costTier: InterventionAction['costTier'];
  summary: string;
  mechanism: string;
  steps: string[];
  upfrontCostUsd: number;
  monthlyNetSavingsUsd: number;
  evaluate: (
    profile: HouseholdProfile,
    snapshot: AirQualitySnapshot,
  ) => {
    applicabilityScore: number;
    neighborhoodPm25AvoidedGWeek: number;
    co2eAvoidedKgMonth: number;
    directImpactExplanation: string;
  };
}

export const ACTION_BLUEPRINTS: ActionBlueprint[] = [
  {
    id: 'diy_corsi_rosenthal',
    title: 'Build a 4-Filter Corsi-Rosenthal Air Cube',
    pillar: 'indoor',
    effort: 'weekend_project',
    costTier: 'low_budget',
    summary:
      'Tape four MERV-13 HVAC filters and a 20-inch box fan into a sealed cube with a cardboard shroud for 450 CFM of smog scrubbing.',
    mechanism:
      'High-surface-area MERV-13 media traps 85-90% of PM2.5 per pass at low static pressure, cutting indoor particle half-life to under 12 minutes.',
    steps: [
      'Buy four 20x20x1 MERV-13 pleated filters, one standard 20-inch box fan, and duct tape.',
      'Tape arrows pointing INWARD on all 4 filter walls around a cardboard bottom square.',
      'Mount the fan blowing UPWARD and tape a circular cardboard shroud over corner gaps.',
      'Run on Medium during high-smog hours (18:00-10:00) in the primary living/sleeping zone.',
    ],
    upfrontCostUsd: 75,
    monthlyNetSavingsUsd: 12,
    evaluate: (profile, snapshot) => {
      const needsUpgrade =
        profile.filtrationSetup === 'none' || profile.filtrationSetup === 'single_hepa';
      const hasVulnerable = profile.vulnerableGroups.length > 0;
      const smogSeverity = Math.min(100, (snapshot.current.pm25 / 120) * 60);
      const score =
        (needsUpgrade ? 45 : 15) + (hasVulnerable ? 20 : 8) + smogSeverity * 0.6;
      return {
        applicabilityScore: Math.round(Math.min(100, score)),
        neighborhoodPm25AvoidedGWeek: 0,
        co2eAvoidedKgMonth: 0,
        directImpactExplanation:
          'Delivers ~450 CFM (765 m3/h) of clean air at roughly one-quarter the cost of a comparable commercial HEPA unit, slashing indoor PM2.5 infiltration by 55-75%.',
      };
    },
  },
  {
    id: 'weatherstrip_door_seal',
    title: 'Seal Window Sash Gaps & Door Sweeps',
    pillar: 'indoor',
    effort: 'weekend_project',
    costTier: 'zero_cost',
    summary:
      'Block perimeter air leaks with silicone V-strip tape or rolled damp towels along drafty thresholds during inversion nights.',
    mechanism:
      'Reduces building air exchange from leaky winter drafts (I/O ~0.65) toward a tight envelope (~0.30-0.42), doubling the efficiency of indoor filtration.',
    steps: [
      'Hold an incense stick or tissue near window frames on windy evenings to locate drafts.',
      'Apply foam or silicone weatherstripping to sliding tracks and exterior door frames.',
      'Place a weighted draft snake at bedroom door bottoms when running a purifier inside.',
    ],
    upfrontCostUsd: 14,
    monthlyNetSavingsUsd: 18,
    evaluate: (profile, snapshot) => {
      const sealBonus =
        profile.housingSeal === 'drafty'
          ? 55
          : profile.housingSeal === 'standard'
            ? 35
            : 10;
      const smogBonus = snapshot.current.pm25 > 35 ? 30 : 12;
      return {
        applicabilityScore: Math.min(100, sealBonus + smogBonus),
        neighborhoodPm25AvoidedGWeek: 0,
        co2eAvoidedKgMonth: profile.heatingSource === 'none' ? 0 : 18,
        directImpactExplanation:
          'Cuts outdoor smog seepage through cracks and trims winter space-heating heat loss by ~10-15%.',
      };
    },
  },
  {
    id: 'range_hood_lid_protocol',
    title: 'Vented Cooking + Lid-On Low-Fume Protocol',
    pillar: 'indoor',
    effort: 'quick_habit',
    costTier: 'zero_cost',
    summary:
      'Pre-start your exhaust fan 3 minutes before igniting burners, cook on back burners with lids on, and avoid high-smoke searing on smog alerts.',
    mechanism:
      'Oil aerosols and gas NO2 plumes stratify rapidly at ceiling height; pre-establishing exhaust draw captures up to 68% of ultrafine particles before they diffuse.',
    steps: [
      'Switch on the vented range hood (or crack a kitchen-only window with door closed) before lighting the burner.',
      'Keep lids on simmering pots and shift sautéing to back burners directly under the hood canopy.',
      'Leave exhaust running for 10 minutes after turning off heat.',
    ],
    upfrontCostUsd: 0,
    monthlyNetSavingsUsd: 0,
    evaluate: (profile, snapshot) => {
      const cookingRisk =
        profile.cookingFuel === 'biomass_wood'
          ? 60
          : profile.cookingFuel === 'gas_lpg'
            ? 45
            : 25;
      const hoodPenalty = profile.hasVentedRangeHood ? 15 : 30;
      const smogBoost = snapshot.current.pm25 > 55 ? 20 : 10;
      return {
        applicabilityScore: Math.min(100, cookingRisk + hoodPenalty + smogBoost),
        neighborhoodPm25AvoidedGWeek: 0,
        co2eAvoidedKgMonth: 2,
        directImpactExplanation:
          'Prevents cooking from pushing indoor PM2.5 higher than the polluted street outside—saving 10-20 ug/m3 of 24h indoor exposure.',
      };
    },
  },
  {
    id: 'wet_mop_dust_suppression',
    title: 'Replace Dry Sweeping with Damp Microfiber Mopping',
    pillar: 'indoor',
    effort: 'quick_habit',
    costTier: 'zero_cost',
    summary:
      'Stop dry-sweeping settled winter soot and road dust; wipe hard floors and window sills with damp microfiber cloths instead.',
    mechanism:
      'Dry brooms re-suspend settled PM2.5-PM10 heavy metals and tire-wear dust back into the breathing zone of crawling infants and seated family members.',
    steps: [
      'Leave outdoor shoes at an entryway mat to stop tracking tire/brake dust inside.',
      'Use a damp microfiber mop on high-traffic floors every 2-3 days during smog episodes.',
      'Wipe window sills where inversion soot accumulates.',
    ],
    upfrontCostUsd: 0,
    monthlyNetSavingsUsd: 0,
    evaluate: (profile, snapshot) => {
      const hasKids = profile.vulnerableGroups.includes('children') ? 28 : 10;
      const dustFactor = snapshot.current.pm10 > 60 ? 40 : 22;
      return {
        applicabilityScore: Math.min(100, 20 + hasKids + dustFactor),
        neighborhoodPm25AvoidedGWeek: 0,
        co2eAvoidedKgMonth: 0,
        directImpactExplanation:
          'Eliminates indoor dust resuspension spikes (~5-15 ug/m3) without requiring new appliances.',
      };
    },
  },
  {
    id: 'timed_afternoon_purge',
    title: 'Sync Errands & Window Flushing to Mixing Windows',
    pillar: 'routine',
    effort: 'quick_habit',
    costTier: 'zero_cost',
    summary:
      'Avoid morning/evening inversion walks; schedule essential outdoor errands and 15-minute CO2 window purges only during peak afternoon boundary-layer lift.',
    mechanism:
      'Thermal inversions compress street-level exhaust into a shallow 100-200m lid at dawn and dusk; midday solar mixing expands volume by 3-5x, dropping dose per breath.',
    steps: [
      'Check HazeLine’s hourly boundary-layer chart before morning commutes or school runs.',
      'Shift outdoor exercise or brisk walking to the afternoon window (or move indoors if PM2.5 > 100).',
      'Wear a snug N95/KF94 during unavoidable morning/evening rush-hour exposure.',
    ],
    upfrontCostUsd: 0,
    monthlyNetSavingsUsd: 0,
    evaluate: (profile, snapshot) => {
      const trappedCount = snapshot.hourly
        .slice(0, 24)
        .filter((h) => h.inversionRisk === 'trapped').length;
      const outdoorExposure =
        profile.vulnerableGroups.includes('outdoor_workers') ||
        profile.commuteMode === 'walk_cycle' ||
        profile.commuteMode === 'two_wheeler'
          ? 30
          : 18;
      return {
        applicabilityScore: Math.min(100, 35 + trappedCount * 2 + outdoorExposure),
        neighborhoodPm25AvoidedGWeek: 0,
        co2eAvoidedKgMonth: 0,
        directImpactExplanation:
          'Reduces inhaled respiratory dose during outdoor errands by 30-55% simply by avoiding peak inversion concentration hours.',
      };
    },
  },
  {
    id: 'trip_chaining_no_idle',
    title: 'Chain Cold-Start Errands & Enforce Zero-Idling',
    pillar: 'routine',
    effort: 'quick_habit',
    costTier: 'zero_cost',
    summary:
      'Bundle short neighborhood trips into one warm-engine loop and turn off the ignition whenever parked over 30 seconds.',
    mechanism:
      'Cold catalytic converters take 2-4 minutes to reach light-off temperature; cold starts emit 3-5x more unburned hydrocarbons, NOx, and primary PM2.5 per km.',
    steps: [
      'Combine grocery, pharmacy, and school pickups into a single outbound-to-return loop.',
      'Turn off the engine while waiting outside schools or rail crossings (restarting uses less fuel than 10s of idling).',
      'Check tire pressure monthly to cut rolling resistance and brake/tire particulate wear.',
    ],
    upfrontCostUsd: 0,
    monthlyNetSavingsUsd: 16,
    evaluate: (profile) => {
      const isDriver =
        profile.commuteMode === 'gas_car' ||
        profile.commuteMode === 'diesel_car' ||
        profile.commuteMode === 'two_wheeler';
      if (!isDriver || profile.weeklyCommuteKm < 10) {
        return {
          applicabilityScore: 18,
          neighborhoodPm25AvoidedGWeek: 0.4,
          co2eAvoidedKgMonth: 3,
          directImpactExplanation:
            'Even occasional shared rides benefit from zero-idling outside school drop-off zones.',
        };
      }
      const pmFactor = profile.commuteMode === 'diesel_car' ? 0.045 : 0.015;
      const gWeek = Math.round(profile.weeklyCommuteKm * 0.25 * pmFactor * 10) / 10;
      const co2Month = Math.round(profile.weeklyCommuteKm * 0.22 * 0.185 * 4.3);
      return {
        applicabilityScore: 84,
        neighborhoodPm25AvoidedGWeek: Math.max(0.8, gWeek),
        co2eAvoidedKgMonth: Math.max(8, co2Month),
        directImpactExplanation:
          'Eliminating 2-3 cold starts per week cuts neighborhood tailpipe particulates right along residential streets and saves ~15-20% on urban fuel burn.',
      };
    },
  },
  {
    id: 'transit_carpool_shift',
    title: 'Shift 2 Commute Days to Rail/Bus or Neighbor Carpool',
    pillar: 'routine',
    effort: 'quick_habit',
    costTier: 'zero_cost',
    summary:
      'Replace two solo car commutes each week with metro/bus transit or a shared neighborhood carpool.',
    mechanism:
      'Solo ICE commutes emit ~185 g CO2e/km plus brake & tire PM2.5; shifting 40% of weekly distance to shared transit cuts per-person emissions by ~70%.',
    steps: [
      'Identify 2 fixed weekdays when weather/schedule align with transit or a coworker carpool.',
      'Pair transit walks with an N95 mask on Red/Purple AQI days.',
      'Use a neighborhood carpool chat for recurring school or station runs.',
    ],
    upfrontCostUsd: 0,
    monthlyNetSavingsUsd: 38,
    evaluate: (profile) => {
      const isCar =
        profile.commuteMode === 'gas_car' || profile.commuteMode === 'diesel_car';
      if (!isCar || profile.weeklyCommuteKm < 15) {
        return {
          applicabilityScore: 22,
          neighborhoodPm25AvoidedGWeek: 0.5,
          co2eAvoidedKgMonth: 4,
          directImpactExplanation:
            'Already using low-car commute modes; sharing occasional weekend trips still trims neighborhood traffic.',
        };
      }
      const shiftedKm = profile.weeklyCommuteKm * 0.4;
      const pmPerKm = profile.commuteMode === 'diesel_car' ? 0.028 : 0.008;
      const gWeek = Math.round(shiftedKm * pmPerKm * 10) / 10;
      const co2Month = Math.round(shiftedKm * 0.135 * 4.3);
      return {
        applicabilityScore: 89,
        neighborhoodPm25AvoidedGWeek: Math.max(1.2, gWeek),
        co2eAvoidedKgMonth: Math.max(14, co2Month),
        directImpactExplanation: `Shifting ${Math.round(shiftedKm)} km/week off solo driving avoids ~${co2Month} kg CO2e/month and cuts street-level tire & exhaust PM2.5.`,
      };
    },
  },
  {
    id: 'induction_kettle_swap',
    title: 'Move Tea, Boiling & Simmering to an Electric Induction Plate',
    pillar: 'alternative',
    effort: 'equipment_swap',
    costTier: 'low_budget',
    summary:
      'Offload daily water boiling, morning tea, and slow simmers from open gas flames onto a single portable induction burner or electric kettle.',
    mechanism:
      'Gas burners transfer only ~45% of heat to pots while releasing NO2 and ultrafine particles indoors; induction transfers ~85% directly to cookware with zero indoor combustion.',
    steps: [
      'Place a 1800W single-zone induction cooktop (or electric kettle) on the counter next to your stove.',
      'Handle all boiling, rice/dal pressure cooking, and morning beverages electrically.',
      'Reserve gas burners only for dishes requiring specialty non-magnetic pans.',
    ],
    upfrontCostUsd: 55,
    monthlyNetSavingsUsd: 9,
    evaluate: (profile) => {
      if (profile.cookingFuel === 'induction_electric') {
        return {
          applicabilityScore: 12,
          neighborhoodPm25AvoidedGWeek: 0,
          co2eAvoidedKgMonth: 0,
          directImpactExplanation:
            'You already cook electrically—maintaining high-efficiency induction keeps indoor NO2 near zero.',
        };
      }
      const score = profile.cookingFuel === 'gas_lpg' ? 88 : 76;
      return {
        applicabilityScore: score,
        neighborhoodPm25AvoidedGWeek: 1.8,
        co2eAvoidedKgMonth: 19,
        directImpactExplanation:
          'Eliminates ~60% of routine indoor NO2 and ultrafine burner emissions while cutting cooking energy waste nearly in half.',
      };
    },
  },
  {
    id: 'clean_cookstove_shift',
    title: 'Transition Indoor Solid-Fuel Cooking to Electric/LPG',
    pillar: 'alternative',
    effort: 'equipment_swap',
    costTier: 'moderate_upgrade',
    summary:
      'Replace indoor wood, coal, or dung-cake cooking with an electric pressure cooker + induction setup or clean-burning cylinder.',
    mechanism:
      'Solid-fuel combustion emits 5,000-10,000+ mg PM2.5 per kg fuel—often 100x cleaner when shifted to induction/electric pressure cooking.',
    steps: [
      'Adopt an electric pressure cooker for staples (beans, stews, grains) to slash kWh demand.',
      'Pair with a single induction hotplate for flatbreads and curries.',
      'Never burn wet wood or painted scrap indoors during winter cold snaps.',
    ],
    upfrontCostUsd: 110,
    monthlyNetSavingsUsd: 14,
    evaluate: (profile) => {
      if (profile.cookingFuel !== 'biomass_wood') {
        return {
          applicabilityScore: 8,
          neighborhoodPm25AvoidedGWeek: 0,
          co2eAvoidedKgMonth: 0,
          directImpactExplanation:
            'Already transitioned away from solid biomass cooking fuels.',
        };
      }
      return {
        applicabilityScore: 99,
        neighborhoodPm25AvoidedGWeek: 95,
        co2eAvoidedKgMonth: 62,
        directImpactExplanation:
          'Single highest-impact indoor & neighborhood change: prevents ~95 g/week of smoke particulates and protects children/cooks from extreme indoor PM2.5.',
      };
    },
  },
  {
    id: 'heat_pump_electric_zoning',
    title: 'Retire Wood/Coal Space Heaters for Zoned Electric Heating',
    pillar: 'alternative',
    effort: 'equipment_swap',
    costTier: 'moderate_upgrade',
    summary:
      'Close off unused rooms and heat occupied bedrooms with a thermostatic oil-filled radiator or inverter heat pump instead of wood/coal/kerosene.',
    mechanism:
      'A single household wood or coal stove can emit as much street-level PM2.5 per evening as hundreds of modern cars during an atmospheric inversion.',
    steps: [
      'Consolidate family evening time in one insulated living zone.',
      'Use a thermostatic electric oil-filled radiator or inverter split-AC heat mode.',
      'Suspend decorative fireplace burning on Moderate/Unhealthy AQI alerts.',
    ],
    upfrontCostUsd: 140,
    monthlyNetSavingsUsd: 10,
    evaluate: (profile) => {
      const isSolid = profile.heatingSource === 'wood_coal';
      const isGas = profile.heatingSource === 'gas_boiler';
      return {
        applicabilityScore: isSolid ? 98 : isGas ? 62 : 18,
        neighborhoodPm25AvoidedGWeek: isSolid ? 140 : isGas ? 3.5 : 0.5,
        co2eAvoidedKgMonth: isSolid ? 88 : isGas ? 34 : 5,
        directImpactExplanation: isSolid
          ? 'Eliminates ~140 g/week of direct residential wood/coal soot into your street’s cold inversion layer.'
          : 'Zoned heat-pump/electric warmth trims winter fossil heating demand by ~34 kg CO2e/month.',
      };
    },
  },
  {
    id: 'compost_no_leaf_burning',
    title: 'Zero Open Waste & Leaf Burning — Neighborhood Mulch Pledge',
    pillar: 'community',
    effort: 'civic_action',
    costTier: 'zero_cost',
    summary:
      'Replace winter yard-leaf and trash burning with cold-pile composting or coordinated municipal green-waste collection.',
    mechanism:
      'Open smoldering of just 5 kg of dry leaves releases ~50-75 g of PM2.5 and dioxins directly into the stagnant evening boundary layer.',
    steps: [
      'Bag dry leaves for mulch or start a simple wire-mesh backyard compost bin.',
      'Coordinate a single weekly green-waste pickup with 5-10 neighboring households.',
      'Share HazeLine’s printable winter-smog bulletin in your neighborhood chat group.',
    ],
    upfrontCostUsd: 0,
    monthlyNetSavingsUsd: 6,
    evaluate: (profile, snapshot) => {
      const score = profile.burnsGardenWaste
        ? 97
        : snapshot.current.pm25 > 65
          ? 70
          : 46;
      const gWeek = profile.burnsGardenWaste ? 58 : 12;
      return {
        applicabilityScore: score,
        neighborhoodPm25AvoidedGWeek: gWeek,
        co2eAvoidedKgMonth: profile.burnsGardenWaste ? 28 : 8,
        directImpactExplanation: profile.burnsGardenWaste
          ? 'Stopping one weekly burn pile prevents ~58 g of primary PM2.5—roughly equal to taking a dozen cars off your block during inversion nights.'
          : 'Organizing a street-wide no-burn pledge curbs evening smoke spikes across the entire block.',
      };
    },
  },
  {
    id: 'community_clean_air_room',
    title: 'Organize a Block Corsi-Rosenthal Workshop & Clean-Air Room',
    pillar: 'community',
    effort: 'civic_action',
    costTier: 'low_budget',
    summary:
      'Pool bulk filter orders with 4-6 neighbors to drop Corsi-Rosenthal build cost below $55 and set up a shared clean-air shelter for seniors or classrooms.',
    mechanism:
      'Bulk 12-packs of MERV-13 filters cut unit cost by ~30%, while deploying high-CADR cubes in a shared community lounge protects high-risk elders during severe alerts.',
    steps: [
      'Order a bulk case of MERV-13 filters split across 5 households or a local school.',
      'Host a 45-minute weekend build session so families leave with tested purifiers.',
      'Designate one well-sealed community room for elderly neighbors on Hazardous AQI days.',
    ],
    upfrontCostUsd: 55,
    monthlyNetSavingsUsd: 8,
    evaluate: (profile, snapshot) => {
      const severe = snapshot.current.pm25 > 80 ? 35 : 18;
      const vuln = profile.vulnerableGroups.length > 0 ? 25 : 12;
      return {
        applicabilityScore: Math.min(100, 32 + severe + vuln),
        neighborhoodPm25AvoidedGWeek: 2.5,
        co2eAvoidedKgMonth: 6,
        directImpactExplanation:
          'Bulk-sourcing MERV-13 cubes lowers protection costs by ~30% per family and protects vulnerable seniors or classrooms across your block.',
      };
    },
  },
  {
    id: 'battery_backup_over_diesel',
    title: 'Shift Backup Power from Diesel Generator to LiFePO4 Inverter',
    pillar: 'alternative',
    effort: 'equipment_swap',
    costTier: 'moderate_upgrade',
    summary:
      'Replace noisy street-level diesel/petrol backup generators during winter outages with a silent LiFePO4 battery station charged off-peak.',
    mechanism:
      'Portable generators lack modern after-treatment and dump concentrated diesel soot and CO right outside ground-floor windows during inversions.',
    steps: [
      'Size a 1-2 kWh LiFePO4 power station to cover router, lights, and air purifier fans (only ~45W!).',
      'Keep the battery topped up off-peak so indoor filtration stays running during grid outages.',
      'Retire portable diesel runs except for emergency medical loads.',
    ],
    upfrontCostUsd: 420,
    monthlyNetSavingsUsd: 26,
    evaluate: (profile) => {
      if (!profile.usesDieselGenerator) {
        return {
          applicabilityScore: 10,
          neighborhoodPm25AvoidedGWeek: 0,
          co2eAvoidedKgMonth: 0,
          directImpactExplanation:
            'You do not rely on a diesel backup generator; keeping a small UPS keeps purifiers running in outages.',
        };
      }
      return {
        applicabilityScore: 95,
        neighborhoodPm25AvoidedGWeek: 34,
        co2eAvoidedKgMonth: 45,
        directImpactExplanation:
          'Prevents ~34 g/week of toxic diesel exhaust outside neighboring windows and ensures your air purifier runs silently through outages.',
      };
    },
  },
];

