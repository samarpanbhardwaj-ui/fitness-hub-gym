-- Simple public QR attendance: one mark-present action per member per day.
-- Existing attendance rows and all other gym data are preserved.
CREATE OR REPLACE FUNCTION public.member_mark_present(
  p_registration_token uuid,
  p_phone text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_gym_id uuid;
  v_member_id uuid;
  v_member_name text;
  v_member_status text;
  v_today date := (pg_catalog.now() AT TIME ZONE 'Asia/Kolkata')::date;
  v_valid_membership boolean;
BEGIN
  IF p_registration_token IS NULL THEN
    RAISE EXCEPTION 'Invalid gym QR link.';
  END IF;

  IF p_phone IS NULL
     OR pg_catalog.length(pg_catalog.regexp_replace(p_phone, '[^0-9]', '', 'g')) <> 10 THEN
    RAISE EXCEPTION 'Enter a valid 10-digit mobile number.';
  END IF;

  SELECT gs.gym_id INTO v_gym_id
  FROM public.gym_settings AS gs
  WHERE gs.registration_token = p_registration_token;

  IF v_gym_id IS NULL THEN
    RAISE EXCEPTION 'Invalid gym QR link. Please contact reception.';
  END IF;

  -- Lock the matching member row to prevent two simultaneous requests
  -- from creating duplicate attendance entries.
  SELECT m.id, m.full_name, m.status
  INTO v_member_id, v_member_name, v_member_status
  FROM public.members AS m
  WHERE m.gym_id = v_gym_id
    AND m.phone = pg_catalog.regexp_replace(p_phone, '[^0-9]', '', 'g')
  LIMIT 1
  FOR UPDATE;

  IF v_member_id IS NULL THEN
    RAISE EXCEPTION 'No member found for this mobile number.';
  END IF;

  IF v_member_status <> 'active' THEN
    RAISE EXCEPTION 'This member account is inactive. Please contact reception.';
  END IF;

  SELECT (
    ms.status = 'active'
    AND ms.start_date <= v_today
    AND ms.end_date >= v_today
  ) INTO v_valid_membership
  FROM public.memberships AS ms
  WHERE ms.gym_id = v_gym_id
    AND ms.member_id = v_member_id
  ORDER BY ms.start_date DESC, ms.end_date DESC
  LIMIT 1;

  IF v_valid_membership IS DISTINCT FROM TRUE THEN
    RAISE EXCEPTION 'Your membership is not active today. Please contact reception.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.attendance AS a
    WHERE a.gym_id = v_gym_id
      AND a.member_id = v_member_id
      AND a.attendance_date = v_today
  ) THEN
    RAISE EXCEPTION 'Your attendance is already marked for today.';
  END IF;

  INSERT INTO public.attendance
    (gym_id, member_id, attendance_date, check_in_at)
  VALUES
    (v_gym_id, v_member_id, v_today, pg_catalog.now());

  RETURN 'You are marked present, ' || v_member_name || '. Have a great workout!';
END;
$function$;

REVOKE ALL ON FUNCTION public.member_mark_present(uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.member_mark_present(uuid,text) TO anon, authenticated;
