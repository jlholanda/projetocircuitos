
CREATE TABLE public.obstacles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL CHECK (type IN ('buraco','calcada','rampa','inclinacao','obstrucao','piso')),
  title text NOT NULL,
  description text,
  address text,
  latitude double precision,
  longitude double precision,
  reporter_name text,
  status text NOT NULL DEFAULT 'em_analise' CHECK (status IN ('em_analise','verificado')),
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT ON public.obstacles TO anon;
GRANT SELECT, INSERT ON public.obstacles TO authenticated;
GRANT ALL ON public.obstacles TO service_role;

ALTER TABLE public.obstacles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view obstacles"
  ON public.obstacles FOR SELECT
  USING (true);

CREATE POLICY "Anyone can report obstacles"
  ON public.obstacles FOR INSERT
  WITH CHECK (true);

CREATE INDEX obstacles_created_at_idx ON public.obstacles (created_at DESC);
CREATE INDEX obstacles_location_idx ON public.obstacles (latitude, longitude);
