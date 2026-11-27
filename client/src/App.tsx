import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Wind,
  Compass,
  Fan,
  Sparkles,
  Users,
  CalendarRange,
  Keyboard,
  Award,
  CheckCircle2,
  ListPlus,
  MoreVertical,
  Gauge,
  CloudSun,
  Menu,
  X,
  Home,
} from 'lucide-react';
import type {
  AirQualitySnapshot,
  DatabaseStatus,
  HourlyPoint,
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
import { SkeletonDashboard } from './components/SkeletonDashboard';
import { ConfirmModal } from './components/ConfirmModal';
import { NotFoundPage } from './components/NotFoundPage';
import { CommandPalette, ShortcutsModal, type CommandItem } from './components/CommandPalette';
import { OnboardingModal } from './components/OnboardingModal';
import { ReferralPartnerPanel } from './components/ReferralPartnerPanel';
import { SkyHeroBanner } from './components/SkyHeroBanner';
import { LiveSkyCanvas } from './components/LiveSkyCanvas';
import { HourlyCurveWidget } from './components/HourlyCurveWidget';
import { DailyForecastCard } from './components/DailyForecastCard';
import { WeatherMetricsGrid } from './components/WeatherMetricsGrid';
import { AirAndSunCards } from './components/AirAndSunCards';
import { CityManagementView } from './components/CityManagementView';
import { SettingsView } from './components/SettingsView';
import { useThrottledCallback } from './hooks/useTiming';
import {
  computeSkyAtmosphere,
  formatTemp,
  getIstClockInfo,
  getSkyThemeDescriptor,
  resolvePhaseFromHour,
  type SkyMode,
} from './utils/skyTheme';

type WorkspaceTab =
  | 'overview'
  | 'outlook'
  | 'metrics'
  | 'air'
  | 'indoor'
  | 'briefing'
  | 'actions'
  | 'community';

const TAB_ROUTES: Record<WorkspaceTab, string> = {
  overview: '/',
  outlook: '/outlook',
  metrics: '/metrics',
  air: '/air',
  indoor: '/indoor',
  briefing: '/ai',
  actions: '/actions',
  community: '/community',
};

const ROUTE_TO_TAB: Record<string, WorkspaceTab> = {
  '/': 'overview',
  '/weather': 'overview',
  '/outlook': 'outlook',
  '/metrics': 'metrics',
  '/air': 'air',
  '/indoor': 'indoor',
  '/ai': 'briefing',
  '/guide': 'briefing',
  '/actions': 'actions',
  '/community': 'community',
  '/invite': 'community',
};

const STORAGE_KEY = 'hazeline_india_state_v1';

const INITIAL_INDIAN_LOCATION: LocationTarget = {
  name: 'New Delhi',
  country: 'India',
  admin1: 'Delhi',
  latitude: 28.6139,
  longitude: 77.209,
  timezone: 'Asia/Kolkata',
};

interface SavedCitySummary {
  location: LocationTarget;
  tempC?: number;
  minC?: number;
  maxC?: number;
  condition?: string;
}

interface SavedState {
  profile?: HouseholdProfile;
  adoptedActionIds?: string[];
  location?: LocationTarget;
  savedCities?: SavedCitySummary[];
  onboardingDone?: boolean;
  skyMode?: SkyMode;
  tempUnit?: 'C' | 'F';
  hourlyInterval?: '1h' | '3h';
  multiDayMode?: 'list' | 'chart';
}

function loadSavedState(): SavedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as SavedState;
  } catch {
    return {};
  }
}

function computeProtectionTier(
  adoptedCount: number,
  profile: HouseholdProfile,
): {
  tierName: string;
  badgeCls: string;
  progressPct: number;
  nextHint: string;
} {
  let score = adoptedCount * 15;
  if (profile.filtrationSetup !== 'none') score += 20;
  if (profile.maskType === 'n95_kn95') score += 15;
  if (profile.hasVentedRangeHood || profile.cookingFuel === 'induction_electric') {
    score += 10;
  }
  const pct = Math.min(100, score);

  if (pct >= 80) {
    return {
      tierName: 'Community Champion',
      badgeCls: 'bg-pine-soft text-pine',
      progressPct: pct,
      nextHint: 'Max protection tier unlocked!',
    };
  }
  if (pct >= 55) {
    return {
      tierName: 'Smog-Ready Home',
      badgeCls: 'bg-sky-soft text-sky',
      progressPct: pct,
      nextHint: 'Invite neighbors or add 1 more swap for Champion tier.',
    };
  }
  if (pct >= 30) {
    return {
      tierName: 'Protected Tier',
      badgeCls: 'bg-ochre-soft text-ochre',
      progressPct: pct,
      nextHint: 'Add indoor filtration or N95 mask to reach Smog-Ready.',
    };
  }
  return {
    tierName: 'Starter Tier',
    badgeCls: 'bg-crimson-soft text-crimson',
    progressPct: Math.max(10, pct),
    nextHint: 'Adopt 2–3 habits to protect indoor breathing air.',
  };
}

export const App: React.FC = () => {
  const initialSaved = useMemo(() => loadSavedState(), []);
  const initialPath =
    typeof window !== 'undefined' ? window.location.pathname : '/';
  const initialTab = ROUTE_TO_TAB[initialPath] ?? null;

  const [activeTab, setActiveTab] = useState<WorkspaceTab>(
    initialTab ?? 'overview',
  );
  const [notFoundPath, setNotFoundPath] = useState<string | null>(
    initialTab ? null : initialPath,
  );
  const [presets, setPresets] = useState<LocationTarget[]>([
    INITIAL_INDIAN_LOCATION,
  ]);
  const [location, setLocation] = useState<LocationTarget>(
    initialSaved.location ?? INITIAL_INDIAN_LOCATION,
  );
  const [snapshot, setSnapshot] = useState<AirQualitySnapshot | null>(null);
  const [timeline, setTimeline] = useState<WeatherTimeline | null>(null);
  const [profile, setProfile] = useState<HouseholdProfile>(
    initialSaved.profile ?? DEFAULT_HOUSEHOLD_PROFILE,
  );
  const [adoptedActionIds, setAdoptedActionIds] = useState<string[]>(
    initialSaved.adoptedActionIds ?? [
      'range_hood_lid_protocol',
      'timed_afternoon_purge',
    ],
  );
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
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [lastAutosavedLabel, setLastAutosavedLabel] = useState<string | null>(
    null,
  );
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<
    null | 'reset_profile' | 'clear_actions'
  >(null);
  const [skyMode, setSkyMode] = useState<SkyMode>(
    initialSaved.skyMode ?? 'auto',
  );
  const [cityManagerOpen, setCityManagerOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [tempUnit, setTempUnit] = useState<'C' | 'F'>(
    initialSaved.tempUnit ?? 'C',
  );
  const [hourlyInterval, setHourlyInterval] = useState<'1h' | '3h'>(
    initialSaved.hourlyInterval ?? '1h',
  );
  const [multiDayMode, setMultiDayMode] = useState<'list' | 'chart'>(
    initialSaved.multiDayMode ?? 'list',
  );
  const [savedCities, setSavedCities] = useState<SavedCitySummary[]>(
    initialSaved.savedCities && initialSaved.savedCities.length > 0
      ? initialSaved.savedCities
      : [
          { location: INITIAL_INDIAN_LOCATION },
          {
            location: {
              name: 'Ahmedabad',
              country: 'India',
              admin1: 'Gujarat',
              latitude: 23.0225,
              longitude: 72.5714,
              timezone: 'Asia/Kolkata',
            },
          },
        ],
  );
  const [nowTick, setNowTick] = useState<Date>(() => new Date());
  const [selectedPreviewHour, setSelectedPreviewHour] =
    useState<HourlyPoint | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const cityReqIdRef = useRef(0);
  const cityAbortRef = useRef<AbortController | null>(null);
  const planReqIdRef = useRef(0);
  const programmaticScrollUntilRef = useRef(0);
  const initialScrollDoneRef = useRef(false);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((cur) => (cur === msg ? null : cur));
    }, 2600);
  }, []);

  const scrollToSection = useCallback((tab: WorkspaceTab, smooth = true) => {
    if (typeof document === 'undefined') return;
    programmaticScrollUntilRef.current = Date.now() + (smooth ? 850 : 250);
    const el = document.getElementById(`section-${tab}`);
    if (el) {
      el.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
    } else {
      window.scrollTo({ top: 0, behavior: smooth ? 'smooth' : 'auto' });
    }
  }, []);

  const navigateTab = useCallback(
    (tab: WorkspaceTab) => {
      setNotFoundPath(null);
      setActiveTab(tab);
      setMobileSidebarOpen(false);
      if (typeof window !== 'undefined') {
        const targetUrl = TAB_ROUTES[tab];
        if (window.location.pathname !== targetUrl) {
          window.history.pushState({}, '', targetUrl);
        }
        requestAnimationFrame(() => scrollToSection(tab, true));
      }
    },
    [scrollToSection],
  );

  useEffect(() => {
    const onPopState = () => {
      const path = window.location.pathname;
      const mapped = ROUTE_TO_TAB[path];
      if (mapped) {
        setNotFoundPath(null);
        setActiveTab(mapped);
        requestAnimationFrame(() => scrollToSection(mapped, true));
      } else {
        setNotFoundPath(path);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [scrollToSection]);

  // Live IST clock + dynamic time-of-day sky attribute
  useEffect(() => {
    const timer = setInterval(() => setNowTick(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);

  // Clear hour preview when switching cities
  useEffect(() => {
    setSelectedPreviewHour(null);
  }, [location.name, location.latitude]);

  // Derive sky theme & live atmosphere from clicked graph hour OR live clock
  const previewPhaseOverride = useMemo(() => {
    if (!selectedPreviewHour) return null;
    const hr = Number.parseInt(selectedPreviewHour.time.slice(11, 13), 10);
    return Number.isFinite(hr) ? resolvePhaseFromHour(hr) : null;
  }, [selectedPreviewHour]);

  const effectiveSkyMode: SkyMode = previewPhaseOverride ?? skyMode;
  const skyInfo = useMemo(
    () => getSkyThemeDescriptor(effectiveSkyMode, nowTick),
    [effectiveSkyMode, nowTick],
  );
  const clockInfo = useMemo(() => getIstClockInfo(nowTick), [nowTick]);
  const displayClockLabel = selectedPreviewHour
    ? `${selectedPreviewHour.time.slice(11, 16)} IST (Preview)`
    : clockInfo.clockLabel;
  const todayForecast = timeline?.next7Days?.[0];
  const atmoPoint = selectedPreviewHour ?? snapshot?.current;
  const atmosphere = useMemo(
    () =>
      computeSkyAtmosphere({
        phase: skyInfo.phase,
        pm25: atmoPoint?.pm25,
        humidityPct: atmoPoint?.humidityPct,
        windSpeedKmh: atmoPoint?.windSpeedKmh,
        temperatureC: atmoPoint?.temperatureC,
        cloudCoverPct: atmoPoint?.cloudCoverPct,
        rainMm:
          selectedPreviewHour?.rainMm ??
          (selectedPreviewHour ? 0 : todayForecast?.rainMm),
        weatherIcon: selectedPreviewHour ? undefined : todayForecast?.weatherIcon,
        inversionRisk: atmoPoint?.inversionRisk,
        now: nowTick,
      }),
    [
      skyInfo.phase,
      atmoPoint?.pm25,
      atmoPoint?.humidityPct,
      atmoPoint?.windSpeedKmh,
      atmoPoint?.temperatureC,
      atmoPoint?.cloudCoverPct,
      atmoPoint?.inversionRisk,
      selectedPreviewHour,
      todayForecast?.rainMm,
      todayForecast?.weatherIcon,
      nowTick,
    ],
  );

  // Sync live weather stats into savedCities cache for City Management cards
  useEffect(() => {
    if (!snapshot) return;
    const minC =
      todayForecast?.tempMinC ??
      Math.min(...snapshot.hourly.map((h) => h.temperatureC));
    const maxC =
      todayForecast?.tempMaxC ??
      Math.max(...snapshot.hourly.map((h) => h.temperatureC));
    const clouds = snapshot.current.cloudCoverPct ?? 25;
    const cond =
      snapshot.current.pm25 >= 110
        ? 'Winter haze'
        : clouds >= 65
          ? 'Overcast clouds'
          : clouds >= 30
            ? 'Intermittent clouds'
            : skyInfo.phase === 'night'
              ? 'Clear sky'
              : 'Mostly sunny';

    setSavedCities((prev) => {
      const idx = prev.findIndex(
        (c) =>
          c.location.name === snapshot.location.name &&
          c.location.admin1 === snapshot.location.admin1,
      );
      const updatedEntry: SavedCitySummary = {
        location: snapshot.location,
        tempC: snapshot.current.temperatureC,
        minC,
        maxC,
        condition: cond,
      };
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = updatedEntry;
        return next;
      }
      return [updatedEntry, ...prev].slice(0, 10);
    });
  }, [snapshot, todayForecast, skyInfo.phase]);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.sky = skyInfo.phase;
    }
  }, [skyInfo.phase]);

  // Autosave profile, adopted actions, sky theme, units & city to localStorage
  useEffect(() => {
    try {
      const existing = loadSavedState();
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          ...existing,
          profile,
          adoptedActionIds,
          location,
          savedCities,
          skyMode,
          tempUnit,
          hourlyInterval,
          multiDayMode,
        }),
      );
      const timeStr = new Date().toLocaleTimeString('en-IN', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      });
      setLastAutosavedLabel(`Saved ${timeStr}`);
    } catch {
      // Storage unavailable in private mode
    }
  }, [
    profile,
    adoptedActionIds,
    location,
    savedCities,
    skyMode,
    tempUnit,
    hourlyInterval,
    multiDayMode,
  ]);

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
        void fallbackToIpLocation('Browser GPS requires HTTPS or localhost.');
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
          if (manualTrigger && firstErr.code !== 1) {
            navigator.geolocation.getCurrentPosition(
              handleSuccess,
              (secondErr) => {
                void fallbackToIpLocation(describeGpsError(secondErr));
              },
              { enableHighAccuracy: false, timeout: 8000, maximumAge: 60_000 },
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
    if (!initialSaved.location) {
      detectBrowserLocation(false);
    }
  }, [detectBrowserLocation, initialSaved.location]);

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
      void fetchDatabaseStatusApi()
        .then(setDbStatus)
        .catch(() => {});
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

  // Throttled refresh & GPS triggers
  const [throttledRefresh] = useThrottledCallback(() => {
    void loadCityData(location);
    showToast(`Refreshing telemetry for ${location.name}...`);
  }, 1500);

  const [throttledGps] = useThrottledCallback(() => {
    detectBrowserLocation(true);
  }, 2000);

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
    return () => clearTimeout(timer);
  }, [snapshot, syncPlan]);

  // Optimistic habit toggles & bulk actions
  const handleToggleAction = useCallback(
    (id: string) => {
      setAdoptedActionIds((prev) => {
        const removing = prev.includes(id);
        showToast(removing ? 'Removed from your plan' : 'Added to your clean-air plan');
        return removing ? prev.filter((item) => item !== id) : [...prev, id];
      });
    },
    [showToast],
  );

  const handleBulkAdd = useCallback(
    (ids: string[]) => {
      setAdoptedActionIds((prev) => Array.from(new Set([...prev, ...ids])));
      showToast(`Committed ${ids.length} choices to your plan`);
    },
    [showToast],
  );

  const handleBulkRemove = useCallback(
    (ids: string[]) => {
      const rm = new Set(ids);
      setAdoptedActionIds((prev) => prev.filter((id) => !rm.has(id)));
      showToast(`Removed ${ids.length} choices from your plan`);
    },
    [showToast],
  );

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

  const protectionTier = useMemo(
    () => computeProtectionTier(adoptedActionIds.length, profile),
    [adoptedActionIds.length, profile],
  );

  // Initial deep-route scroll once main sections render
  useEffect(() => {
    if (
      initialScrollDoneRef.current ||
      notFoundPath ||
      !snapshot ||
      !effectiveAudit ||
      !effectiveLedger
    ) {
      return;
    }
    initialScrollDoneRef.current = true;
    if (activeTab !== 'overview') {
      requestAnimationFrame(() => scrollToSection(activeTab, false));
    }
  }, [activeTab, notFoundPath, snapshot, effectiveAudit, effectiveLedger, scrollToSection]);

  // Scrollspy: automatically highlight whichever section is currently in view while scrolling
  useEffect(() => {
    if (notFoundPath || !snapshot) return;
    const sectionOrder: WorkspaceTab[] = [
      'overview',
      'outlook',
      'metrics',
      'air',
      'indoor',
      'briefing',
      'actions',
      'community',
    ];

    const onScroll = () => {
      if (Date.now() < programmaticScrollUntilRef.current) return;

      const nearBottom =
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 36;
      let detected: WorkspaceTab = nearBottom ? 'community' : 'overview';

      if (!nearBottom) {
        for (const tab of sectionOrder) {
          const el = document.getElementById(`section-${tab}`);
          if (!el) continue;
          const top = el.getBoundingClientRect().top;
          if (top <= 150) {
            detected = tab;
          }
        }
      }

      setActiveTab((prev) => {
        if (prev !== detected) {
          const nextUrl = TAB_ROUTES[detected];
          if (window.location.pathname !== nextUrl) {
            window.history.replaceState({}, '', nextUrl);
          }
          return detected;
        }
        return prev;
      });
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [notFoundPath, snapshot]);

  // Global keyboard shortcuts (Ctrl+K, ?, 1-6, G, R)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
        return;
      }

      const tag = (e.target as HTMLElement | null)?.tagName ?? '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (paletteOpen || onboardingOpen || confirmAction) return;

      if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
      } else if (e.key === '1') navigateTab('overview');
      else if (e.key === '2') navigateTab('outlook');
      else if (e.key === '3') navigateTab('metrics');
      else if (e.key === '4') navigateTab('air');
      else if (e.key === '5') navigateTab('indoor');
      else if (e.key === '6') navigateTab('briefing');
      else if (e.key === '7') navigateTab('actions');
      else if (e.key === '8') navigateTab('community');
      else if (e.key.toLowerCase() === 'g') throttledGps();
      else if (e.key.toLowerCase() === 'r') throttledRefresh();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    paletteOpen,
    onboardingOpen,
    confirmAction,
    navigateTab,
    throttledGps,
    throttledRefresh,
  ]);

  const commandItems: CommandItem[] = useMemo(
    () => [
      {
        id: 'nav-overview',
        category: 'Tab',
        label: 'Go to Weather & Hourly Curve',
        shortcut: '1',
        run: () => navigateTab('overview'),
      },
      {
        id: 'nav-outlook',
        category: 'Tab',
        label: 'Go to Multi-Day & 30-Day Forecast',
        shortcut: '2',
        run: () => navigateTab('outlook'),
      },
      {
        id: 'nav-metrics',
        category: 'Tab',
        label: 'Go to Atmospheric Gauges',
        shortcut: '3',
        run: () => navigateTab('metrics'),
      },
      {
        id: 'nav-air',
        category: 'Tab',
        label: 'Go to Air Quality & Sun',
        shortcut: '4',
        run: () => navigateTab('air'),
      },
      {
        id: 'nav-indoor',
        category: 'Tab',
        label: 'Go to Home Air Lab',
        shortcut: '5',
        run: () => navigateTab('indoor'),
      },
      {
        id: 'nav-briefing',
        category: 'Tab',
        label: 'Go to AI Plan & Guide',
        shortcut: '6',
        run: () => navigateTab('briefing'),
      },
      {
        id: 'nav-actions',
        category: 'Tab',
        label: 'Go to Habits & Swaps',
        shortcut: '7',
        run: () => navigateTab('actions'),
      },
      {
        id: 'nav-community',
        category: 'Tab',
        label: 'Go to Home, Block & Invite',
        shortcut: '8',
        run: () => navigateTab('community'),
      },
      {
        id: 'act-gps',
        category: 'Action',
        label: 'Detect My Indian City (GPS / IP)',
        shortcut: 'G',
        run: () => throttledGps(),
      },
      {
        id: 'act-refresh',
        category: 'Action',
        label: 'Refresh Telemetry & Timeline',
        shortcut: 'R',
        run: () => throttledRefresh(),
      },
      {
        id: 'act-onboard',
        category: 'Action',
        label: 'Open 30-Second Family Setup Wizard',
        run: () => setOnboardingOpen(true),
      },
      {
        id: 'act-top3',
        category: 'Action',
        label: 'Adopt Top 3 Recommended Habits',
        run: () => handleBulkAdd(effectiveRecs.slice(0, 3).map((r) => r.id)),
      },
      {
        id: 'sky-auto',
        category: 'Action',
        label: 'Sky Theme: Auto (Live IST Clock)',
        run: () => setSkyMode('auto'),
      },
      {
        id: 'sky-morning',
        category: 'Action',
        label: 'Sky Theme: Morning Dawn',
        run: () => setSkyMode('morning'),
      },
      {
        id: 'sky-afternoon',
        category: 'Action',
        label: 'Sky Theme: Afternoon Blue Sky',
        run: () => setSkyMode('afternoon'),
      },
      {
        id: 'sky-evening',
        category: 'Action',
        label: 'Sky Theme: Sunset Evening',
        run: () => setSkyMode('evening'),
      },
      {
        id: 'sky-night',
        category: 'Action',
        label: 'Sky Theme: Starry Winter Night',
        run: () => setSkyMode('night'),
      },
      ...presets.map((p) => ({
        id: `city-${p.name}`,
        category: 'City',
        label: `Switch to ${p.name}, ${p.admin1 ?? 'India'}`,
        run: () => {
          setGeoStatusNote(null);
          setLocation(p);
        },
      })),
    ],
    [
      navigateTab,
      throttledGps,
      throttledRefresh,
      handleBulkAdd,
      effectiveRecs,
      presets,
    ],
  );

  const navItems: Array<{
    key: WorkspaceTab;
    label: string;
    shortLabel: string;
    shortcut: string;
    Icon: React.ComponentType<{ size?: number }>;
  }> = [
    { key: 'overview', label: 'Weather & Curve', shortLabel: 'Weather', shortcut: '1', Icon: CloudSun },
    { key: 'outlook', label: 'Multi-Day & 30d', shortLabel: 'Forecast', shortcut: '2', Icon: CalendarRange },
    { key: 'metrics', label: 'Weather Gauges', shortLabel: 'Gauges', shortcut: '3', Icon: Gauge },
    { key: 'air', label: 'Air Quality & Sun', shortLabel: 'Air & Sun', shortcut: '4', Icon: Compass },
    { key: 'indoor', label: 'Home Air Lab', shortLabel: 'Home Lab', shortcut: '5', Icon: Fan },
    { key: 'briefing', label: 'AI Plan & Guide', shortLabel: 'AI Plan', shortcut: '6', Icon: Sparkles },
    { key: 'actions', label: 'Habits & Swaps', shortLabel: 'Habits', shortcut: '7', Icon: Home },
    { key: 'community', label: 'Home & Community', shortLabel: 'Block', shortcut: '8', Icon: Users },
  ];

  const currentTempStr = snapshot
    ? `${formatTemp(snapshot.current.temperatureC, tempUnit)}${tempUnit === 'F' ? '°F' : '°C'}`
    : '--';

  return (
    <div className="sky-app-shell">
      <LiveSkyCanvas atmosphere={atmosphere} />
      <div className="sky-app-content">
      {/* Fixed Top Header Bar */}
      <header className="wx-fixed-header no-print">
        <div className="container-fluid px-3 px-lg-4">
          <div className="d-flex align-items-center justify-content-between gap-2">
            <div className="d-flex align-items-center gap-2">
              <button
                type="button"
                className="btn btn-link p-1 text-reset d-lg-none"
                onClick={() => setMobileSidebarOpen((v) => !v)}
                aria-label={mobileSidebarOpen ? 'Close navigation' : 'Open navigation'}
              >
                {mobileSidebarOpen ? <X size={22} /> : <Menu size={22} />}
              </button>
              <span className="brand-logo-box d-none d-sm-inline-flex" aria-hidden="true">
                <Wind size={19} />
              </span>
              <div>
                <div
                  className="fw-semibold d-flex align-items-center gap-2"
                  style={{ fontSize: '1.22rem', letterSpacing: '-0.02em', lineHeight: 1.15 }}
                >
                  <span>{location.name}</span>
                  {snapshot && (
                    <span className="badge rounded-pill bg-sky-soft text-sky mono d-none d-sm-inline-block" style={{ fontSize: '0.72rem' }}>
                      {currentTempStr}
                    </span>
                  )}
                </div>
                <div className="small opacity-75" style={{ fontSize: '0.7rem' }}>
                  {skyInfo.emoji} {skyInfo.label} · {location.admin1 ?? 'India'}
                </div>
              </div>
            </div>

            <div className="d-flex align-items-center gap-1 gap-sm-2">
              {lastAutosavedLabel && (
                <span className="badge rounded-pill bg-pine-soft text-pine d-none d-xl-inline-flex align-items-center gap-1 py-2 px-3">
                  <CheckCircle2 size={12} /> {lastAutosavedLabel}
                </span>
              )}

              <button
                type="button"
                className="btn btn-link p-2 text-reset"
                onClick={() => setCityManagerOpen(true)}
                title="City management"
                aria-label="City management"
              >
                <ListPlus size={21} />
              </button>

              <button
                type="button"
                className="btn btn-link p-2 text-reset"
                onClick={() => setSettingsOpen(true)}
                title="Settings"
                aria-label="Settings"
              >
                <MoreVertical size={20} />
              </button>

              <button
                type="button"
                className="btn btn-link p-2 text-reset d-none d-md-inline-flex"
                onClick={() => setShortcutsOpen(true)}
                title="Keyboard Shortcuts (?)"
                aria-label="Keyboard shortcuts"
              >
                <Keyboard size={16} />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Sidebar Backdrop */}
      {mobileSidebarOpen && (
        <div
          className="wx-sidebar-backdrop d-lg-none no-print"
          onClick={() => setMobileSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Fixed Left Sidebar Navigation (Desktop persistent + Mobile slide drawer) */}
      <aside
        className={`wx-fixed-sidebar no-print ${mobileSidebarOpen ? 'open' : ''}`}
        aria-label="Section navigation"
      >
        <div className="d-grid gap-3">
          <div>
            <div className="form-label-caps px-2 mb-2">Sections</div>
            <div className="d-grid gap-1">
              {navItems.map(({ key, label, shortcut, Icon }) => {
                const active = !notFoundPath && activeTab === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => navigateTab(key)}
                    className={`saas-sidebar-link justify-content-between ${
                      active ? 'active' : ''
                    }`}
                  >
                    <span className="d-inline-flex align-items-center gap-2">
                      <Icon size={16} />
                      <span>{label}</span>
                    </span>
                    <span className="mono" style={{ fontSize: '0.68rem', opacity: 0.7 }}>
                      {shortcut}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {snapshot && (
            <div className="wx-glass-card p-3">
              <div className="form-label-caps mb-1">Live Air Status</div>
              <div className="d-flex justify-content-between align-items-baseline">
                <span className="fw-bold" style={{ color: snapshot.current.category.color }}>
                  {snapshot.current.category.band}
                </span>
                <span className="mono small fw-bold">
                  PM2.5 {Math.round(snapshot.current.pm25)}
                </span>
              </div>
              <div className="small opacity-75 mt-1" style={{ fontSize: '0.73rem' }}>
                AQI {snapshot.current.category.aqi} · {snapshot.current.windSpeedKmh} km/h wind
              </div>
            </div>
          )}

          <div className="wx-glass-card p-3">
            <div className="d-flex align-items-center gap-2 mb-2">
              <Award size={16} className="text-pine" />
              <span className="form-label-caps mb-0">Protection Tier</span>
            </div>
            <span className={`badge rounded-pill w-100 py-2 mb-2 ${protectionTier.badgeCls}`}>
              {protectionTier.tierName}
            </span>
            <div className="progress mb-2" style={{ height: 6 }}>
              <div
                className="progress-bar bg-success"
                style={{ width: `${protectionTier.progressPct}%` }}
              />
            </div>
            <div className="small text-body-secondary" style={{ fontSize: '0.72rem' }}>
              {protectionTier.nextHint}
            </div>
          </div>
        </div>
      </aside>

      {/* Toast Notification */}
      {toastMsg && (
        <div
          className="position-fixed top-0 end-0 p-3 no-print"
          style={{ zIndex: 1060, marginTop: 68 }}
        >
          <div className="toast show border-0 shadow-lg bg-dark text-white">
            <div className="toast-body py-2 px-3 small fw-semibold">
              {toastMsg}
            </div>
          </div>
        </div>
      )}

      {/* Main Content Workspace offset cleanly from Fixed Header & Fixed Sidebar */}
      <main className="wx-main-workspace">
        <div className="container-fluid px-0" style={{ maxWidth: 1040 }}>
          {notFoundPath ? (
            <NotFoundPage
              pathname={notFoundPath}
              onNavigateHome={() => navigateTab('overview')}
              onNavigateTab={(t) => navigateTab(t as WorkspaceTab)}
            />
          ) : (
            <>
              {errorMsg && (
                <div
                  className="alert alert-danger mb-3 d-flex justify-content-between align-items-center flex-wrap gap-2 fw-semibold"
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

              {planError && activeTab !== 'overview' && (
                <div
                  className="alert alert-warning mb-3 d-flex justify-content-between align-items-center flex-wrap gap-2 small"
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
                <SkeletonDashboard cityName={location.name} />
              ) : (
                <div className="d-grid gap-4">
                  {/* SECTION 1: Weather Overview & Hourly Gradient Curve */}
                  <section id="section-overview" className="wx-section-anchor d-grid gap-3">
                    <div className="mx-auto w-100" style={{ maxWidth: 760 }}>
                      <HourlyCurveWidget
                        snapshot={snapshot}
                        todayForecast={todayForecast}
                        phase={skyInfo.phase}
                        tempUnit={tempUnit}
                        hourlyInterval={hourlyInterval}
                        selectedPreviewHour={selectedPreviewHour}
                        onSelectPreviewHour={(hr) => {
                          setSelectedPreviewHour(hr);
                          if (hr) {
                            showToast(
                              `Sky switched to ${hr.time.slice(11, 16)} IST (${Math.round(hr.temperatureC)}°C)`,
                            );
                          }
                        }}
                        onClickPmBadge={() => navigateTab('air')}
                      />
                      <SkyHeroBanner
                        descriptor={skyInfo}
                        atmosphere={atmosphere}
                        clockLabel={displayClockLabel}
                        location={location}
                        snapshot={snapshot}
                      />
                    </div>
                    <LocationBar
                      currentLocation={location}
                      presets={presets}
                      onSelectLocation={(loc) => {
                        setGeoStatusNote(null);
                        setLocation(loc);
                        showToast(`Switched city to ${loc.name}`);
                      }}
                      onRefresh={() => {
                        if (!throttledRefresh()) {
                          showToast('Please wait a moment before refreshing again.');
                        }
                      }}
                      onDetectLocation={() => {
                        if (!throttledGps()) {
                          showToast('GPS detection is already cooling down.');
                        }
                      }}
                      isLoading={loadingTelemetry}
                      detectingLocation={detectingLocation}
                      geoStatusNote={geoStatusNote}
                      currentReadingTime={snapshot.current.time}
                      lastUpdatedIso={snapshot.fetchedAt}
                    />
                  </section>

                  {/* SECTION 2: Multi-Day List & Past 30-Day Weather Archive */}
                  <section id="section-outlook" className="wx-section-anchor d-grid gap-3">
                    <DailyForecastCard
                      timeline={timeline}
                      tempUnit={tempUnit}
                      multiDayMode={multiDayMode}
                      onOpenFullTimeline={() => navigateTab('outlook')}
                    />
                    {timeline ? (
                      <WeatherOutlookPanel timeline={timeline} dbStatus={dbStatus} />
                    ) : timelineError ? (
                      <div className="alert alert-warning d-flex justify-content-between align-items-center">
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
                      <SkeletonDashboard cityName={location.name} />
                    )}
                  </section>

                  {/* SECTION 3: Atmospheric Weather Gauges Grid */}
                  <section id="section-metrics" className="wx-section-anchor">
                    <div className="mx-auto w-100" style={{ maxWidth: 820 }}>
                      <WeatherMetricsGrid snapshot={snapshot} tempUnit={tempUnit} />
                    </div>
                  </section>

                  {/* SECTION 4: Air Quality Circular Gauge, Sunrise/Sunset Arc & Activity Advisories */}
                  <section id="section-air" className="wx-section-anchor d-grid gap-3">
                    <div className="mx-auto w-100" style={{ maxWidth: 820 }}>
                      <AirAndSunCards
                        snapshot={snapshot}
                        audit={effectiveAudit}
                        onOpenAdvisorTab={(tab) => navigateTab(tab)}
                      />
                    </div>
                    <ObservatoryHero snapshot={snapshot} audit={effectiveAudit} />
                    <LungDoseAndDecisions
                      verdicts={activityVerdicts}
                      audit={effectiveAudit}
                      profile={profile}
                      onChangeProfile={setProfile}
                    />
                  </section>

                  {/* SECTION 5: Indoor Air Lab & Thermal Inversion Curve */}
                  <section id="section-indoor" className="wx-section-anchor d-grid gap-3">
                    <IndoorAirLab
                      profile={profile}
                      audit={effectiveAudit}
                      adoptedActionIds={adoptedActionIds}
                      onToggleAction={handleToggleAction}
                    />
                    <InversionChart
                      hourly={snapshot.hourly}
                      exposureCurve={effectiveAudit.hourlyComparison}
                      ventilationWindows={snapshot.ventilationWindows}
                      onSelectHour={(hr) => setSelectedPreviewHour(hr)}
                    />
                  </section>

                  {/* SECTION 6: AI Family Plan, Impact Summary & Interactive Chat */}
                  <section id="section-briefing" className="wx-section-anchor d-grid gap-3">
                    <ImpactLedgerBar ledger={effectiveLedger} />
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
                      <div className="card p-4 placeholder-glow">
                        <span className="placeholder col-5 mb-2 rounded" />
                        <span className="placeholder col-12 mb-2 rounded" />
                        <span className="placeholder col-9 rounded" />
                      </div>
                    )}
                  </section>

                  {/* SECTION 7: Habits & Swaps Catalog with Filters & Bulk Actions */}
                  <section id="section-actions" className="wx-section-anchor">
                    <ActionCatalogPanel
                      recommendations={effectiveRecs}
                      adoptedActionIds={adoptedActionIds}
                      onToggleAction={handleToggleAction}
                      onBulkAdd={handleBulkAdd}
                      onBulkRemove={handleBulkRemove}
                      onRequestClearAll={() => setConfirmAction('clear_actions')}
                    />
                  </section>

                  {/* SECTION 8: Household Profile, Community Bulletin & Invite Neighbors */}
                  <section id="section-community" className="wx-section-anchor">
                    <div className="row g-3 align-items-start">
                      <div className="col-12 col-xl-4">
                        <HouseholdProfileForm
                          profile={profile}
                          onChange={setProfile}
                          onRequestReset={() => setConfirmAction('reset_profile')}
                        />
                      </div>
                      <div className="col-12 col-xl-8 d-grid gap-3">
                        {plan?.synthesis ? (
                          <CommunityBulletin
                            snapshot={snapshot}
                            audit={effectiveAudit}
                            ledger={effectiveLedger}
                            synthesis={plan.synthesis}
                          />
                        ) : (
                          <SkeletonDashboard cityName={location.name} />
                        )}
                        <ReferralPartnerPanel
                          location={snapshot.location}
                          ledger={effectiveLedger}
                          profile={profile}
                        />
                      </div>
                    </div>
                  </section>
                </div>
              )}
            </>
          )}
        </div>
      </main>

      {/* Mobile Bottom Quick Nav Bar */}
      <nav
        className="mobile-bottom-nav d-lg-none no-print"
        aria-label="Mobile quick navigation"
      >
        {navItems.slice(0, 5).map(({ key, shortLabel, Icon }) => {
          const active = !notFoundPath && activeTab === key;
          return (
            <button
              key={`mob-${key}`}
              type="button"
              onClick={() => navigateTab(key)}
              className={`mobile-bottom-btn ${active ? 'active' : ''}`}
            >
              <Icon size={17} />
              <span>{shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* City Management & Settings Overlay Views (Screenshots 1 & 2) */}
      <CityManagementView
        open={cityManagerOpen}
        currentLocation={location}
        savedCities={savedCities}
        presets={presets}
        currentSnapshot={snapshot}
        tempUnit={tempUnit}
        detectingLocation={detectingLocation}
        onClose={() => setCityManagerOpen(false)}
        onSelectCity={(loc) => {
          setGeoStatusNote(null);
          setLocation(loc);
          showToast(`Switched city to ${loc.name}`);
        }}
        onAddCity={(loc) => {
          setSavedCities((prev) => {
            if (prev.some((c) => c.location.name === loc.name && c.location.admin1 === loc.admin1)) {
              return prev;
            }
            return [...prev, { location: loc }];
          });
        }}
        onRemoveCity={(loc) => {
          setSavedCities((prev) =>
            prev.filter((c) => !(c.location.name === loc.name && c.location.admin1 === loc.admin1)),
          );
        }}
        onDetectGps={() => {
          setCityManagerOpen(false);
          throttledGps();
        }}
      />

      <SettingsView
        open={settingsOpen}
        tempUnit={tempUnit}
        hourlyInterval={hourlyInterval}
        multiDayMode={multiDayMode}
        onClose={() => setSettingsOpen(false)}
        onChangeTempUnit={(u) => {
          setTempUnit(u);
          showToast(`Temperature unit set to °${u}`);
        }}
        onChangeHourlyInterval={(i) => {
          setHourlyInterval(i);
          showToast(`Hourly forecast interval: ${i === '1h' ? '1-hour' : '3-hour'}`);
        }}
        onChangeMultiDayMode={(m) => {
          setMultiDayMode(m);
          showToast(`Multi-day view set to ${m}`);
        }}
        onDetectGps={() => throttledGps()}
        onOpenAdvisorWorkspace={() => navigateTab('indoor')}
      />

      {/* Modals: Command Palette, Keyboard Shortcuts, Onboarding Wizard, Destructive Confirm */}
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        commands={commandItems}
      />

      <ShortcutsModal
        open={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
      />

      <OnboardingModal
        open={onboardingOpen}
        presets={presets}
        currentLocation={location}
        profile={profile}
        onComplete={(nextLoc, nextProfile) => {
          setLocation(nextLoc);
          setProfile(nextProfile);
          setOnboardingOpen(false);
          try {
            const cur = loadSavedState();
            localStorage.setItem(
              STORAGE_KEY,
              JSON.stringify({ ...cur, onboardingDone: true }),
            );
          } catch {
            // Ignore
          }
          showToast(`Profile tailored for ${nextLoc.name}`);
        }}
        onDismiss={() => {
          setOnboardingOpen(false);
          try {
            const cur = loadSavedState();
            localStorage.setItem(
              STORAGE_KEY,
              JSON.stringify({ ...cur, onboardingDone: true }),
            );
          } catch {
            // Ignore
          }
        }}
      />

      <ConfirmModal
        open={confirmAction !== null}
        title={
          confirmAction === 'reset_profile'
            ? 'Reset Household Profile?'
            : 'Clear All Active Clean-Air Choices?'
        }
        description={
          confirmAction === 'reset_profile'
            ? 'This will restore your home seal, cooking fuel, commute, and room settings back to default values.'
            : `This will remove all ${adoptedActionIds.length} active habits and indoor hacks from your clean-air plan.`
        }
        confirmLabel={
          confirmAction === 'reset_profile'
            ? 'Yes, Reset Profile'
            : 'Yes, Clear All'
        }
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => {
          if (confirmAction === 'reset_profile') {
            setProfile(DEFAULT_HOUSEHOLD_PROFILE);
            showToast('Household profile reset to defaults');
          } else if (confirmAction === 'clear_actions') {
            setAdoptedActionIds([]);
            showToast('Cleared all active choices');
          }
          setConfirmAction(null);
        }}
      />
      </div>
    </div>
  );
};
