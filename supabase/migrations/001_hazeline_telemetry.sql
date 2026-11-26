-- HazeLine India: Daily Weather History & Hourly Telemetry Schema for Supabase (PostgreSQL)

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

-- Enable Row-Level Security (RLS) on exposed public tables
ALTER TABLE public.daily_weather_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hourly_telemetry ENABLE ROW LEVEL SECURITY;

-- Allow read-only access for public/client keys; writes use the backend service_role key
DROP POLICY IF EXISTS "Public read daily weather history" ON public.daily_weather_history;
CREATE POLICY "Public read daily weather history"
  ON public.daily_weather_history
  FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Public read hourly telemetry" ON public.hourly_telemetry;
CREATE POLICY "Public read hourly telemetry"
  ON public.hourly_telemetry
  FOR SELECT
  TO anon, authenticated
  USING (true);
