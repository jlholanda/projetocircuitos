
ALTER TABLE public.obstacles
  ADD COLUMN IF NOT EXISTS confirmations_yes integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS confirmations_no  integer NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION public.vote_obstacle(_obstacle_id uuid, _still_there boolean)
RETURNS public.obstacles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  row public.obstacles;
BEGIN
  IF _still_there THEN
    UPDATE public.obstacles
       SET confirmations_yes = confirmations_yes + 1
     WHERE id = _obstacle_id
     RETURNING * INTO row;
  ELSE
    UPDATE public.obstacles
       SET confirmations_no = confirmations_no + 1
     WHERE id = _obstacle_id
     RETURNING * INTO row;
  END IF;
  RETURN row;
END;
$$;

REVOKE ALL ON FUNCTION public.vote_obstacle(uuid, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.vote_obstacle(uuid, boolean) TO anon, authenticated;
