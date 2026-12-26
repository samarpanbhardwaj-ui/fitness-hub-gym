-- Disable legacy QR registration overloads that can bypass the payment-first flow.
-- The active five-argument overload remains available to anon/authenticated:
-- public.register_member_from_qr(uuid,text,text,uuid,text)
--
-- The six-argument overload accepts partial payments.
REVOKE EXECUTE ON FUNCTION
  public.register_member_from_qr(uuid, text, text, uuid, numeric, text)
FROM PUBLIC, anon, authenticated;

-- The four-argument overload creates a membership without recording payment.
REVOKE EXECUTE ON FUNCTION
  public.register_member_from_qr(uuid, text, text, uuid)
FROM PUBLIC, anon, authenticated;

-- Do not revoke or alter the five-argument overload used by src/Registration.jsx.
