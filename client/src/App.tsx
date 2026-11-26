import React, { useEffect, useMemo, useState } from 'react';
import {
  SlidersHorizontal,
  Wind,
  Compass,
  Fan,
  Sparkles,
  Users,
} from 'lucide-react';
import type {
  AirQualitySnapshot,
  HouseholdProfile,
  LocationTarget,
  PlanResponse,
} from '@shared/types';
import { evaluateActivityVerdicts } from '@shared/aqi';
import {
  buildRecommendationsAndLedger,
  DEFAULT_HOUSEHOLD_PROFILE,
} from '@shared/impactEngine';
import {
  fetchAirQualityApi,
  fetchHealth,
  fetchLocationPresets,
  fetchPlanApi,
} from './api/client';
import { LocationBar } from './components/LocationBar';
import { ObservatoryHero } from './components/ObservatoryHero';
import { InversionChart } from './components/InversionChart';
import { HouseholdProfileForm } from './components/HouseholdProfileForm';
import { IndoorAirLab } from './components/IndoorAirLab';
import { ImpactLedgerBar } from './components/ImpactLedgerBar';
import { ActionCatalogPanel } from './components/ActionCatalogPanel';
import { GenAiBriefingPanel } from './components/GenAiBriefingPanel';
import { CommunityBulletin } from './components/CommunityBulletin';
import { LungDoseAndDecisions } from './components/LungDoseAndDecisions';

type WorkspaceTab = 'briefing' | 'indoor' | 'actions' | 'community';

const INITIAL_LOCATION: LocationTarget = {
  name: 'New Delhi',
  country: 'India',
  admin1: 'Delhi',
  latitude: 28.6139,
  longitude: 77.209,
  timezone: 'Asia/Kolkata',
};

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('briefing');
  const [presets, setPresets] = useState<LocationTarget[]>([INITIAL_LOCATION]);
  const [location, setLocation] = useState<LocationTarget>(INITIAL_LOCATION);
  const [snapshot, setSnapshot] = useState<AirQualitySnapshot | null>(null);
  const [profile, setProfile] = useState<HouseholdProfile>(
    DEFAULT_HOUSEHOLD_PROFILE,
  );
  const [adoptedActionIds, setAdoptedActionIds] = useState<string[]>([
    'range_hood_lid_protocol',
    'timed_afternoon_purge',
  ]);
  const [plan, setPlan] = useState<PlanResponse | null>(null);
  const [loadingTelemetry, setLoadingTelemetry] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [serverKeyConfigured, setServerKeyConfigured] = useState(false);
  const [sessionGeminiKey, setSessionGeminiKey] = useState('');
  const [mobileProfileOpen, setMobileProfileOpen] = useState(false);

  useEffect(() => {
    void fetchHealth()
      .then((h) => setServerKeyConfigured(h.genai.serverKeyConfigured))
      .catch(() => {});
    void fetchLocationPresets()
      .then((list) => {
        if (list.length > 0) setPresets(list);
      })
      .catch(() => {});
  }, []);

  async function loadAirQuality(target: LocationTarget) {
    setLoadingTelemetry(true);
    setErrorMsg(null);
    try {
      const data = await fetchAirQualityApi(target);
      setSnapshot(data);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to fetch air quality data',
      );
    } finally {
      setLoadingTelemetry(false);
    }
  }

  useEffect(() => {
    void loadAirQuality(location);
  }, [location]);

  const localComputed = useMemo(() => {
    if (!snapshot) return null;
    return buildRecommendationsAndLedger(profile, snapshot, adoptedActionIds);
  }, [profile, snapshot, adoptedActionIds]);

  useEffect(() => {
    if (!snapshot) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      void fetchPlanApi({
        location: snapshot.location,
        profile,
        adoptedActionIds,
        sessionGeminiKey,
      })
        .then((res) => {
          if (!cancelled) setPlan(res);
        })
        .catch(() => {});
    }, 220);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [snapshot, profile, adoptedActionIds, sessionGeminiKey]);

  function handleToggleAction(id: string) {
    setAdoptedActionIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  const effectiveAudit = localComputed?.audit ?? plan?.audit;
  const effectiveLedger = localComputed?.ledger ?? plan?.ledger;
  const effectiveRecs =
    localComputed?.recommendations ?? plan?.recommendations ?? [];
  const activityVerdicts = useMemo(() => {
    if (!snapshot || !effectiveAudit) return [];
    return evaluateActivityVerdicts(
      snapshot,
      profile,
      effectiveAudit.effectiveIndoorPm25,
    );
  }, [snapshot, profile, effectiveAudit]);

  return (
    <div>
      <header className="masthead sticky-top no-print">
        <div className="container-xl py-2 py-md-3">
          <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-2">
            <div className="d-flex align-items-center gap-2">
              <span className="brand-logo-box" aria-hidden="true">
                <Wind size={20} />
              </span>
              <div>
                <div className="brand-title">HazeLine</div>
                <div className="brand-kicker d-none d-sm-block">
                  Family Smog &amp; Clean-Air Guide
                </div>
              </div>
            </div>

            <nav aria-label="Primary sections">
              <ul className="nav nav-pills nav-pills-scroll gap-1 mb-0">
                {(
                  [
                    ['briefing', 'Daily Guide & AI', Compass],
                    ['indoor', 'Home Air Lab', Fan],
                    ['actions', 'Habits & Swaps', Sparkles],
                    ['community', 'Block Sheet', Users],
                  ] as Array<[WorkspaceTab, string, React.ComponentType<{ size?: number }>]>
                ).map(([tabKey, label, TabIcon]) => (
                  <li key={tabKey} className="nav-item">
                    <button
                      type="button"
                      className={`nav-link ${activeTab === tabKey ? 'active' : ''}`}
                      onClick={() => setActiveTab(tabKey)}
                    >
                      <TabIcon size={15} />
                      {label}
                    </button>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </div>
      </header>

      <main className="container-xl pb-5">
        <LocationBar
          currentLocation={location}
          presets={presets}
          onSelectLocation={setLocation}
          onRefresh={() => void loadAirQuality(location)}
          isLoading={loadingTelemetry}
        />

        {errorMsg && (
          <div className="alert alert-danger mt-3 fw-semibold" role="alert">
            {errorMsg}
          </div>
        )}

        {!snapshot || !effectiveAudit || !effectiveLedger ? (
          <div className="card mt-4">
            <div className="card-body p-5 text-center font-display fs-5">
              Reading atmospheric boundary-layer &amp; PM₂.₅ telemetry for{' '}
              {location.name}...
            </div>
          </div>
        ) : (
          <>
            <ObservatoryHero snapshot={snapshot} audit={effectiveAudit} />
            <ImpactLedgerBar ledger={effectiveLedger} />

            {/* Mobile/tablet drawer button so smaller screens see decisions & charts first */}
            <div className="d-flex d-lg-none justify-content-between align-items-center gap-2 mt-3 no-print">
              <div className="small text-body-secondary">
                Profile: <strong>{profile.householdSize} people</strong> ·{' '}
                {profile.housingSeal} home ·{' '}
                {profile.cookingFuel.replace(/_/g, '/')}
              </div>
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm bg-white d-inline-flex align-items-center gap-1"
                onClick={() => setMobileProfileOpen((v) => !v)}
              >
                <SlidersHorizontal size={14} />
                {mobileProfileOpen ? 'Hide Home Profile' : 'Edit Home Profile'}
              </button>
            </div>

            <div className="row g-3 g-lg-4 mt-1 align-items-start">
              <div
                className={`col-12 col-lg-4 col-xl-3 ${
                  mobileProfileOpen ? 'd-block' : 'd-none d-lg-block'
                }`}
              >
                <div className="sticky-sidebar">
                  <HouseholdProfileForm profile={profile} onChange={setProfile} />
                </div>
              </div>

              <div className="col-12 col-lg-8 col-xl-9 d-grid gap-3">
                {activeTab === 'briefing' && (
                  <>
                    <LungDoseAndDecisions
                      verdicts={activityVerdicts}
                      audit={effectiveAudit}
                      profile={profile}
                      onChangeProfile={setProfile}
                    />
                    <InversionChart
                      hourly={snapshot.hourly}
                      exposureCurve={effectiveAudit.hourlyComparison}
                      ventilationWindows={snapshot.ventilationWindows}
                    />
                    {plan?.synthesis ? (
                      <GenAiBriefingPanel
                        snapshot={snapshot}
                        profile={profile}
                        adoptedActionIds={adoptedActionIds}
                        synthesis={plan.synthesis}
                        sessionGeminiKey={sessionGeminiKey}
                        onSessionKeyChange={setSessionGeminiKey}
                        serverKeyConfigured={serverKeyConfigured}
                      />
                    ) : (
                      <div className="card">
                        <div className="card-body p-4 text-body-secondary">
                          Synthesizing tailored routine &amp; impact briefing...
                        </div>
                      </div>
                    )}
                  </>
                )}

                {activeTab === 'indoor' && (
                  <IndoorAirLab
                    profile={profile}
                    audit={effectiveAudit}
                    adoptedActionIds={adoptedActionIds}
                    onToggleAction={handleToggleAction}
                  />
                )}

                {activeTab === 'actions' && (
                  <ActionCatalogPanel
                    recommendations={effectiveRecs}
                    adoptedActionIds={adoptedActionIds}
                    onToggleAction={handleToggleAction}
                  />
                )}

                {activeTab === 'community' &&
                  (plan?.synthesis ? (
                    <CommunityBulletin
                      snapshot={snapshot}
                      audit={effectiveAudit}
                      ledger={effectiveLedger}
                      synthesis={plan.synthesis}
                    />
                  ) : (
                    <div className="card">
                      <div className="card-body p-4 text-body-secondary">
                        Preparing printable neighborhood clean-air bulletin...
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
};
