
-- ============================================================
-- Table: vibration_readings
-- Stores critical vibration data from ESP32 sensors with GPS
-- ============================================================

CREATE TABLE public.vibration_readings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id text NOT NULL,
  latitude double precision NOT NULL,
  longitude double precision NOT NULL,
  accuracy double precision,
  jolt_score double precision NOT NULL,
  jolt_threshold double precision NOT NULL,
  accel_magnitude double precision,
  gyro_magnitude double precision,
  severity text NOT NULL DEFAULT 'moderate'
    CHECK (severity IN ('moderate','high','critical')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Indexes for heatmap queries and time-based filtering
CREATE INDEX vibration_readings_location_idx
  ON public.vibration_readings (latitude, longitude);
CREATE INDEX vibration_readings_created_at_idx
  ON public.vibration_readings (created_at DESC);
CREATE INDEX vibration_readings_device_id_idx
  ON public.vibration_readings (device_id);
CREATE INDEX vibration_readings_severity_idx
  ON public.vibration_readings (severity);

-- RLS: open read/insert for prototype
ALTER TABLE public.vibration_readings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view vibration readings"
  ON public.vibration_readings FOR SELECT
  USING (true);

CREATE POLICY "Anyone can insert vibration readings"
  ON public.vibration_readings FOR INSERT
  WITH CHECK (
    length(device_id) BETWEEN 1 AND 60
    AND jolt_score > 0
    AND severity IN ('moderate','high','critical')
  );

-- Permissions
GRANT SELECT, INSERT ON public.vibration_readings TO anon;
GRANT SELECT, INSERT ON public.vibration_readings TO authenticated;
GRANT ALL ON public.vibration_readings TO service_role;

-- Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.vibration_readings;
ALTER TABLE public.vibration_readings REPLICA IDENTITY FULL;
