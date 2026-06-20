
-- ============================================================
-- Admin RPC functions for managing obstacles and vibrations
-- Protected by simple password check (prototype only)
-- ============================================================

-- Delete a single obstacle
CREATE OR REPLACE FUNCTION public.admin_delete_obstacle(
  _id uuid,
  _password text
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF _password != 'admin123' THEN
    RAISE EXCEPTION 'Senha inválida';
  END IF;
  DELETE FROM public.obstacles WHERE id = _id;
END;
$$;

-- Delete a single vibration reading
CREATE OR REPLACE FUNCTION public.admin_delete_vibration(
  _id uuid,
  _password text
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF _password != 'admin123' THEN
    RAISE EXCEPTION 'Senha inválida';
  END IF;
  DELETE FROM public.vibration_readings WHERE id = _id;
END;
$$;

-- Delete all vibrations in a geographic bounding box
CREATE OR REPLACE FUNCTION public.admin_delete_vibrations_area(
  _lat_min double precision,
  _lat_max double precision,
  _lng_min double precision,
  _lng_max double precision,
  _password text
) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE deleted integer;
BEGIN
  IF _password != 'admin123' THEN
    RAISE EXCEPTION 'Senha inválida';
  END IF;
  DELETE FROM public.vibration_readings
    WHERE latitude BETWEEN _lat_min AND _lat_max
      AND longitude BETWEEN _lng_min AND _lng_max;
  GET DIAGNOSTICS deleted = ROW_COUNT;
  RETURN deleted;
END;
$$;

-- Delete all vibration readings from a specific device
CREATE OR REPLACE FUNCTION public.admin_delete_device_readings(
  _device_id text,
  _password text
) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE deleted integer;
BEGIN
  IF _password != 'admin123' THEN
    RAISE EXCEPTION 'Senha inválida';
  END IF;
  DELETE FROM public.vibration_readings WHERE device_id = _device_id;
  GET DIAGNOSTICS deleted = ROW_COUNT;
  RETURN deleted;
END;
$$;

-- Delete all vibrations (clear everything)
CREATE OR REPLACE FUNCTION public.admin_clear_all_vibrations(
  _password text
) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE deleted integer;
BEGIN
  IF _password != 'admin123' THEN
    RAISE EXCEPTION 'Senha inválida';
  END IF;
  DELETE FROM public.vibration_readings;
  GET DIAGNOSTICS deleted = ROW_COUNT;
  RETURN deleted;
END;
$$;

-- Delete all obstacles marked as "em_analise"
CREATE OR REPLACE FUNCTION public.admin_clear_pending_obstacles(
  _password text
) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE deleted integer;
BEGIN
  IF _password != 'admin123' THEN
    RAISE EXCEPTION 'Senha inválida';
  END IF;
  DELETE FROM public.obstacles WHERE status = 'em_analise';
  GET DIAGNOSTICS deleted = ROW_COUNT;
  RETURN deleted;
END;
$$;

-- Revoke direct access, only allow via RPC
REVOKE ALL ON FUNCTION public.admin_delete_obstacle(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_delete_obstacle(uuid, text) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.admin_delete_vibration(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_delete_vibration(uuid, text) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.admin_delete_vibrations_area(double precision, double precision, double precision, double precision, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_delete_vibrations_area(double precision, double precision, double precision, double precision, text) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.admin_delete_device_readings(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_delete_device_readings(text, text) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.admin_clear_all_vibrations(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_clear_all_vibrations(text) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.admin_clear_pending_obstacles(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_clear_pending_obstacles(text) TO anon, authenticated;
