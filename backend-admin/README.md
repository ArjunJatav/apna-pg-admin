# Supabase setup

The application uses Supabase as its shared source of truth when both public
connection variables are configured. Without them, the existing local preview
fixtures are used instead.

## Configure the database

1. In the Supabase SQL Editor, run [`schema.sql`](./schema.sql).
   Re-run this script on an existing installation to enable automatic bed
   creation when adding a room.
2. Add the project URL and anon/publishable key to `frontend-admin/.env.local`:

   ```text
   NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_ANON_OR_PUBLISHABLE_KEY
   ```

3. Restart the Next.js development server after changing environment variables.
4. Promote a trusted account to Super Admin from the SQL Editor:

   ```sql
   update public.apna_profiles
   set role = 'super_admin'
   where email = 'admin@example.com';
   ```

   The signup flow intentionally creates PG Owner accounts only. Do not expose a
   service-role key in the browser or use user-editable auth metadata to grant
   Super Admin access.

The schema creates `apna_*` tables to avoid changing any existing application
tables. Existing rows in a legacy `public.properties` table are not imported
automatically because the project has no reliable owner-to-property mapping.
Import those rows only after assigning each property to the correct
`apna_profiles.id`.

## Data behavior

- Owner-created properties and tenants are saved in Supabase and remain after
  refresh.
- Owners can create buildings and floors; adding a room automatically creates
  available bed slots for its sharing capacity. Room sharing capacity and bed
  assignment are enforced in the database.
- Owners can update property details and existing building, floor, room, and
  unassigned bed records. Hard deletion is not exposed, so occupied beds and
  financial history are not accidentally removed.
- Tenant reservations reserve beds, check-in marks beds occupied, and check-out
  releases beds. Property occupancy and rent totals are recalculated by database
  triggers.
- Owners can generate one rent invoice per active tenant for a selected month
  and record partial or full cash, UPI, or bank-transfer payments.
- Owners can record and edit property expenses by category. Corrections are
  voided rather than deleted, preserving an audit trail; voided entries are
  excluded from expense and profit totals.
- Dashboard collection, pending balance, expense, occupancy, and upcoming
  check-in/check-out figures are derived from the shared records.
- The Super Admin sees all rows; owners see only rows connected to their
  account, enforced by row-level security.
- Changes in the supported tables trigger a refresh in other open admin
  sessions.
- The WhatsApp action currently records a notice log; it does not connect to a
  WhatsApp provider or send a real message.
