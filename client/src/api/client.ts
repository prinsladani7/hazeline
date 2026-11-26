import type {
  AirQualitySnapshot,
  AssistantChatResponse,
  ChatTurn,
  HouseholdProfile,
  LocationTarget,
  PlanResponse,
  ReverseLocationResult,
  WeatherTimeline,
} from '@shared/types';

export interface HealthResponse {
  status: string;
  service: string;
  timestamp: string;
  genai: {
    serverKeyConfigured: boolean;
    model: string;
    supportsSessionKeyHeader: boolean;
  };
}

function buildHeaders(sessionGeminiKey?: string): HeadersInit {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (sessionGeminiKey?.trim()) {
    headers['x-gemini-api-key'] = sessionGeminiKey.trim();
  }
  return headers;
}

export async function fetchHealth(): Promise<HealthResponse> {
  const res = await fetch('/api/health');
  if (!res.ok) throw new Error('Health check failed');
  return res.json() as Promise<HealthResponse>;
}

export async function fetchLocationPresets(): Promise<LocationTarget[]> {
  const res = await fetch('/api/locations/presets');
  if (!res.ok) throw new Error('Failed to load city presets');
  const data = (await res.json()) as { locations: LocationTarget[] };
  return data.locations;
}

export async function searchLocationsApi(
  query: string,
): Promise<LocationTarget[]> {
  const res = await fetch(
    `/api/locations/search?q=${encodeURIComponent(query)}`,
  );
  if (!res.ok) throw new Error('Location search failed');
  const data = (await res.json()) as { locations: LocationTarget[] };
  return data.locations;
}

export async function reverseLocateApi(
  lat: number,
  lon: number,
): Promise<ReverseLocationResult> {
  const res = await fetch(
    `/api/locations/reverse?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`,
  );
  if (!res.ok) throw new Error('Reverse location failed');
  return res.json() as Promise<ReverseLocationResult>;
}

export async function fetchTimelineApi(
  loc: LocationTarget,
): Promise<WeatherTimeline> {
  const params = new URLSearchParams({
    lat: String(loc.latitude),
    lon: String(loc.longitude),
    name: loc.name,
  });
  if (loc.admin1) params.set('admin1', loc.admin1);
  const res = await fetch(`/api/timeline?${params.toString()}`);
  if (!res.ok) throw new Error('Failed to load past & next week timeline');
  return res.json() as Promise<WeatherTimeline>;
}

export async function fetchAirQualityApi(
  loc: LocationTarget,
): Promise<AirQualitySnapshot> {
  const params = new URLSearchParams({
    lat: String(loc.latitude),
    lon: String(loc.longitude),
    name: loc.name,
    country: loc.country,
  });
  if (loc.admin1) params.set('admin1', loc.admin1);
  const res = await fetch(`/api/air-quality?${params.toString()}`);
  if (!res.ok) throw new Error('Failed to load air quality snapshot');
  return res.json() as Promise<AirQualitySnapshot>;
}

export async function fetchPlanApi(params: {
  location: LocationTarget;
  profile: HouseholdProfile;
  adoptedActionIds: string[];
  sessionGeminiKey?: string;
}): Promise<PlanResponse> {
  const res = await fetch('/api/plan', {
    method: 'POST',
    headers: buildHeaders(params.sessionGeminiKey),
    body: JSON.stringify({
      location: params.location,
      profile: params.profile,
      adoptedActionIds: params.adoptedActionIds,
    }),
  });
  if (!res.ok) {
    throw new Error('Failed to generate household air plan');
  }
  return res.json() as Promise<PlanResponse>;
}

export async function sendAssistantChatApi(params: {
  question: string;
  location: LocationTarget;
  profile: HouseholdProfile;
  adoptedActionIds: string[];
  history: ChatTurn[];
  sessionGeminiKey?: string;
}): Promise<AssistantChatResponse> {
  const res = await fetch('/api/assistant/chat', {
    method: 'POST',
    headers: buildHeaders(params.sessionGeminiKey),
    body: JSON.stringify({
      question: params.question,
      location: params.location,
      profile: params.profile,
      adoptedActionIds: params.adoptedActionIds,
      history: params.history,
    }),
  });
  if (!res.ok) {
    throw new Error('Assistant query failed');
  }
  return res.json() as Promise<AssistantChatResponse>;
}

