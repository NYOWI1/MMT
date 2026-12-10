# MMT Restaurant

## Project structure

| Directory | Contents |
| --- | --- |
| `app/` | Next.js routes, layouts and styles |
| `features/customer/` | Table entry, ordering, service requests and guest server actions |
| `features/staff/` | Kitchen board, request log, staff navigation and staff server actions |
| `lib/` | Shared types, formatting and server-side database access |
| `supabase/` | Versioned SQL migrations and development seed data |
| `scripts/` | Local development server and database setup |
| `tests/integration/` | PostgreSQL workflow tests |
| `public/` | Images served by the app |
| `design/` | Source artwork for the menu photos |

## Run locally

Use Node.js 22 or newer and run `npm ci`, then `npm run dev`. Open the local URL printed by Next.js. The home page opens the seeded Table 05 link in development. Use a separate browser profile to join the same table as a second guest.

To scan table QR codes from a phone on the same Wi-Fi, start the app with `npm run dev -- --lan --port 3025`. Open a table’s QR from the staff page. In LAN mode even a staff page opened on localhost generates a Wi-Fi ordering link. Restart LAN mode and refresh the QR if your Wi-Fi address changes.

Without Supabase credentials the development launcher starts a loopback PostgreSQL database and stores its data in the ignored `.local/` directory. The guest credential is an HTTP-only cookie. The database stores only its digest. Each guest can change and submit their own cart while viewing the table's group totals.

## Use hosted Supabase

Apply the SQL files in `supabase/migrations/` in numeric order to the project. For development fixtures, also run `supabase/seed.sql`. Copy `.env.example` to `.env.local` and configure the project URL and server-only secret key. The publishable key is reserved for later browser integrations. Run the app and visit `/table/<qr_token>` using the token from the restaurant table record. Production requires HTTPS for session cookies.

## Verification

Run `npm test` for the isolated PostgreSQL integration test and `npm run build` for the production compilation and type checks. Cart and order views currently refresh every four seconds. Supabase Realtime and billing are subsequent milestones.

## Staff and kitchen

Open `/admin/kitchen`. For the loopback development server, sign in as `staff@mmt.local` using the password in `.local/staff-password`. If the file starts with the staff email, use its second line as the password. This local account can advance orders through preparation and service. Queue and customer screens refresh every four seconds.

For a hosted project, provision a staff email/password account in Supabase Auth, then insert its user UUID into `public.admin_users` with role `kitchen`, `waiter` or `admin`. Kitchen staff handle preparation, waiters mark ready orders served, and admins can do both. Set `enabled=false` to revoke board access. Staff sessions last eight hours.
