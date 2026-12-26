-- Harden public member attendance:
-- * reject missing/invalid inputs
-- * use a fixed, empty search_path and schema-qualified objects
-- * require the member's latest membership to be active today
-- * scope all attendance operations to the supplied gym
CREATE OR REPLACE FUNCTION public.member_mark_attendance(
  p_gym_id uuid,
  p_phone text,
  p_pin text,
  p_action text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_pin_hash text;
  v_member_id uuid;
  v_attendance_id uuid;
  v_today date;
  v_membership_valid boolean;
BEGIN
  v_today := (pg_catalog.now() AT TIME ZONE 'Asia/Kolkata')::date;

  IF p_gym_id IS NULL THEN
    RAISE EXCEPTION 'Invalid gym.';
  END IF;

  IF p_phone IS NULL
     OR pg_catalog.length(pg_catalog.regexp_replace(p_phone, '[^0-9]', '', 'g')) <> 10 THEN
    RAISE EXCEPTION 'Enter a valid 10-digit mobile number.';
  END IF;

  IF p_pin IS NULL OR p_pin !~ '^[0-9]{4}$' THEN
    RAISE EXCEPTION 'Enter a valid 4-digit PIN.';
  END IF;

  IF p_action IS NULL OR p_action NOT IN ('checkin', 'checkout') THEN
    RAISE EXCEPTION 'Invalid attendance action.';
  END IF;

  SELECT gs.attendance_pin_hash
  INTO v_pin_hash
  FROM public.gym_settings AS gs
  WHERE gs.gym_id = p_gym_id;

  IF v_pin_hash IS NULL
     OR extensions.crypt(p_pin, v_pin_hash) IS DISTINCT FROM v_pin_hash THEN
    RAISE EXCEPTION 'Incorrect attendance PIN.';
  END IF;

  -- Lock the member row so simultaneous check-in/out requests for this
  -- member are serialized.
  SELECT m.id
  INTO v_member_id
  FROM public.members AS m
  WHERE m.gym_id = p_gym_id
    AND m.phone = pg_catalog.regexp_replace(p_phone, '[^0-9]', '', 'g')
    AND m.status = 'active'
  LIMIT 1
  FOR UPDATE;

  IF v_member_id IS NULL THEN
    RAISE EXCEPTION 'Member not found or inactive.';
  END IF;

  SELECT (
    ms.status = 'active'
    AND ms.start_date <= v_today
    AND ms.end_date >= v_today
  )
  INTO v_membership_valid
  FROM public.memberships AS ms
  WHERE ms.gym_id = p_gym_id
    AND ms.member_id = v_member_id
  ORDER BY ms.start_date DESC
  LIMIT 1;

  IF v_membership_valid IS DISTINCT FROM TRUE THEN
    RAISE EXCEPTION 'Your membership is not active today. Please contact reception.';
  END IF;

  IF p_action = 'checkin' THEN
    IF EXISTS (
      SELECT 1
      FROM public.attendance AS a
      WHERE a.gym_id = p_gym_id
        AND a.member_id = v_member_id
        AND a.attendance_date = v_today
        AND a.check_out_at IS NULL
    ) THEN
      RAISE EXCEPTION 'You are already checked in.';
    END IF;

    INSERT INTO public.attendance (
      gym_id, member_id, attendance_date, check_in_at
    )
    VALUES (
      p_gym_id, v_member_id, v_today, pg_catalog.now()
    );

    RETURN 'Check-in successful!';
  END IF;

  SELECT a.id
  INTO v_attendance_id
  FROM public.attendance AS a
  WHERE a.gym_id = p_gym_id
    AND a.member_id = v_member_id
    AND a.attendance_date = v_today
    AND a.check_out_at IS NULL
  ORDER BY a.check_in_at DESC
  LIMIT 1
  FOR UPDATE;

  IF v_attendance_id IS NULL THEN
    RAISE EXCEPTION 'No active check-in found.';
  END IF;

  UPDATE public.attendance AS a
  SET check_out_at = pg_catalog.now()
  WHERE a.id = v_attendance_id
    AND a.gym_id = p_gym_id;

  RETURN 'Check-out successful!';
END;
$function$;
