import type {
  AirQualitySnapshot,
  AssistantChatResponse,
  ChatTurn,
  DatabaseStatus,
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
  database?: DatabaseStatus;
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

async function requestJson<T>(
  url: string,
  init: RequestInit | undefined,
  fallbackErrorMessage: string,
): Promise<T> {
  let res: Response;
  try {
    const timeoutSignal =
      typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal
        ? AbortSignal.timeout(12000)
        : undefined;
    res = await fetch(url, {
      ...init,
      signal: init?.signal ?? timeoutSignal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('Request timed out. Please check your connection and try again.');
    }
    throw new Error('Network error: unable to reach the HazeLine server.');
  }

  if (!res.ok) {
    let serverMessage = fallbackErrorMessage;
    try {
      const body = (await res.json()) as { error?: string };
      if (typeof body.error === 'string' && body.error.trim()) {
        serverMessage = body.error;
      }
    } catch {
      // Non-JSON error response; keep fallbackErrorMessage
    }
    throw new Error(serverMessage);
  }

  return res.json() as Promise<T>;
}

export async function fetchHealth(): Promise<HealthResponse> {
  return requestJson<HealthResponse>(
    '/api/health',
    undefined,
    'Health check failed',
  );
}

export async function fetchDatabaseStatusApi(): Promise<DatabaseStatus> {
  return requestJson<DatabaseStatus>(
    '/api/database/status',
    undefined,
    'Failed to check database status',
  );
}

export async function fetchLocationPresets(): Promise<LocationTarget[]> {
  const data = await requestJson<{ locations: LocationTarget[] }>(
    '/api/locations/presets',
    undefined,
    'Failed to load Indian city presets',
  );
  return data.locations;
}

export async function searchLocationsApi(
  query: string,
): Promise<LocationTarget[]> {
  const data = await requestJson<{ locations: LocationTarget[] }>(
    `/api/locations/search?q=${encodeURIComponent(query)}`,
    undefined,
    'City search failed',
  );
  return data.locations;
}

export async function reverseLocateApi(
  lat: number,
  lon: number,
): Promise<ReverseLocationResult> {
  return requestJson<ReverseLocationResult>(
    `/api/locations/reverse?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`,
    undefined,
    'Reverse location lookup failed',
  );
}

export async function detectIpLocationApi(): Promise<ReverseLocationResult> {
  return requestJson<ReverseLocationResult>(
    '/api/locations/ip',
    undefined,
    'Network location lookup failed',
  );
}

export async function fetchTimelineApi(
  loc: LocationTarget,
  signal?: AbortSignal,
): Promise<WeatherTimeline> {
  const params = new URLSearchParams({
    lat: String(loc.latitude),
    lon: String(loc.longitude),
    name: loc.name,
  });
  if (loc.admin1) params.set('admin1', loc.admin1);
  return requestJson<WeatherTimeline>(
    `/api/timeline?${params.toString()}`,
    signal ? { signal } : undefined,
    'Failed to load past & next week timeline',
  );
}

export async function fetchAirQualityApi(
  loc: LocationTarget,
  signal?: AbortSignal,
): Promise<AirQualitySnapshot> {
  const params = new URLSearchParams({
    lat: String(loc.latitude),
    lon: String(loc.longitude),
    name: loc.name,
    country: loc.country,
  });
  if (loc.admin1) params.set('admin1', loc.admin1);
  return requestJson<AirQualitySnapshot>(
    `/api/air-quality?${params.toString()}`,
    signal ? { signal } : undefined,
    'Failed to load air quality snapshot',
  );
}

export async function fetchPlanApi(params: {
  location: LocationTarget;
  profile: HouseholdProfile;
  adoptedActionIds: string[];
  sessionGeminiKey?: string;
}): Promise<PlanResponse> {
  return requestJson<PlanResponse>(
    '/api/plan',
    {
      method: 'POST',
      headers: buildHeaders(params.sessionGeminiKey),
      body: JSON.stringify({
        location: params.location,
        profile: params.profile,
        adoptedActionIds: params.adoptedActionIds,
      }),
    },
    'Failed to generate household air plan',
  );
}

export async function sendAssistantChatApi(params: {
  question: string;
  location: LocationTarget;
  profile: HouseholdProfile;
  adoptedActionIds: string[];
  history: ChatTurn[];
  sessionGeminiKey?: string;
}): Promise<AssistantChatResponse> {
  return requestJson<AssistantChatResponse>(
    '/api/assistant/chat',
    {
      method: 'POST',
      headers: buildHeaders(params.sessionGeminiKey),
      body: JSON.stringify({
        question: params.question,
        location: params.location,
        profile: params.profile,
        adoptedActionIds: params.adoptedActionIds,
        history: params.history,
      }),
    },
    'Assistant query failed',
  );
}
