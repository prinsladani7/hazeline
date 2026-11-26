import React, { useEffect, useMemo, useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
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

  // Compute immediate physics audit locally so toggles feel instantaneous
  const localComputed = useMemo(() => {
    if (!snapshot) return null;
    return buildRecommendationsAndLedger(profile, snapshot, adoptedActionIds);
  }, [profile, snapshot, adoptedActionIds]);

  // Sync GenAI plan synthesis whenever location, profile, or adopted actions change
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
  const effectiveRecs = localComputed?.recommendations ?? plan?.recommendations ?? [];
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
      <header className="masthead no-print">
        <div className="container masthead-inner">
          <div className="brand-mark">
            <span className="brand-title">HazeLine</span>
            <span className="brand-kicker">
              Winter Smog &amp; Household Clean-Air Observatory
            </span>
          </div>

          <nav className="nav-tabs" aria-label="Primary sections">
            {(
              [
                ['briefing', 'Daily Briefing & AI'],
                ['indoor', 'Indoor Air Lab'],
                ['actions', 'Choices & Alternatives'],
                ['community', 'Community Bulletin'],
              ] as Array<[WorkspaceTab, string]>
            ).map(([tabKey, label]) => (
              <button
                key={tabKey}
                type="button"
                className={`nav-tab ${activeTab === tabKey ? 'active' : ''}`}
                onClick={() => setActiveTab(tabKey)}
              >
                {label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="container" style={{ paddingBottom: 56 }}>
        <LocationBar
          currentLocation={location}
          presets={presets}
          onSelectLocation={setLocation}
          onRefresh={() => void loadAirQuality(location)}
          isLoading={loadingTelemetry}
        />

        {errorMsg && (
          <div
            className="card"
            style={{
              marginTop: 16,
              padding: 16,
              borderColor: 'var(--accent-terracotta)',
              background: 'var(--accent-terracotta-soft)',
              color: 'var(--accent-terracotta)',
              fontWeight: 600,
            }}
          >
            {errorMsg}
          </div>
        )}

        {!snapshot || !effectiveAudit || !effectiveLedger ? (
          <div className="card" style={{ marginTop: 22, padding: 36, textAlign: 'center' }}>
            <div style={{ fontSize: 18, fontFamily: 'var(--font-display)' }}>
              Reading atmospheric boundary-layer &amp; PM₂.₅ telemetry for{' '}
              {location.name}...
            </div>
          </div>
        ) : (
          <>
            <ObservatoryHero snapshot={snapshot} audit={effectiveAudit} />
            <ImpactLedgerBar ledger={effectiveLedger} />

            {/* Mobile drawer toggle so phone users see charts & AI before form fields */}
            <div className="mobile-profile-bar no-print">
              <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                Profile: <strong>{profile.householdSize} people</strong> ·{' '}
                {profile.housingSeal} home · {profile.cookingFuel.replace(/_/g, '/')}
              </div>
              <button
                type="button"
                className="btn"
                onClick={() => setMobileProfileOpen((v) => !v)}
              >
                <SlidersHorizontal size={14} />
                {mobileProfileOpen ? 'Hide Home Profile' : 'Edit Home Profile'}
              </button>
            </div>

            <div className="workspace-split" style={{ marginTop: 18 }}>
              <div
                className={`sidebar-desktop ${mobileProfileOpen ? '' : 'sidebar-collapsed-mobile'}`}
              >
                <HouseholdProfileForm profile={profile} onChange={setProfile} />
              </div>

              <div style={{ display: 'grid', gap: 18 }}>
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
                      <div className="card" style={{ padding: 22, color: 'var(--text-secondary)' }}>
                        Synthesizing tailored routine &amp; impact briefing...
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
                    <div className="card" style={{ padding: 22, color: 'var(--text-secondary)' }}>
                      Preparing printable neighborhood clean-air bulletin...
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
