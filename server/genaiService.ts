import { GoogleGenAI, Type } from '@google/genai';
import type {
  AirQualitySnapshot,
  AssistantChatResponse,
  ChatTurn,
  ExposureAudit,
  HouseholdProfile,
  ImpactLedger,
  InterventionAction,
  PlanSynthesis,
} from '../shared/types.js';
import { serverConfig } from './config.js';

function sanitizeGenAiError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (/API_KEY_INVALID|API key not valid|401|403/i.test(msg)) {
    return 'Provided Gemini API key was rejected — using verified physics fallback.';
  }
  if (/429|quota|rate limit/i.test(msg)) {
    return 'Gemini API quota temporarily reached — using verified physics fallback.';
  }
  if (/timeout|aborted|fetch failed|ENOTFOUND/i.test(msg)) {
    return 'Gemini API unreachable — using verified physics fallback.';
  }
  return 'Gemini synthesis unavailable — using verified physics fallback.';
}

function buildDeterministicPlan(
  snapshot: AirQualitySnapshot,
  profile: HouseholdProfile,
  audit: ExposureAudit,
  ledger: ImpactLedger,
  recommendations: InterventionAction[],
): PlanSynthesis {
  const { location, current, ventilationWindows } = snapshot;
  const bestWindow = ventilationWindows[0];
  const topActions = recommendations.slice(0, 3);
  const vulnText =
    profile.vulnerableGroups.length > 0
      ? `with ${profile.vulnerableGroups.join(', ').replace(/_/g, ' ')} sensitivity in mind`
      : `for your ${profile.householdSize}-person household`;

  const headline =
    current.pm25 >= 100
      ? `${location.name} is under ${current.category.band.toLowerCase()} smog (${current.pm25} ug/m3) — lock down indoor air first`
      : current.pm25 >= 35
        ? `Elevated winter haze in ${location.name} (${current.pm25} ug/m3) — target afternoon mixing windows`
        : `${location.name} air is manageable (${current.pm25} ug/m3) — focus on low-emission habits`;

  const situationDiagnosis = `Outdoor PM2.5 in ${location.name} is ${current.pm25} ug/m3 (US EPA AQI ${current.category.aqi}, ${current.category.band}), with a planetary boundary layer at ${current.boundaryLayerM} m and ${current.windSpeedKmh} km/h wind (${current.inversionRisk} dispersion). Without interventions, your ${profile.housingSeal}-seal home experiences roughly ${audit.baselineIndoorPm25} ug/m3 indoors (${audit.cigarettesPerDayBaselineIndoor} cigarette-equivalents/day) once ${profile.cookingFuel.replace(/_/g, '/')} cooking is included.`;

  const impactNarrative =
    ledger.adoptedCount > 0
      ? `Your ${ledger.adoptedCount} selected choice(s) lower effective indoor PM2.5 to ${audit.effectiveIndoorPm25} ug/m3 (saving ${ledger.personalPm25AvoidedUg} ug/m3, or ${ledger.cigarettesAvoidedPerWeek} cigarette-equivalents/week) while keeping ${ledger.neighborhoodPm25AvoidedGWeek} g/week of primary PM2.5 and ${ledger.co2eAvoidedKgMonth} kg CO2e/month out of your neighborhood airshed.`
      : `Prioritizing "${topActions[0]?.title ?? 'indoor filtration'}" and "${topActions[1]?.title ?? 'vented cooking'}" ${vulnText} can trim indoor particulate exposure toward ${Math.max(8, Math.round(audit.baselineIndoorPm25 * 0.45))} ug/m3 and cut local combustion emissions immediately.`;

  const morningPriority = current.pm25 >= 55 ? 'critical' : 'recommended';

  const dailySchedule: PlanSynthesis['dailySchedule'] = [
    {
      windowLabel: '07:00 – 10:00 (Morning Inversion)',
      priority: morningPriority,
      title:
        profile.commuteMode === 'gas_car' || profile.commuteMode === 'diesel_car'
          ? 'Keep home sealed & chain cold-start errands'
          : 'Seal doors/windows & wear N95 for morning transit',
      rationale: `Morning boundary-layer compression traps rush-hour exhaust. Keep indoor filtration running and shift ${profile.cookingFuel === 'gas_lpg' ? 'kettle/tea boiling to electric if available' : 'cooking under vented exhaust'}.`,
    },
    {
      windowLabel: bestWindow
        ? `${bestWindow.startLabel} – ${bestWindow.endLabel} (Midday Window)`
        : '13:00 – 15:00 (Midday Mixing)',
      priority: bestWindow?.rating === 'optimal' ? 'recommended' : 'optional',
      title:
        bestWindow?.rating === 'avoid'
          ? 'Keep windows closed — run recirculation instead'
          : 'Brief CO2 purge & high-priority outdoor errands',
      rationale:
        bestWindow?.summary ??
        'Afternoon warmth maximizes vertical mixing; schedule essential walks here before evening inversion returns.',
    },
    {
      windowLabel: '18:00 – 21:30 (Evening Cooking & Smog Surge)',
      priority: 'critical',
      title: 'Pre-run kitchen exhaust + damp-cloth dust control',
      rationale: `Cooking during evening inversion adds ~${audit.cookingSpikePm25} ug/m3 indoors unless captured immediately with lids and exhaust draw.`,
    },
    {
      windowLabel: '22:00 – 06:30 (Overnight Clean-Air Room)',
      priority: profile.vulnerableGroups.length > 0 ? 'critical' : 'recommended',
      title: `Close bedroom door & run purifier (${audit.totalCadrCfm || audit.requiredCadrCfm} CFM target)`,
      rationale: `Target ${audit.requiredCadrCfm} CFM (${audit.requiredCadrM3h} m3/h) for your ${profile.roomAreaM2} m2 primary room to hold overnight exposure near ${audit.effectiveIndoorPm25} ug/m3.`,
    },
  ];

  const communityCallout = profile.burnsGardenWaste
    ? `Replacing weekly yard-leaf burning with neighborhood composting removes ~58 g/week of primary PM2.5 directly from your street's evening inversion layer.`
    : `Share your block's afternoon mixing window and organize a 5-household bulk MERV-13 filter buy to cut Corsi-Rosenthal build costs to ~$55 per family.`;

  return {
    mode: 'deterministic',
    model: 'hazeline-physics-engine-v1',
    headline,
    situationDiagnosis,
    impactNarrative,
    dailySchedule,
    communityCallout,
  };
}

function buildDeterministicChatAnswer(
  question: string,
  snapshot: AirQualitySnapshot,
  profile: HouseholdProfile,
  audit: ExposureAudit,
  ledger: ImpactLedger,
  recommendations: InterventionAction[],
): AssistantChatResponse {
  const q = question.toLowerCase();
  const { location, current, ventilationWindows } = snapshot;
  const bestWindow = ventilationWindows[0];

  if (q.includes('window') || q.includes('ventilat') || q.includes('open')) {
    return {
      mode: 'deterministic',
      model: 'hazeline-physics-engine-v1',
      answer: bestWindow
        ? `In ${location.name} right now, outdoor PM2.5 is ${current.pm25} ug/m3 with a boundary layer of ${current.boundaryLayerM} m (${current.inversionRisk}). ${bestWindow.summary} Outside that window, keeping your ${profile.housingSeal} home sealed lowers indoor PM2.5 to ${audit.effectiveIndoorPm25} ug/m3.`
        : `Outdoor PM2.5 is ${current.pm25} ug/m3. Keep windows closed until afternoon mixing rises above 400 m.`,
      keyTakeaways: [
        `Best window: ${bestWindow ? `${bestWindow.startLabel}–${bestWindow.endLabel} (${bestWindow.rating.toUpperCase()})` : 'Keep sealed today'}`,
        `Current indoor estimate: ${audit.effectiveIndoorPm25} ug/m3 vs ${current.pm25} ug/m3 outside`,
        `Run active filtration immediately after closing windows`,
      ],
      quantifiedImpact: `Smart window timing avoids ${Math.round(Math.max(0, current.pm25 - audit.effectiveIndoorPm25))} ug/m3 of raw outdoor spike ingress.`,
    };
  }

  if (q.includes('corsi') || q.includes('purifier') || q.includes('filter') || q.includes('cadr')) {
    return {
      mode: 'deterministic',
      model: 'hazeline-physics-engine-v1',
      answer: `For your ${profile.roomAreaM2} m2 room (${profile.ceilingHeightM} m ceiling), achieving 4.5 Air Changes per Hour requires ${audit.requiredCadrCfm} CFM (${audit.requiredCadrM3h} m3/h). A 4-filter MERV-13 Corsi-Rosenthal cube delivers ~450 CFM (~765 m3/h) for around $75, covering ${Math.min(100, Math.round((450 / Math.max(1, audit.requiredCadrCfm)) * 100))}% of your target room CADR.`,
      keyTakeaways: [
        `Required CADR: ${audit.requiredCadrCfm} CFM (${audit.requiredCadrM3h} m3/h)`,
        `Current setup delivers ${audit.totalCadrCfm} CFM (${audit.ach} ACH)`,
        `Adding a cardboard fan shroud prevents corner air bypass by ~15%`,
      ],
      quantifiedImpact: `Upgrading to a 450 CFM Corsi-Rosenthal cube drops indoor PM2.5 from ${audit.baselineIndoorPm25} ug/m3 toward ${Math.round(audit.baselineIndoorPm25 * 0.35)} ug/m3.`,
    };
  }

  if (q.includes('cook') || q.includes('stove') || q.includes('gas') || q.includes('induction')) {
    return {
      mode: 'deterministic',
      model: 'hazeline-physics-engine-v1',
      answer: `Your current ${profile.cookingFuel.replace(/_/g, '/')} setup contributes ~${audit.cookingSpikePm25} ug/m3 to average indoor PM2.5${profile.hasVentedRangeHood ? ' (partially mitigated by your vented hood)' : ' without a vented range hood'}. Shifting water boiling and daily simmering to an electric induction plate plus pre-running exhaust cuts indoor combustion NO2 and ultrafines sharply.`,
      keyTakeaways: [
        `Pre-start kitchen exhaust 3 minutes before cooking and keep lids on`,
        `Use an 1800W induction plate or kettle for tea, rice, and boiling`,
        `Induction transfers ~85% energy to pots vs ~45% for gas burners`,
      ],
      quantifiedImpact: `Eliminates ~60% of routine indoor NO2/ultrafine spikes and saves ~19 kg CO2e/month.`,
    };
  }

  const top = recommendations.slice(0, 3);
  return {
    mode: 'deterministic',
    model: 'hazeline-physics-engine-v1',
    answer: `Based on live ${location.name} conditions (${current.pm25} ug/m3 PM2.5, AQI ${current.category.aqi}, ${current.inversionRisk} inversion) and your ${profile.householdSize}-person profile, your highest-leverage next steps are: (1) ${top[0]?.title}, (2) ${top[1]?.title}, and (3) ${top[2]?.title}. Together with your ${ledger.adoptedCount} active choice(s), these protect indoor breathing air while reducing street-level emissions.`,
    keyTakeaways: top.map(
      (action) => `${action.title}: ${action.impact.directImpactExplanation}`,
    ),
    quantifiedImpact: `Personal exposure: ${audit.effectiveIndoorPm25} ug/m3 (${audit.cigarettesPerDayMitigatedIndoor} cig/day eq.) | Active savings: ${ledger.co2eAvoidedKgMonth} kg CO2e/month & ${ledger.neighborhoodPm25AvoidedGWeek} g PM2.5/week.`,
  };
}

export async function synthesizeFamilyPlan(params: {
  snapshot: AirQualitySnapshot;
  profile: HouseholdProfile;
  audit: ExposureAudit;
  ledger: ImpactLedger;
  recommendations: InterventionAction[];
  overrideApiKey?: string;
}): Promise<PlanSynthesis> {
  const { snapshot, profile, audit, ledger, recommendations, overrideApiKey } =
    params;
  const apiKey = overrideApiKey?.trim() || serverConfig.geminiApiKey;

  if (!apiKey) {
    return buildDeterministicPlan(
      snapshot,
      profile,
      audit,
      ledger,
      recommendations,
    );
  }

  let fallbackReason: string | undefined;
  try {
    const ai = new GoogleGenAI({ apiKey });
    const promptContext = {
      location: snapshot.location,
      current: {
        pm25: snapshot.current.pm25,
        pm10: snapshot.current.pm10,
        no2: snapshot.current.no2,
        usAqi: snapshot.current.category.aqi,
        band: snapshot.current.category.band,
        tempC: snapshot.current.temperatureC,
        windKmh: snapshot.current.windSpeedKmh,
        boundaryLayerM: snapshot.current.boundaryLayerM,
        inversionRisk: snapshot.current.inversionRisk,
      },
      ventilationWindows: snapshot.ventilationWindows,
      profile,
      audit: {
        baselineIndoorPm25: audit.baselineIndoorPm25,
        effectiveIndoorPm25: audit.effectiveIndoorPm25,
        cookingSpikePm25: audit.cookingSpikePm25,
        requiredCadrCfm: audit.requiredCadrCfm,
        totalCadrCfm: audit.totalCadrCfm,
        ach: audit.ach,
        cigarettesPerDayBaselineIndoor: audit.cigarettesPerDayBaselineIndoor,
        cigarettesPerDayMitigatedIndoor: audit.cigarettesPerDayMitigatedIndoor,
      },
      ledger,
      topRecommendations: recommendations.slice(0, 5).map((r) => ({
        title: r.title,
        pillar: r.pillar,
        personalPm25DeltaUg: r.impact.personalPm25DeltaUg,
        neighborhoodPm25AvoidedGWeek: r.impact.neighborhoodPm25AvoidedGWeek,
        co2eAvoidedKgMonth: r.impact.co2eAvoidedKgMonth,
      })),
    };

    const response = await ai.models.generateContent({
      model: serverConfig.geminiModel,
      contents: `You are HazeLine, a grounded civic environmental health & building-science advisor.
Given the exact verified telemetry and household physics audit below, produce a clear, practical, non-alarmist action briefing tailored to this family's location, vulnerabilities, fuel/commute setup, and budget.
STRICT RULES:
- Cite ONLY the numerical readings and calculated deltas provided in the JSON context. Never invent measurements.
- Explain clearly WHY each routine or alternative changes indoor PM2.5 exposure or neighborhood emissions.
- Keep language crisp, warm, practical, and free of hype.

CONTEXT:
${JSON.stringify(promptContext)}`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            headline: { type: Type.STRING },
            situationDiagnosis: { type: Type.STRING },
            impactNarrative: { type: Type.STRING },
            communityCallout: { type: Type.STRING },
            dailySchedule: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  windowLabel: { type: Type.STRING },
                  priority: {
                    type: Type.STRING,
                    enum: ['critical', 'recommended', 'optional'],
                  },
                  title: { type: Type.STRING },
                  rationale: { type: Type.STRING },
                },
                required: ['windowLabel', 'priority', 'title', 'rationale'],
              },
            },
          },
          required: [
            'headline',
            'situationDiagnosis',
            'impactNarrative',
            'communityCallout',
            'dailySchedule',
          ],
        },
      },
    });

    if (response.text) {
      const parsed = JSON.parse(response.text) as Omit<
        PlanSynthesis,
        'mode' | 'model'
      >;
      if (parsed.headline && Array.isArray(parsed.dailySchedule)) {
        return {
          mode: 'gemini',
          model: serverConfig.geminiModel,
          ...parsed,
        };
      }
    }
  } catch (err) {
    fallbackReason = sanitizeGenAiError(err);
    console.warn('[HazeLine] Gemini plan fallback:', fallbackReason);
  }

  const deterministic = buildDeterministicPlan(
    snapshot,
    profile,
    audit,
    ledger,
    recommendations,
  );
  return fallbackReason ? { ...deterministic, fallbackReason } : deterministic;
}

export async function answerAssistantQuestion(params: {
  question: string;
  history: ChatTurn[];
  snapshot: AirQualitySnapshot;
  profile: HouseholdProfile;
  audit: ExposureAudit;
  ledger: ImpactLedger;
  recommendations: InterventionAction[];
  overrideApiKey?: string;
}): Promise<AssistantChatResponse> {
  const {
    question,
    history,
    snapshot,
    profile,
    audit,
    ledger,
    recommendations,
    overrideApiKey,
  } = params;

  const apiKey = overrideApiKey?.trim() || serverConfig.geminiApiKey;
  if (!apiKey) {
    return buildDeterministicChatAnswer(
      question,
      snapshot,
      profile,
      audit,
      ledger,
      recommendations,
    );
  }

  let fallbackReason: string | undefined;
  try {
    const ai = new GoogleGenAI({ apiKey });
    const recentHistory = history
      .slice(-4)
      .map((t) => `${t.role.toUpperCase()}: ${t.content}`)
      .join('\n');

    const response = await ai.models.generateContent({
      model: serverConfig.geminiModel,
      contents: `You are HazeLine's civic air-quality & household engineering assistant.
Answer the user's question specifically for their city (${snapshot.location.name}, ${snapshot.location.country}), current telemetry (PM2.5: ${snapshot.current.pm25} ug/m3, AQI: ${snapshot.current.category.aqi}, PBL: ${snapshot.current.boundaryLayerM} m, Inversion: ${snapshot.current.inversionRisk}), and household profile (${JSON.stringify(profile)}).
Computed Indoor Audit: Baseline ${audit.baselineIndoorPm25} ug/m3, Mitigated ${audit.effectiveIndoorPm25} ug/m3, Required CADR ${audit.requiredCadrCfm} CFM, Current CADR ${audit.totalCadrCfm} CFM.
Active Impact Ledger: ${JSON.stringify(ledger)}.
Ventilation Windows: ${JSON.stringify(snapshot.ventilationWindows)}.
Top Recommendations: ${JSON.stringify(recommendations.slice(0, 4).map((r) => ({ title: r.title, impact: r.impact })))}.

RECENT CONVERSATION:
${recentHistory}

USER QUESTION:
${question}

Respond strictly using verified numbers from above. Explain direct cause-and-effect clearly.`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            answer: { type: Type.STRING },
            keyTakeaways: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            quantifiedImpact: { type: Type.STRING },
          },
          required: ['answer', 'keyTakeaways', 'quantifiedImpact'],
        },
      },
    });

    if (response.text) {
      const parsed = JSON.parse(response.text) as {
        answer: string;
        keyTakeaways: string[];
        quantifiedImpact: string;
      };
      if (parsed.answer) {
        return {
          mode: 'gemini',
          model: serverConfig.geminiModel,
          answer: parsed.answer,
          keyTakeaways: parsed.keyTakeaways ?? [],
          quantifiedImpact: parsed.quantifiedImpact ?? '',
        };
      }
    }
  } catch (err) {
    fallbackReason = sanitizeGenAiError(err);
    console.warn('[HazeLine] Gemini chat fallback:', fallbackReason);
  }

  const deterministic = buildDeterministicChatAnswer(
    question,
    snapshot,
    profile,
    audit,
    ledger,
    recommendations,
  );
  return fallbackReason ? { ...deterministic, fallbackReason } : deterministic;
}
