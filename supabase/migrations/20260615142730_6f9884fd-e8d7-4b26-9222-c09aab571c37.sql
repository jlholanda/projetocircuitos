
DROP POLICY IF EXISTS "Anyone can report obstacles" ON public.obstacles;

CREATE POLICY "Anyone can report obstacles with valid data"
  ON public.obstacles FOR INSERT
  WITH CHECK (
    length(title) BETWEEN 3 AND 120
    AND (description IS NULL OR length(description) <= 1000)
    AND (address IS NULL OR length(address) <= 200)
    AND (reporter_name IS NULL OR length(reporter_name) <= 60)
    AND type IN ('buraco','calcada','rampa','inclinacao','obstrucao','piso')
    AND status = 'em_analise'
  );
