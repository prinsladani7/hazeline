import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

function sanitizeString(val: unknown, maxLen = 180): string {
  if (typeof val !== "string") return "";
  return val
    .replace(/\0/g, "")
    .replace(/<\s*\/?\s*script[^>]*>/gi, "")
    .trim()
    .slice(0, maxLen);
}

function isIndiaCoord(lat: unknown, lon: unknown): boolean {
  return (
    typeof lat === "number" &&
    typeof lon === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= 6.4 &&
    lat <= 37.6 &&
    lon >= 68.0 &&
    lon <= 97.5
  );
}

function pickDailyRow(raw: Record<string, unknown>) {
  if (!isIndiaCoord(raw.latitude, raw.longitude)) return null;
  const cityKey = sanitizeString(raw.city_key, 120);
  const cityName = sanitizeString(raw.city_name, 120);
  const date = sanitizeString(raw.date, 16);
  if (!cityKey || !cityName || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;

  return {
    city_key: cityKey,
    city_name: cityName,
    state: raw.state ? sanitizeString(raw.state, 120) : null,
    latitude: Number(raw.latitude),
    longitude: Number(raw.longitude),
    date,
    temp_max_c: Number(raw.temp_max_c ?? 0),
    temp_min_c: Number(raw.temp_min_c ?? 0),
    rain_mm: Number(raw.rain_mm ?? 0),
    wind_max_kmh: Number(raw.wind_max_kmh ?? 0),
    avg_pm25: raw.avg_pm25 === null ? null : Number(raw.avg_pm25),
    peak_pm25: raw.peak_pm25 === null ? null : Number(raw.peak_pm25),
    us_aqi: raw.us_aqi === null ? null : Number(raw.us_aqi),
    band: raw.band ? sanitizeString(raw.band, 40) : null,
    weather_icon: raw.weather_icon ? sanitizeString(raw.weather_icon, 20) : null,
    summary: raw.summary ? sanitizeString(raw.summary, 280) : null,
    is_future: Boolean(raw.is_future),
    is_predicted_pm25: Boolean(raw.is_predicted_pm25),
    source: sanitizeString(raw.source, 30) || "open-meteo",
    updated_at: new Date().toISOString(),
  };
}

function pickHourlyRow(raw: Record<string, unknown>) {
  const cityKey = sanitizeString(raw.city_key, 120);
  const cityName = sanitizeString(raw.city_name, 120);
  const ts = sanitizeString(raw.timestamp_iso, 32);
  const date = sanitizeString(raw.date, 16);
  if (!cityKey || !cityName || !ts || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;

  return {
    city_key: cityKey,
    city_name: cityName,
    timestamp_iso: ts,
    date,
    pm25: Number(raw.pm25 ?? 0),
    pm10: Number(raw.pm10 ?? 0),
    no2: Number(raw.no2 ?? 0),
    o3: Number(raw.o3 ?? 0),
    co: Number(raw.co ?? 0),
    us_aqi: Number(raw.us_aqi ?? 0),
    european_aqi: Number(raw.european_aqi ?? 0),
    temperature_c: Number(raw.temperature_c ?? 0),
    humidity_pct: Number(raw.humidity_pct ?? 0),
    wind_speed_kmh: Number(raw.wind_speed_kmh ?? 0),
    boundary_layer_m: Number(raw.boundary_layer_m ?? 0),
    inversion_risk: sanitizeString(raw.inversion_risk, 30) || "moderate",
    source: sanitizeString(raw.source, 30) || "open-meteo",
    updated_at: new Date().toISOString(),
  };
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json" },
    });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    return new Response(JSON.stringify({ error: "Missing runtime env" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }

  let body: { dailyRows?: unknown[]; hourlyRows?: unknown[] };
  try {
    body = (await req.json()) as { dailyRows?: unknown[]; hourlyRows?: unknown[] };
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const dailyRows = (Array.isArray(body.dailyRows) ? body.dailyRows.slice(0, 60) : [])
    .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === "object"))
    .map(pickDailyRow)
    .filter((r): r is NonNullable<typeof r> => r !== null);

  const hourlyRows = (Array.isArray(body.hourlyRows) ? body.hourlyRows.slice(0, 300) : [])
    .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === "object"))
    .map(pickHourlyRow)
    .filter((r): r is NonNullable<typeof r> => r !== null);

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false },
  });

  if (dailyRows.length > 0) {
    const { error } = await adminClient
      .from("daily_weather_history")
      .upsert(dailyRows, { onConflict: "city_key,date" });
    if (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }
  }

  if (hourlyRows.length > 0) {
    const { error } = await adminClient
      .from("hourly_telemetry")
      .upsert(hourlyRows, { onConflict: "city_key,timestamp_iso" });
    if (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }
  }

  return new Response(
    JSON.stringify({
      ok: true,
      upsertedDaily: dailyRows.length,
      upsertedHourly: hourlyRows.length,
    }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
});
