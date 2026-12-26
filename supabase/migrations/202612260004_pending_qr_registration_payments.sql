-- Pending-payment QR registration workflow.
-- Existing members, memberships and payments are not modified.
ALTER TABLE public.member_registrations
  ADD COLUMN IF NOT EXISTS plan_id uuid REFERENCES public.membership_plans(id),
  ADD COLUMN IF NOT EXISTS payment_method text,
  ADD COLUMN IF NOT EXISTS payment_status text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS confirmed_at timestamptz,
  ADD COLUMN IF NOT EXISTS confirmed_by uuid REFERENCES auth.users(id),
  ADD COLUMN IF NOT EXISTS member_id uuid REFERENCES public.members(id),
  ADD COLUMN IF NOT EXISTS membership_id uuid REFERENCES public.memberships(id),
  ADD COLUMN IF NOT EXISTS payment_id uuid REFERENCES public.payments(id);

ALTER TABLE public.member_registrations
  DROP CONSTRAINT IF EXISTS member_registrations_payment_method_check;
ALTER TABLE public.member_registrations
  ADD CONSTRAINT member_registrations_payment_method_check
  CHECK (payment_method IS NULL OR payment_method IN ('cash','upi'));

-- Disable the legacy public QR function that immediately created a paid membership.
-- New QR registrations must use the pending-payment workflow below.
REVOKE EXECUTE ON FUNCTION public.register_member_from_qr(uuid,text,text,uuid,text)
  FROM PUBLIC, anon, authenticated;

-- Replace the old public three-argument submission function with a plan-aware version.
REVOKE EXECUTE ON FUNCTION public.submit_member_registration(uuid,text,text)
  FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.submit_member_registration(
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
  v_name text := pg_catalog.btrim(p_full_name);
  v_phone text := pg_catalog.regexp_replace(p_phone, '[^0-9]', '', 'g');
  v_registration_id uuid;
  v_gym_id uuid;
BEGIN
  IF v_name IS NULL OR pg_catalog.length(v_name) < 2 OR pg_catalog.length(v_name) > 100 THEN
    RAISE EXCEPTION 'Enter a valid full name';
  END IF;
  IF v_phone IS NULL OR pg_catalog.length(v_phone) <> 10 THEN
    RAISE EXCEPTION 'Enter a valid 10-digit phone number';
  END IF;
  SELECT gs.gym_id INTO v_gym_id
  FROM public.gym_settings gs
  WHERE gs.registration_token = p_registration_token;
  IF v_gym_id IS NULL THEN RAISE EXCEPTION 'Invalid registration link'; END IF;
  IF p_payment_method IS NULL OR p_payment_method NOT IN ('cash','upi') THEN
    RAISE EXCEPTION 'Choose Cash or UPI';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.membership_plans
    WHERE id = p_plan_id AND gym_id = v_gym_id AND is_active = true
  ) THEN
    RAISE EXCEPTION 'Invalid membership plan';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.gyms WHERE id = v_gym_id) THEN
    RAISE EXCEPTION 'Invalid gym';
  END IF;

  INSERT INTO public.member_registrations
    (gym_id, full_name, phone, status, plan_id, payment_method, payment_status)
  VALUES
    (v_gym_id, v_name, v_phone, 'pending', p_plan_id, p_payment_method, 'pending')
  RETURNING id INTO v_registration_id;

  RETURN pg_catalog.jsonb_build_object(
    'success', true,
    'registration_id', v_registration_id,
    'status', 'pending_payment'
  );
END;
$function$;

GRANT EXECUTE ON FUNCTION public.submit_member_registration(uuid,text,text,uuid,text)
  TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_pending_member_registrations(p_gym_id uuid)
RETURNS TABLE (
  id uuid, full_name text, phone text, created_at timestamptz,
  plan_id uuid, payment_method text, payment_status text, plan_name text, plan_price numeric
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_gym_manager(p_gym_id) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  RETURN QUERY
    SELECT r.id, r.full_name, r.phone, r.created_at, r.plan_id,
           r.payment_method, r.payment_status, p.plan_name, p.price
    FROM public.member_registrations r
    JOIN public.membership_plans p ON p.id = r.plan_id
    WHERE r.gym_id = p_gym_id
      AND r.status = 'pending'
      AND r.payment_status = 'pending'
    ORDER BY r.created_at ASC;
END;
$function$;

CREATE OR REPLACE FUNCTION public.confirm_member_registration_payment(
  p_registration_id uuid,
  p_payment_method text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_reg public.member_registrations%ROWTYPE;
  v_plan public.membership_plans%ROWTYPE;
  v_member_id uuid;
  v_membership_id uuid;
  v_payment_id uuid;
  v_today date := (now() AT TIME ZONE 'Asia/Kolkata')::date;
BEGIN
  SELECT * INTO v_reg
  FROM public.member_registrations
  WHERE id = p_registration_id
  FOR UPDATE;

  IF NOT FOUND THEN RAISE EXCEPTION 'Registration not found'; END IF;
  IF auth.uid() IS NULL OR NOT public.is_gym_manager(v_reg.gym_id) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  IF v_reg.status <> 'pending' OR v_reg.payment_status <> 'pending' THEN
    RAISE EXCEPTION 'This registration has already been processed';
  END IF;
  IF p_payment_method IS NULL OR p_payment_method NOT IN ('cash','upi') OR p_payment_method <> v_reg.payment_method THEN
    RAISE EXCEPTION 'Payment method does not match the application';
  END IF;

  SELECT * INTO v_plan
  FROM public.membership_plans
  WHERE id = v_reg.plan_id AND gym_id = v_reg.gym_id AND is_active = true;
  IF NOT FOUND THEN RAISE EXCEPTION 'Selected plan is no longer available'; END IF;

  IF EXISTS (
    SELECT 1 FROM public.members
    WHERE gym_id = v_reg.gym_id AND phone = v_reg.phone
  ) THEN
    RAISE EXCEPTION 'This mobile number is already registered as a member';
  END IF;

  INSERT INTO public.members
    (gym_id, membership_code, full_name, phone, status)
  VALUES
    (v_reg.gym_id, 'FH-' || pg_catalog.upper(pg_catalog.substr(pg_catalog.replace(v_reg.id::text,'-',''),1,10)),
     v_reg.full_name, v_reg.phone, 'active')
  RETURNING id INTO v_member_id;

  INSERT INTO public.memberships
    (gym_id, member_id, plan_id, start_date, end_date, total_fee, amount_paid, balance, status)
  VALUES
    (v_reg.gym_id, v_member_id, v_plan.id, v_today,
     v_today + GREATEST(v_plan.duration_days,1) - 1,
     v_plan.price, v_plan.price, 0, 'active')
  RETURNING id INTO v_membership_id;

  INSERT INTO public.payments
    (gym_id, member_id, membership_id, amount, payment_method, payment_date, notes)
  VALUES
    (v_reg.gym_id, v_member_id, v_membership_id, v_plan.price,
     p_payment_method, now(), 'QR registration payment confirmed by staff')
  RETURNING id INTO v_payment_id;

  UPDATE public.member_registrations
  SET status = 'approved', payment_status = 'paid',
      confirmed_at = now(), confirmed_by = auth.uid(),
      member_id = v_member_id, membership_id = v_membership_id,
      payment_id = v_payment_id
  WHERE id = v_reg.id;

  RETURN pg_catalog.jsonb_build_object(
    'success', true, 'member_id', v_member_id,
    'membership_id', v_membership_id, 'payment_id', v_payment_id
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.get_pending_member_registrations(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_pending_member_registrations(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.confirm_member_registration_payment(uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.confirm_member_registration_payment(uuid,text) TO authenticated;
