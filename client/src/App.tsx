import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  SlidersHorizontal,
  Wind,
  Compass,
  Fan,
  Sparkles,
  Users,
  CalendarRange,
} from 'lucide-react';
import type {
  AirQualitySnapshot,
  DatabaseStatus,
  HouseholdProfile,
  LocationTarget,
  PlanResponse,
  WeatherTimeline,
} from '@shared/types';
import { evaluateActivityVerdicts } from '@shared/aqi';
import {
  buildRecommendationsAndLedger,
  DEFAULT_HOUSEHOLD_PROFILE,
} from '@shared/impactEngine';
import {
  detectIpLocationApi,
  fetchAirQualityApi,
  fetchDatabaseStatusApi,
  fetchHealth,
  fetchLocationPresets,
  fetchPlanApi,
  fetchTimelineApi,
  reverseLocateApi,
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
import { WeatherOutlookPanel } from './components/WeatherOutlookPanel';

type WorkspaceTab = 'briefing' | 'outlook' | 'indoor' | 'actions' | 'community';

const INITIAL_INDIAN_LOCATION: LocationTarget = {
  name: 'New Delhi',
  country: 'India',
  admin1: 'Delhi',
  latitude: 28.6139,
  longitude: 77.209,
  timezone: 'Asia/Kolkata',
};

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('briefing');
  const [presets, setPresets] = useState<LocationTarget[]>([
    INITIAL_INDIAN_LOCATION,
  ]);
  const [location, setLocation] = useState<LocationTarget>(
    INITIAL_INDIAN_LOCATION,
  );
  const [snapshot, setSnapshot] = useState<AirQualitySnapshot | null>(null);
  const [timeline, setTimeline] = useState<WeatherTimeline | null>(null);
  const [profile, setProfile] = useState<HouseholdProfile>(
    DEFAULT_HOUSEHOLD_PROFILE,
  );
  const [adoptedActionIds, setAdoptedActionIds] = useState<string[]>([
    'range_hood_lid_protocol',
    'timed_afternoon_purge',
  ]);
  const [plan, setPlan] = useState<PlanResponse | null>(null);
  const [loadingTelemetry, setLoadingTelemetry] = useState(true);
  const [detectingLocation, setDetectingLocation] = useState(false);
  const [geoStatusNote, setGeoStatusNote] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [timelineError, setTimelineError] = useState<string | null>(null);
  const [planError, setPlanError] = useState<string | null>(null);
  const [dbStatus, setDbStatus] = useState<DatabaseStatus | null>(null);
  const [serverKeyConfigured, setServerKeyConfigured] = useState(false);
  const [sessionGeminiKey, setSessionGeminiKey] = useState('');
  const [mobileProfileOpen, setMobileProfileOpen] = useState(false);

  const cityReqIdRef = useRef(0);
  const cityAbortRef = useRef<AbortController | null>(null);
  const planReqIdRef = useRef(0);

  const fallbackToIpLocation = useCallback(async (reasonLabel: string) => {
    try {
      const ipRes = await detectIpLocationApi();
      setLocation(ipRes.location);
      setGeoStatusNote(`${reasonLabel} ${ipRes.note}`.trim());
    } catch {
      setGeoStatusNote(
        `${reasonLabel} Showing New Delhi — search or pick your Indian city above.`,
      );
    } finally {
      setDetectingLocation(false);
    }
  }, []);

  const detectBrowserLocation = useCallback(
    (manualTrigger = false) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        setDetectingLocation(true);
        void fallbackToIpLocation('Browser GPS unavailable.');
        return;
      }

      if (typeof window !== 'undefined' && !window.isSecureContext) {
        setDetectingLocation(true);
        void fallbackToIpLocation(
          'Browser GPS requires HTTPS or localhost.',
        );
        return;
      }

      setDetectingLocation(true);
      setGeoStatusNote('Detecting your city via GPS...');

      const handleSuccess = (pos: GeolocationPosition) => {
        void reverseLocateApi(pos.coords.latitude, pos.coords.longitude)
          .then((res) => {
            setLocation(res.location);
            setGeoStatusNote(res.note);
            setDetectingLocation(false);
          })
          .catch(() => {
            void fallbackToIpLocation('GPS coordinates lookup failed.');
          });
      };

      const describeGpsError = (err: GeolocationPositionError) => {
        if (err.code === 1) return 'Browser location permission denied.';
        if (err.code === 2) return 'GPS signal unavailable on this device.';
        return 'GPS timed out.';
      };

      navigator.geolocation.getCurrentPosition(
        handleSuccess,
        (firstErr) => {
          // If high-accuracy timed out or failed on Windows, retry once with low-accuracy before IP fallback
          if (manualTrigger && firstErr.code !== 1) {
            navigator.geolocation.getCurrentPosition(
              handleSuccess,
              (secondErr) => {
                void fallbackToIpLocation(describeGpsError(secondErr));
              },
              {
                enableHighAccuracy: false,
                timeout: 8000,
                maximumAge: 60_000,
              },
            );
            return;
          }
          void fallbackToIpLocation(describeGpsError(firstErr));
        },
        {
          enableHighAccuracy: manualTrigger,
          timeout: 12000,
          maximumAge: manualTrigger ? 0 : 600_000,
        },
      );
    },
    [fallbackToIpLocation],
  );

  useEffect(() => {
    void fetchHealth()
      .then((h) => {
        setServerKeyConfigured(h.genai.serverKeyConfigured);
        if (h.database) setDbStatus(h.database);
      })
      .catch(() => {});
    void fetchLocationPresets()
      .then((list) => {
        if (list.length > 0) setPresets(list);
      })
      .catch(() => {});
    detectBrowserLocation(false);
  }, [detectBrowserLocation]);

  const loadCityData = useCallback(async (target: LocationTarget) => {
    cityAbortRef.current?.abort();
    const controller = new AbortController();
    cityAbortRef.current = controller;
    const reqId = ++cityReqIdRef.current;

    setLoadingTelemetry(true);
    setErrorMsg(null);
    setTimelineError(null);

    const [aqRes, tlRes] = await Promise.allSettled([
      fetchAirQualityApi(target, controller.signal),
      fetchTimelineApi(target, controller.signal),
    ]);

    if (reqId !== cityReqIdRef.current || controller.signal.aborted) {
      return;
    }

    if (aqRes.status === 'fulfilled') {
      setSnapshot(aqRes.value);
    } else {
      setErrorMsg(
        aqRes.reason instanceof Error
          ? aqRes.reason.message
          : 'Unable to fetch air quality data.',
      );
    }

    if (tlRes.status === 'fulfilled') {
      setTimeline(tlRes.value);
      setTimeout(() => {
        void fetchDatabaseStatusApi()
          .then(setDbStatus)
          .catch(() => {});
      }, 450);
    } else {
      setTimeline(null);
      setTimelineError(
        tlRes.reason instanceof Error
          ? tlRes.reason.message
          : 'Unable to load 30-day & 7-day weather history.',
      );
    }

    setLoadingTelemetry(false);
  }, []);

  useEffect(() => {
    void loadCityData(location);
    return () => {
      cityAbortRef.current?.abort();
    };
  }, [location, loadCityData]);

  const localComputed = useMemo(() => {
    if (!snapshot) return null;
    return buildRecommendationsAndLedger(profile, snapshot, adoptedActionIds);
  }, [profile, snapshot, adoptedActionIds]);

  const syncPlan = useCallback(
    async (snap: AirQualitySnapshot) => {
      const reqId = ++planReqIdRef.current;
      setPlanError(null);
      try {
        const res = await fetchPlanApi({
          location: snap.location,
          profile,
          adoptedActionIds,
          sessionGeminiKey,
        });
        if (reqId === planReqIdRef.current) {
          setPlan(res);
        }
      } catch (err) {
        if (reqId === planReqIdRef.current) {
          setPlanError(
            err instanceof Error
              ? err.message
              : 'Could not refresh tailored routine plan.',
          );
        }
      }
    },
    [profile, adoptedActionIds, sessionGeminiKey],
  );

  useEffect(() => {
    if (!snapshot) return;
    const timer = setTimeout(() => {
      void syncPlan(snapshot);
    }, 220);

    return () => {
      clearTimeout(timer);
    };
  }, [snapshot, syncPlan]);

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
                <div className="brand-title">HazeLine India</div>
                <div className="brand-kicker d-none d-sm-block">
                  🇮🇳 Family Smog, Weather &amp; Clean-Air Guide
                </div>
              </div>
            </div>

            <nav aria-label="Primary sections">
              <ul className="nav nav-pills nav-pills-scroll gap-1 mb-0">
                {(
                  [
                    ['briefing', 'Daily Guide & AI', Compass],
                    ['outlook', 'Past & Next Week', CalendarRange],
                    ['indoor', 'Home Air Lab', Fan],
                    ['actions', 'Habits & Swaps', Sparkles],
                    ['community', 'Block Sheet', Users],
                  ] as Array<
                    [WorkspaceTab, string, React.ComponentType<{ size?: number }>]
                  >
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
          onSelectLocation={(loc) => {
            setGeoStatusNote(null);
            setLocation(loc);
          }}
          onRefresh={() => void loadCityData(location)}
          onDetectLocation={() => detectBrowserLocation(true)}
          isLoading={loadingTelemetry}
          detectingLocation={detectingLocation}
          geoStatusNote={geoStatusNote}
          currentReadingTime={snapshot?.current.time}
          lastUpdatedIso={snapshot?.fetchedAt}
        />

        {errorMsg && (
          <div
            className="alert alert-danger mt-3 d-flex justify-content-between align-items-center flex-wrap gap-2 fw-semibold"
            role="alert"
          >
            <span>{errorMsg}</span>
            <button
              type="button"
              className="btn btn-sm btn-outline-danger bg-white"
              onClick={() => void loadCityData(location)}
            >
              Retry
            </button>
          </div>
        )}

        {planError && (
          <div
            className="alert alert-warning mt-2 d-flex justify-content-between align-items-center flex-wrap gap-2 small"
            role="status"
          >
            <span>{planError}</span>
            {snapshot && (
              <button
                type="button"
                className="btn btn-sm btn-outline-dark bg-white"
                onClick={() => void syncPlan(snapshot)}
              >
                Retry Plan
              </button>
            )}
          </div>
        )}

        {!snapshot || !effectiveAudit || !effectiveLedger ? (
          <div className="card mt-4">
            <div className="card-body p-5 text-center font-display fs-5">
              Reading live Indian air quality &amp; 30-day weather history for{' '}
              {location.name}...
            </div>
          </div>
        ) : (
          <>
            <ObservatoryHero snapshot={snapshot} audit={effectiveAudit} />
            <ImpactLedgerBar ledger={effectiveLedger} />

            {/* Mobile/tablet drawer button */}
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
                    {timeline && (
                      <div className="card">
                        <div className="card-body p-3 p-md-4">
                          <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
                            <div>
                              <div className="form-label-caps text-sky mb-0">
                                🔮 Next 7 Days Preview
                              </div>
                              <div className="fw-bold small">
                                {timeline.nextWeekOutlook.headline}
                              </div>
                            </div>
                            <button
                              type="button"
                              className="btn btn-outline-primary btn-sm rounded-pill"
                              onClick={() => setActiveTab('outlook')}
                            >
                              View Past Week, Month &amp; Next Week →
                            </button>
                          </div>
                          <div className="row g-2">
                            {timeline.next7Days.slice(0, 4).map((d) => (
                              <div key={d.date} className="col-6 col-md-3">
                                <div
                                  className="p-2 rounded-3 bg-paper-soft border text-center"
                                  style={{ borderTop: `3px solid ${d.color}` }}
                                >
                                  <div className="fw-bold small">
                                    {d.isToday ? 'Today' : d.label.split(',')[0]}
                                  </div>
                                  <div className="mono small text-body-secondary">
                                    {d.tempMaxC}°/{d.tempMinC}°C
                                  </div>
                                  <div
                                    className="mono fw-bold small mt-1"
                                    style={{ color: d.color }}
                                  >
                                    {d.avgPm25 !== null ? `${d.avgPm25} µg` : '—'}
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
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

                {activeTab === 'outlook' &&
                  (timeline ? (
                    <WeatherOutlookPanel
                      timeline={timeline}
                      dbStatus={dbStatus}
                    />
                  ) : timelineError ? (
                    <div className="alert alert-warning d-flex justify-content-between align-items-center flex-wrap gap-2" role="alert">
                      <span>{timelineError}</span>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-dark bg-white"
                        onClick={() => void loadCityData(location)}
                      >
                        Retry
                      </button>
                    </div>
                  ) : (
                    <div className="card">
                      <div className="card-body p-4 text-body-secondary">
                        Loading past 30 days &amp; next 7 days weather outlook...
                      </div>
                    </div>
                  ))}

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
