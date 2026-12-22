# FITNESS HUB GYM & CARDIO

A responsive React + Supabase starter for the gym owner dashboard.

## Important status
This is a fresh replacement starter because the original ZIP was not available in the chat. It is **not yet a complete production SaaS application**. The dashboard includes owner sign-in, member listing/creation, membership plan creation, payment history and today's attendance view. Secure public QR registration, payment reconciliation workflows, renewal automation, exports, staff invitations, receipts, notifications, backups and end-to-end production testing still need to be implemented.

## 1. Configure Supabase
1. Copy `.env.example` to `.env`.
2. Set `VITE_SUPABASE_URL` to the Project URL.
3. Set `VITE_SUPABASE_PUBLISHABLE_KEY` to the `sb_publishable_...` key.
4. Never use an `sb_secret_...` key in this app.

## 2. Run locally
Install Node.js 20 or later, then in this folder run:
```bash
npm install
npm run dev
```
Open the local URL printed by Vite.

## 3. Build
```bash
npm run build
```
The deployable static site is generated in `dist/`.

## 4. Supabase prerequisites
The database tables and initial policies need to exist. Create an Auth user and connect it to the gym as described in the setup conversation. This app expects:
- `gyms`, `gym_users`, `members`, `membership_plans`, `memberships`, `payments`, `attendance`
- owner user row in `gym_users` with role `owner`

## Security / production warning
The SQL policies created earlier in the setup are an initial layer, not a full security audit. Before entering real member information:
- Add and test cross-table gym_id consistency constraints/triggers.
- Build public QR registration through a server-side Edge Function with validation, rate limiting, duplicate checks and anti-abuse controls. Do not grant anonymous access to member/payment tables.
- Restrict staff roles and sensitive operations; add audit logs.
- Test RLS using separate users and separate gyms.
- Configure backups, monitoring and privacy/consent text.
