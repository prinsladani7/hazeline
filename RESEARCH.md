# Domain Research: Severe Winter Smog, Indoor Air Quality & Household Emission Factors

This document captures the scientific benchmarks, atmospheric dynamics, and household emission models underlying **HazeLine**. Every numerical estimate displayed in the application traces back to one of the empirical equations or reference ranges documented here.

---

## 1. Atmospheric Dynamics of Winter Smog

### 1.1 Thermal Inversions & Planetary Boundary Layer (PBL)
Under normal daytime conditions, solar heating warms the ground, causing warm surface air to rise and mix pollutants upward through a deep Planetary Boundary Layer (often $800\text{–}2{,}000\text{ m}$).

During clear, calm winter nights and cold mornings, radiative cooling chills the ground rapidly while warmer air lingers aloft, creating a **temperature inversion**:
- **Boundary Layer Compression:** The mixing height (`boundary_layer_height` in meteorological models) collapses to $50\text{–}250\text{ m}$.
- **Low Wind Stagnation:** Surface wind speeds below $8\text{ km/h}$ ($2.2\text{ m/s}$) fail to advect emissions horizontally.
- **Diurnal Windowing:** In many winter smog basins (Indo-Gangetic Plain, Salt Lake Valley, Po Valley, Sichuan Basin, Fairbanks), solar heating between **12:00 and 16:00 local time** temporarily lifts the PBL and improves dispersion—creating a narrow, measurable **safe ventilation window** before evening rush-hour emissions and nocturnal cooling re-trap pollution.

### 1.2 Health Thresholds for $\text{PM}_{2.5}$
Fine particulate matter ($\le 2.5\ \mu\text{m}$) penetrates deep alveoli and enters systemic circulation.

| Standard | Averaging Period | Threshold ($\mu\text{g/m}^3$) | Notes |
| :--- | :--- | :--- | :--- |
| **WHO 2021 Guideline** | 24-hour mean | $15\ \mu\text{g/m}^3$ | Max 3–4 exceedance days/year |
| **WHO 2021 Guideline** | Annual mean | $5\ \mu\text{g/m}^3$ | Baseline health-protective target |
| **US EPA 2024 Standard** | Annual mean | $9.0\ \mu\text{g/m}^3$ | Tightened from $12.0\ \mu\text{g/m}^3$ |
| **US EPA 24h Standard** | 24-hour mean | $35\ \mu\text{g/m}^3$ | Upper bound of "Moderate" AQI ($100$) |

### 1.3 Berkeley Earth Cigarette Equivalence Rule
For communicating acute and chronic risk to families in intuitive terms:
$$\text{Cigarettes/day equivalent} \approx \frac{\text{24h Effective }\text{PM}_{2.5}\ (\mu\text{g/m}^3)}{22}$$
*Source: Richard & Elizabeth Muller, Berkeley Earth.* Crucially, raw outdoor $\text{PM}_{2.5}$ overstates or understates real intake depending on how much time a family spends indoors and what their **Indoor/Outdoor (I/O) ratio** is.

### 1.4 Chemical Source Attribution ($\text{PM}_{2.5}/\text{PM}_{10}$ + $\text{NO}_2$/$\text{CO}$)
Ambient $\text{PM}_{2.5}$ alone does not distinguish vehicle/heating smoke from coarse mineral dust:
- **$\text{PM}_{2.5}/\text{PM}_{10} \ge 0.60$ (with elevated $\text{NO}_2$ or $\text{CO}$):** Combustion-dominated winter smog (tailpipes, space heating, biomass burning, secondary nitrates/sulfates). Requires electrostatic MERV-13/HEPA filtration and fitted N95/KF94 capture.
- **$\text{PM}_{2.5}/\text{PM}_{10} \le 0.42$:** Coarse dust regime (road dust resuspension, construction, dry soil). Damp mopping, entryway mats, and street-side window sealing are disproportionately effective.

### 1.5 U.S. EPA Minute-Ventilation Respiratory Lung Dose
Inhaled particulate mass ($\mu\text{g/day}$) depends on **concentration $\times$ minute ventilation ($V_E$) $\times$ duration $\times$ mask penetration**:
- **Sleep / Resting:** $\sim 6\text{ L/min}$ ($0.36\text{ m}^3/\text{h}$)
- **Home Light Activity:** $\sim 9\text{ L/min}$ ($0.54\text{ m}^3/\text{h}$)
- **Brisk Walking:** $\sim 20\text{ L/min}$ ($1.20\text{ m}^3/\text{h}$)
- **Cycling / Jogging:** $\sim 50\text{ L/min}$ ($3.00\text{ m}^3/\text{h}$) — roughly **8× resting intake**
- **Real-World Respirator Fit:** Fitted N95/KN95 cuts particle intake by **~90%** ($\eta \approx 0.90$ accounting for minor fit leakage), compared to **~35%** for loose surgical/cloth masks.

---

## 2. Indoor Air Quality Physics & Interventions

### 2.1 Outdoor-to-Indoor Infiltration ($I/O$ Ratio)
Without indoor emission sources, steady-state indoor particulate concentration is governed by infiltration ($k_{\text{infil}}$), natural surface deposition ($k_{\text{dep}}$), and active air cleaning ($k_{\text{clean}} = \text{CADR} / V$):

$$C_{\text{in, ambient}} = C_{\text{out}} \times \frac{I/O_{\text{base}} \cdot k_{\text{total,base}}}{k_{\text{total,base}} + \text{ACH}_{\text{clean}}}$$

Typical baseline winter $I/O$ ratios without dedicated filtration:
- **Drafty / Older Housing** (unsealed sash windows, frequent door openings): **$0.60\text{–}0.70$**
- **Standard Apartment / Home** (closed windows, basic weatherstripping): **$0.40\text{–}0.50$**
- **Tightly Sealed / Modern Envelope**: **$0.20\text{–}0.30$**

### 2.2 Clean Air Delivery Rate (CADR) & Air Changes per Hour (ACH)
- **Target Clean Air Delivery:** AHAM recommends $4.5\text{–}5$ Air Changes per Hour ($\text{ACH}$) for severe smoke/smog protection.
- **Formula:**
  $$\text{Required CADR (m}^3\text{/h)} = \text{Room Area (m}^2\text{)} \times \text{Ceiling Height (m)} \times \text{Target ACH}$$
  $$\text{CADR (CFM)} = \frac{\text{CADR (m}^3\text{/h)}}{1.699}$$
- **DIY Corsi-Rosenthal Cube (4× MERV-13 filters + 20" Box Fan):**
  - Achieves **$350\text{–}550\text{ CFM}$** ($595\text{–}935\text{ m}^3\text{/h}$) at **$60\text{–}95$ USD equivalent** upfront cost, matching or outperforming commercial units costing 3–5× more.
  - Adding a simple shroud around fan corners boosts airflow efficiency by ~15% and cuts bypass leakage.

### 2.3 Indoor Combustion & Cooking Spikes
During sealed winter days, unvented cooking generates severe indoor spikes:
- **Gas / LPG Stoves:** Emit direct $\text{NO}_2$, $\text{CO}$, and ultrafine particles ($0.1\text{–}1.0\text{ mg }\text{PM}_{2.5}$ per meal from combustion plus $5\text{–}40\text{ mg}$ from high-heat oil frying).
- **Biomass / Solid Fuel:** Generates $5{,}000\text{–}10{,}000+\text{ mg }\text{PM}_{2.5}/\text{kg fuel}$, routinely driving indoor peaks past $500\text{–}1{,}500\ \mu\text{g/m}^3$.
- **Mitigation Impact:**
  - Running a vented range hood reduces cooking $\text{PM}_{2.5}$ & $\text{NO}_2$ accumulation by **55–75%**.
  - Boiling water/tea on an **electric induction kettle/hotplate** eliminates indoor $\text{NO}_2$ from those cycles entirely and transfers ~85% of energy to the vessel vs. ~45% for gas burners.

---

## 3. Household & Community Emission Factors

| Domain | Baseline Practice | Sustainable Alternative | Direct $\text{CO}_2\text{e}$ Impact | Local $\text{PM}_{2.5}$ / $\text{NO}_x$ Impact |
| :--- | :--- | :--- | :--- | :--- |
| **Commute** | Solo gasoline car ($\sim 185\text{ g CO}_2\text{e/km}$) | Metro / Electric Bus ($\sim 45\text{ g/pkm}$) or E-bike/Walk ($\sim 5\text{ g/pkm}$) | $-75\%$ to $-97\%$ per trip | Cuts tailpipe + brake/tire resuspension ($\sim 3.5\text{ mg }\text{PM}_{2.5}\text{/km}$ avoided) |
| **Trip Chaining** | 4 cold-start short errands/week | 1 bundled warm-engine loop | $-25\%$ fuel use on short hops | Cold catalytic converters emit $3\text{–}5\times$ higher HC/$\text{NO}_x$/PM in first 3 minutes |
| **Cooking** | LPG/Natural gas burner | Induction hotplate / electric pressure cooker | $-35\%$ to $-75\%$ (grid-dependent) | Eliminates indoor $\text{NO}_2$ & burner ultrafines |
| **Space Heating** | Unvented kerosene / coal / wood | Sealed electric oil radiator or Heat Pump (COP 3.2) | $-50\%$ to $-75\%$ | Eliminates $500\text{–}5{,}000\text{ mg/hr}$ local primary $\text{PM}_{2.5}$ |
| **Garden / Street Waste** | Open burning of $5\text{ kg}$ dry leaves/week | Neighborhood composting / municipal mulching | Eliminates black carbon + methane | Prevents **$\sim 40\text{–}75\text{ g}$ direct $\text{PM}_{2.5}$** per $5\text{ kg}$ burned—equivalent to running a diesel car for thousands of km |
| **Backup Power** | Portable diesel generator ($2\text{ hr/day}$) | LiFePO4 battery inverter station | $-65\%$ to $-90\%$ (charged off-peak/solar) | Eliminates street-level diesel exhaust ($\sim 25\text{–}60\text{ g }\text{PM}_{2.5}\text{/week}$) |

---

## 4. Open Live Data Sources Selected
1. **Open-Meteo Air Quality API** (`https://air-quality-api.open-meteo.com/v1/air-quality`): No API key required; global hourly forecasts and current estimates for `pm2_5`, `pm10`, `nitrogen_dioxide`, `ozone`, `carbon_monoxide`, `us_aqi`, `european_aqi`.
2. **Open-Meteo Weather Forecast API** (`https://api.open-meteo.com/v1/forecast`): Provides `temperature_2m`, `relative_humidity_2m`, `wind_speed_10m`, and **`boundary_layer_height`**—essential for computing thermal inversion trapping and identifying the afternoon ventilation window.
3. **Open-Meteo Geocoding API** (`https://geocoding-api.open-meteo.com/v1/search`): Global city/town resolution with coordinates, elevation, and country/admin context.

