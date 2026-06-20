ALTER PUBLICATION supabase_realtime ADD TABLE public.obstacles;
ALTER TABLE public.obstacles REPLICA IDENTITY FULL;