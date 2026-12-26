-- Keep QR registration membership dates consistent with the app:
-- a plan lasting N days includes its start date, so the end date is N - 1 days later.
CREATE OR REPLACE FUNCTION public.register_member_from_qr(
  p_registration_token uuid,
  p_full_name text,
  p_phone text,
  p_plan_id uuid,
  p_payment_method text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_gym_id UUID;
  v_member_id UUID;
  v_membership_id UUID;
  v_payment_id UUID;
  v_plan RECORD;
  v_name TEXT;
  v_phone TEXT;
BEGIN
  v_name := pg_catalog.btrim(p_full_name);
  v_phone := pg_catalog.regexp_replace(p_phone, '[^0-9]', '', 'g');

  IF v_name IS NULL
     OR pg_catalog.length(v_name) < 2
     OR pg_catalog.length(v_name) > 100 THEN
    RAISE EXCEPTION 'Enter a valid full name';
  END IF;

  IF v_phone IS NULL OR pg_catalog.length(v_phone) <> 10 THEN
    RAISE EXCEPTION 'Enter a valid 10-digit phone number';
  END IF;

  IF p_payment_method IS NULL
     OR p_payment_method NOT IN ('cash', 'upi', 'card', 'bank_transfer', 'other') THEN
    RAISE EXCEPTION 'Invalid payment method';
  END IF;

  SELECT gs.gym_id
  INTO v_gym_id
  FROM public.gym_settings gs
  WHERE gs.registration_token = p_registration_token;

  IF v_gym_id IS NULL THEN
    RAISE EXCEPTION 'Invalid registration link';
  END IF;

  SELECT mp.id, mp.price, mp.duration_days
  INTO v_plan
  FROM public.membership_plans mp
  WHERE mp.id = p_plan_id
    AND mp.gym_id = v_gym_id
    AND mp.is_active = TRUE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invalid membership plan';
  END IF;

  INSERT INTO public.members (gym_id, full_name, phone)
  VALUES (v_gym_id, v_name, v_phone)
  RETURNING id INTO v_member_id;

  INSERT INTO public.memberships (
    gym_id, member_id, plan_id, start_date, end_date,
    total_fee, amount_paid, balance, status
  )
  VALUES (
    v_gym_id, v_member_id, v_plan.id, CURRENT_DATE,
    CURRENT_DATE + GREATEST(v_plan.duration_days, 1) - 1,
    v_plan.price, v_plan.price, 0, 'active'
  )
  RETURNING id INTO v_membership_id;

  INSERT INTO public.payments (
    gym_id, member_id, membership_id, amount, payment_method, notes
  )
  VALUES (
    v_gym_id, v_member_id, v_membership_id,
    v_plan.price, p_payment_method, 'Paid during QR registration'
  )
  RETURNING id INTO v_payment_id;

  RETURN pg_catalog.jsonb_build_object(
    'success', TRUE,
    'member_id', v_member_id,
    'membership_id', v_membership_id,
    'payment_id', v_payment_id,
    'status', 'active',
    'payment_status', 'paid',
    'amount_paid', v_plan.price,
    'balance', 0
  );
END;
$function$;
