import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import postgres from "npm:postgres@3.4.5";

interface IngestPayload {
  initOnly?: boolean;
  dailyRows?: Array<Record<string, unknown>>;
  hourlyRows?: Array<Record<string, unknown>>;
}

let schemaReady = false;

async function ensureSchema() {
  if (schemaReady) return;
  const dbUrl = Deno.env.get("SUPABASE_DB_URL");
  if (!dbUrl) return;

  const sql = postgres(dbUrl, { max: 1, prepare: false });
  try {
    await sql.unsafe(`
      CREATE TABLE IF NOT EXISTS public.daily_weather_history (
        city_key TEXT NOT NULL,
        city_name TEXT NOT NULL,
        state TEXT,
        latitude DOUBLE PRECISION NOT NULL,
        longitude DOUBLE PRECISION NOT NULL,
        date DATE NOT NULL,
        temp_max_c DOUBLE PRECISION NOT NULL,
        temp_min_c DOUBLE PRECISION NOT NULL,
        rain_mm DOUBLE PRECISION NOT NULL DEFAULT 0,
        wind_max_kmh DOUBLE PRECISION NOT NULL DEFAULT 0,
        avg_pm25 DOUBLE PRECISION,
        peak_pm25 DOUBLE PRECISION,
        us_aqi INTEGER,
        band TEXT,
        weather_icon TEXT,
        summary TEXT,
        is_future BOOLEAN NOT NULL DEFAULT FALSE,
        is_predicted_pm25 BOOLEAN NOT NULL DEFAULT FALSE,
        source TEXT NOT NULL DEFAULT 'open-meteo',
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        PRIMARY KEY (city_key, date)
      );

      CREATE INDEX IF NOT EXISTS idx_daily_weather_city_date
        ON public.daily_weather_history (city_key, date DESC);

      CREATE TABLE IF NOT EXISTS public.hourly_telemetry (
        city_key TEXT NOT NULL,
        city_name TEXT NOT NULL,
        timestamp_iso TEXT NOT NULL,
        date DATE NOT NULL,
        pm25 DOUBLE PRECISION NOT NULL,
        pm10 DOUBLE PRECISION NOT NULL,
        no2 DOUBLE PRECISION NOT NULL,
        o3 DOUBLE PRECISION NOT NULL,
        co DOUBLE PRECISION NOT NULL,
        us_aqi INTEGER NOT NULL,
        european_aqi INTEGER NOT NULL,
        temperature_c DOUBLE PRECISION NOT NULL,
        humidity_pct DOUBLE PRECISION NOT NULL,
        wind_speed_kmh DOUBLE PRECISION NOT NULL,
        boundary_layer_m DOUBLE PRECISION NOT NULL,
        inversion_risk TEXT NOT NULL,
        source TEXT NOT NULL DEFAULT 'open-meteo',
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        PRIMARY KEY (city_key, timestamp_iso)
      );

      CREATE INDEX IF NOT EXISTS idx_hourly_telemetry_city_date
        ON public.hourly_telemetry (city_key, date DESC);

      ALTER TABLE public.daily_weather_history ENABLE ROW LEVEL SECURITY;
      ALTER TABLE public.hourly_telemetry ENABLE ROW LEVEL SECURITY;

      DO $$ BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_policies
          WHERE schemaname = 'public' AND tablename = 'daily_weather_history'
            AND policyname = 'Public read daily weather history'
        ) THEN
          CREATE POLICY "Public read daily weather history"
            ON public.daily_weather_history FOR SELECT TO anon, authenticated USING (true);
        END IF;
        IF NOT EXISTS (
          SELECT 1 FROM pg_policies
          WHERE schemaname = 'public' AND tablename = 'hourly_telemetry'
            AND policyname = 'Public read hourly telemetry'
        ) THEN
          CREATE POLICY "Public read hourly telemetry"
            ON public.hourly_telemetry FOR SELECT TO anon, authenticated USING (true);
        END IF;
      END $$;

      GRANT USAGE ON SCHEMA public TO anon, authenticated;
      GRANT SELECT ON public.daily_weather_history TO anon, authenticated;
      GRANT SELECT ON public.hourly_telemetry TO anon, authenticated;
    `);
    schemaReady = true;
  } finally {
    await sql.end();
  }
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
    return new Response(
      JSON.stringify({ error: "Missing Supabase server runtime configuration" }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }

  let body: IngestPayload;
  try {
    body = (await req.json()) as IngestPayload;
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON payload" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  await ensureSchema();
  if (body.initOnly) {
    return new Response(JSON.stringify({ ok: true, schemaReady }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }

  const dailyRows = Array.isArray(body.dailyRows) ? body.dailyRows.slice(0, 60) : [];
  const hourlyRows = Array.isArray(body.hourlyRows) ? body.hourlyRows.slice(0, 300) : [];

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
