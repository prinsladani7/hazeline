import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  SlidersHorizontal,
  Wind,
  Compass,
  Fan,
  Sparkles,
  Users,
  CalendarRange,
  Share2,
  Keyboard,
  Award,
  CheckCircle2,
  ListPlus,
  MoreVertical,
  ArrowLeft,
  ShieldCheck,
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
  getIstClockInfo,
  getSkyThemeDescriptor,
  type SkyMode,
} from './utils/skyTheme';

type WorkspaceTab =
  | 'briefing'
  | 'outlook'
  | 'indoor'
  | 'actions'
  | 'community'
  | 'invite';

const TAB_ROUTES: Record<WorkspaceTab, string> = {
  briefing: '/',
  outlook: '/outlook',
  indoor: '/indoor',
  actions: '/actions',
  community: '/community',
  invite: '/invite',
};

const ROUTE_TO_TAB: Record<string, WorkspaceTab> = {
  '/': 'briefing',
  '/guide': 'briefing',
  '/outlook': 'outlook',
  '/indoor': 'indoor',
  '/actions': 'actions',
  '/community': 'community',
  '/invite': 'invite',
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
    initialTab ?? 'briefing',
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
  const [mobileProfileOpen, setMobileProfileOpen] = useState(false);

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
  const [viewMode, setViewMode] = useState<'weather' | 'advisor'>(
    initialTab && initialTab !== 'briefing' ? 'advisor' : 'weather',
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
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const cityReqIdRef = useRef(0);
  const cityAbortRef = useRef<AbortController | null>(null);
  const planReqIdRef = useRef(0);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((cur) => (cur === msg ? null : cur));
    }, 2600);
  }, []);

  const navigateTab = useCallback((tab: WorkspaceTab) => {
    setNotFoundPath(null);
    setActiveTab(tab);
    if (typeof window !== 'undefined') {
      const targetUrl = TAB_ROUTES[tab];
      if (window.location.pathname !== targetUrl) {
        window.history.pushState({}, '', targetUrl);
      }
    }
  }, []);

  useEffect(() => {
    const onPopState = () => {
      const path = window.location.pathname;
      const mapped = ROUTE_TO_TAB[path];
      if (mapped) {
        setNotFoundPath(null);
        setActiveTab(mapped);
      } else {
        setNotFoundPath(path);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Live IST clock + dynamic time-of-day sky attribute
  useEffect(() => {
    const timer = setInterval(() => setNowTick(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);

  const skyInfo = useMemo(
    () => getSkyThemeDescriptor(skyMode, nowTick),
    [skyMode, nowTick],
  );
  const clockInfo = useMemo(() => getIstClockInfo(nowTick), [nowTick]);
  const todayForecast = timeline?.next7Days?.[0];
  const atmosphere = useMemo(
    () =>
      computeSkyAtmosphere({
        phase: skyInfo.phase,
        pm25: snapshot?.current.pm25,
        humidityPct: snapshot?.current.humidityPct,
        windSpeedKmh: snapshot?.current.windSpeedKmh,
        temperatureC: snapshot?.current.temperatureC,
        cloudCoverPct: snapshot?.current.cloudCoverPct,
        rainMm: todayForecast?.rainMm,
        weatherIcon: todayForecast?.weatherIcon,
        inversionRisk: snapshot?.current.inversionRisk,
        now: nowTick,
      }),
    [
      skyInfo.phase,
      snapshot?.current.pm25,
      snapshot?.current.humidityPct,
      snapshot?.current.windSpeedKmh,
      snapshot?.current.temperatureC,
      snapshot?.current.cloudCoverPct,
      snapshot?.current.inversionRisk,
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
      } else if (e.key === '1') navigateTab('briefing');
      else if (e.key === '2') navigateTab('outlook');
      else if (e.key === '3') navigateTab('indoor');
      else if (e.key === '4') navigateTab('actions');
      else if (e.key === '5') navigateTab('community');
      else if (e.key === '6') navigateTab('invite');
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
        id: 'nav-briefing',
        category: 'Tab',
        label: 'Go to Daily Guide & AI',
        shortcut: '1',
        run: () => navigateTab('briefing'),
      },
      {
        id: 'nav-outlook',
        category: 'Tab',
        label: 'Go to Past & Next Week Forecast',
        shortcut: '2',
        run: () => navigateTab('outlook'),
      },
      {
        id: 'nav-indoor',
        category: 'Tab',
        label: 'Go to Home Air Lab',
        shortcut: '3',
        run: () => navigateTab('indoor'),
      },
      {
        id: 'nav-actions',
        category: 'Tab',
        label: 'Go to Habits & Swaps',
        shortcut: '4',
        run: () => navigateTab('actions'),
      },
      {
        id: 'nav-community',
        category: 'Tab',
        label: 'Go to Printable Block Sheet',
        shortcut: '5',
        run: () => navigateTab('community'),
      },
      {
        id: 'nav-invite',
        category: 'Tab',
        label: 'Go to Invite Neighbors & Clean Gear',
        shortcut: '6',
        run: () => navigateTab('invite'),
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
    { key: 'briefing', label: 'Daily Guide & AI', shortLabel: 'Guide', shortcut: '1', Icon: Compass },
    { key: 'outlook', label: 'Past & Next Week', shortLabel: 'Forecast', shortcut: '2', Icon: CalendarRange },
    { key: 'indoor', label: 'Home Air Lab', shortLabel: 'Home Lab', shortcut: '3', Icon: Fan },
    { key: 'actions', label: 'Habits & Swaps', shortLabel: 'Habits', shortcut: '4', Icon: Sparkles },
    { key: 'community', label: 'Block Sheet', shortLabel: 'Block', shortcut: '5', Icon: Users },
    { key: 'invite', label: 'Invite & Gear', shortLabel: 'Invite', shortcut: '6', Icon: Share2 },
  ];

  return (
    <div className="sky-app-shell">
      <LiveSkyCanvas atmosphere={atmosphere} />
      <div className="sky-app-content">
      {/* Top Translucent Weather Header Bar (Screenshot-inspired) */}
      <header className="masthead sticky-top no-print">
        <div className="container-fluid px-3 px-xl-4 py-2">
          <div className="d-flex align-items-center justify-content-between gap-2">
            <div className="d-flex align-items-center gap-2">
              {viewMode === 'advisor' ? (
                <button
                  type="button"
                  onClick={() => setViewMode('weather')}
                  className="btn btn-sm wx-pill-btn py-1 px-3 d-inline-flex align-items-center gap-1"
                >
                  <ArrowLeft size={15} /> Weather
                </button>
              ) : (
                <span className="brand-logo-box" aria-hidden="true">
                  <Wind size={19} />
                </span>
              )}
              <div>
                <div
                  className="fw-semibold d-flex align-items-center gap-2"
                  style={{ fontSize: '1.35rem', letterSpacing: '-0.02em' }}
                >
                  <span>{location.name}</span>
                </div>
                <div className="small opacity-75" style={{ fontSize: '0.72rem' }}>
                  {skyInfo.emoji} {skyInfo.label} · {location.admin1 ?? 'India'}
                </div>
              </div>
            </div>

            <div className="d-flex align-items-center gap-1 gap-sm-2">
              <button
                type="button"
                onClick={() => setViewMode((m) => (m === 'weather' ? 'advisor' : 'weather'))}
                className="btn btn-sm wx-pill-btn py-1 px-3 d-inline-flex align-items-center gap-1"
                title="Switch between Weather Overview and Clean-Air Advisor"
              >
                <ShieldCheck size={14} />
                <span className="d-none d-sm-inline">
                  {viewMode === 'weather' ? 'Air Lab & AI' : 'Weather Overview'}
                </span>
              </button>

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

      {/* Toast Notification */}
      {toastMsg && (
        <div
          className="position-fixed top-0 end-0 p-3 no-print"
          style={{ zIndex: 1060, marginTop: 58 }}
        >
          <div className="toast show border-0 shadow-lg bg-dark text-white">
            <div className="toast-body py-2 px-3 small fw-semibold">
              {toastMsg}
            </div>
          </div>
        </div>
      )}

      {notFoundPath ? (
        <div className="container py-4" style={{ maxWidth: 820 }}>
          <NotFoundPage
            pathname={notFoundPath}
            onNavigateHome={() => {
              setViewMode('weather');
              navigateTab('briefing');
            }}
            onNavigateTab={(t) => {
              setViewMode('advisor');
              navigateTab(t);
            }}
          />
        </div>
      ) : viewMode === 'weather' ? (
        <main className="container px-3 pb-5" style={{ maxWidth: 740 }}>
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

          {!snapshot || !effectiveAudit ? (
            <div className="mt-3">
              <SkeletonDashboard cityName={location.name} />
            </div>
          ) : (
            <div className="d-grid gap-3 pt-2">
              <HourlyCurveWidget
                snapshot={snapshot}
                todayForecast={todayForecast}
                phase={skyInfo.phase}
                tempUnit={tempUnit}
                hourlyInterval={hourlyInterval}
                onClickPmBadge={() => {
                  document
                    .getElementById('wx-air-quality-card')
                    ?.scrollIntoView({ behavior: 'smooth' });
                }}
              />

              <DailyForecastCard
                timeline={timeline}
                tempUnit={tempUnit}
                multiDayMode={multiDayMode}
                onOpenFullTimeline={() => {
                  setViewMode('advisor');
                  navigateTab('outlook');
                }}
              />

              <WeatherMetricsGrid snapshot={snapshot} tempUnit={tempUnit} />

              <AirAndSunCards
                snapshot={snapshot}
                audit={effectiveAudit}
                onOpenAdvisorTab={(tab) => {
                  setViewMode('advisor');
                  navigateTab(tab);
                }}
              />

              <SkyHeroBanner
                descriptor={skyInfo}
                atmosphere={atmosphere}
                clockLabel={clockInfo.clockLabel}
                location={location}
                snapshot={snapshot}
              />

              {/* Bottom Pager Dots & Source Caption matching Screenshots 3-7 */}
              <div className="text-center py-3 no-print">
                <div className="small opacity-50 mb-2">
                  Open-Meteo Copernicus &amp; HazeLine Clean-Air Engine
                </div>
                <div className="wx-pager-dots">
                  <button
                    type="button"
                    onClick={() => setViewMode('weather')}
                    className="btn btn-link p-0 text-reset d-inline-flex align-items-center"
                    title="Weather Overview"
                    aria-label="Weather Overview page"
                  >
                    <span
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: '50%',
                        backgroundColor: 'currentColor',
                        opacity: 0.95,
                        display: 'inline-block',
                      }}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setViewMode('advisor');
                      navigateTab('briefing');
                    }}
                    className="btn btn-link p-0 text-reset d-inline-flex align-items-center"
                    title="Clean-Air Advisor & AI Workspace"
                    aria-label="Clean-Air Advisor page"
                  >
                    <span
                      style={{
                        width: 7,
                        height: 7,
                        borderRadius: '50%',
                        backgroundColor: 'currentColor',
                        opacity: 0.35,
                        display: 'inline-block',
                      }}
                    />
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>
      ) : (
      <div className="container-fluid px-3 px-xl-4 pb-5">
        <div className="row g-3 g-lg-4 mt-1 align-items-start">
          {/* Persistent SaaS Left Sidebar Navigation + Protection Tier */}
          <aside className="col-12 col-lg-3 col-xl-2 d-none d-lg-block no-print">
            <div className="sticky-sidebar d-grid gap-3">
              <div className="card">
                <div className="card-body p-2">
                  <div className="form-label-caps px-2 pt-1 mb-2">
                    Navigation
                  </div>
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
                          <span
                            className="mono"
                            style={{ fontSize: '0.68rem', opacity: 0.7 }}
                          >
                            {shortcut}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Tier-Based UI Indicator */}
              <div className="card">
                <div className="card-body p-3">
                  <div className="d-flex align-items-center gap-2 mb-2">
                    <Award size={17} className="text-pine" />
                    <span className="form-label-caps mb-0">
                      Protection Tier
                    </span>
                  </div>
                  <span
                    className={`badge rounded-pill w-100 py-2 mb-2 ${protectionTier.badgeCls}`}
                  >
                    {protectionTier.tierName}
                  </span>
                  <div className="progress mb-2" style={{ height: 7 }}>
                    <div
                      className="progress-bar bg-success"
                      style={{ width: `${protectionTier.progressPct}%` }}
                    />
                  </div>
                  <div className="small text-body-secondary" style={{ fontSize: '0.74rem' }}>
                    {protectionTier.nextHint}
                  </div>
                </div>
              </div>
            </div>
          </aside>

          {/* Main Workspace */}
          <main className="col-12 col-lg-9 col-xl-10">
            {notFoundPath ? (
              <NotFoundPage
                pathname={notFoundPath}
                onNavigateHome={() => navigateTab('briefing')}
                onNavigateTab={(t) => navigateTab(t)}
              />
            ) : (
              <>
                <SkyHeroBanner
                  descriptor={skyInfo}
                  atmosphere={atmosphere}
                  clockLabel={clockInfo.clockLabel}
                  location={location}
                  snapshot={snapshot}
                />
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
                  <SkeletonDashboard cityName={location.name} />
                ) : (
                  <>
                    <ObservatoryHero snapshot={snapshot} audit={effectiveAudit} />
                    <ImpactLedgerBar ledger={effectiveLedger} />

                    {/* Mobile/tablet Home Profile drawer button */}
                    <div className="d-flex d-lg-none justify-content-between align-items-center gap-2 mt-3 no-print">
                      <span className={`badge rounded-pill ${protectionTier.badgeCls}`}>
                        {protectionTier.tierName}
                      </span>
                      <button
                        type="button"
                        className="btn btn-outline-secondary btn-sm bg-white d-inline-flex align-items-center gap-1"
                        onClick={() => setMobileProfileOpen((v) => !v)}
                      >
                        <SlidersHorizontal size={14} />
                        {mobileProfileOpen
                          ? 'Hide Home Profile'
                          : 'Edit Home Profile'}
                      </button>
                    </div>

                    <div className="row g-3 g-lg-4 mt-1 align-items-start">
                      <div
                        className={`col-12 col-lg-4 col-xl-3 ${
                          mobileProfileOpen ? 'd-block' : 'd-none d-lg-block'
                        }`}
                      >
                        <div className="sticky-sidebar">
                          <HouseholdProfileForm
                            profile={profile}
                            onChange={setProfile}
                            onRequestReset={() =>
                              setConfirmAction('reset_profile')
                            }
                          />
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
                                      onClick={() => navigateTab('outlook')}
                                    >
                                      View Past Week, Month &amp; Next Week →
                                    </button>
                                  </div>
                                  <div className="row g-2">
                                    {timeline.next7Days.slice(0, 4).map((d) => (
                                      <div key={d.date} className="col-6 col-md-3">
                                        <div
                                          className="p-2 rounded-3 bg-paper-soft border text-center"
                                          style={{
                                            borderTop: `3px solid ${d.color}`,
                                          }}
                                        >
                                          <div className="fw-bold small">
                                            {d.isToday
                                              ? 'Today'
                                              : d.label.split(',')[0]}
                                          </div>
                                          <div className="mono small text-body-secondary">
                                            {d.tempMaxC}°/{d.tempMinC}°C
                                          </div>
                                          <div
                                            className="mono fw-bold small mt-1"
                                            style={{ color: d.color }}
                                          >
                                            {d.avgPm25 !== null
                                              ? `${d.avgPm25} µg`
                                              : '—'}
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
                              <div className="card p-4 placeholder-glow">
                                <span className="placeholder col-5 mb-2 rounded" />
                                <span className="placeholder col-12 mb-2 rounded" />
                                <span className="placeholder col-9 rounded" />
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
                            <div
                              className="alert alert-warning d-flex justify-content-between align-items-center flex-wrap gap-2"
                              role="alert"
                            >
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
                            onBulkAdd={handleBulkAdd}
                            onBulkRemove={handleBulkRemove}
                            onRequestClearAll={() =>
                              setConfirmAction('clear_actions')
                            }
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
                            <SkeletonDashboard cityName={location.name} />
                          ))}

                        {activeTab === 'invite' && (
                          <ReferralPartnerPanel
                            location={snapshot.location}
                            ledger={effectiveLedger}
                            profile={profile}
                          />
                        )}
                      </div>
                    </div>
                  </>
                )}
              </>
            )}
          </main>
        </div>
      </div>
      )}

      {/* Mobile-Optimized Fixed Bottom SaaS Navigation Bar (Advisor view only) */}
      {viewMode === 'advisor' && (
      <nav
        className="mobile-bottom-nav d-lg-none no-print"
        aria-label="Mobile quick navigation"
      >
        {navItems.map(({ key, shortLabel, Icon }) => {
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
      )}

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
        onOpenAdvisorWorkspace={() => {
          setViewMode('advisor');
          navigateTab('briefing');
        }}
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
