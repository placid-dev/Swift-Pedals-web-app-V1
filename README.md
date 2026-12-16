# Swift Pedals — booking app

A small full-stack app for **Swift Pedals**, a bike shop in Nakuru. It has two halves that share one Postgres database:

- **The public shop site** — the shop's home page, a live fleet page, and a guest booking form that creates a real booking request.
- **The owner admin panel** — login-protected dashboard, fleet management, rental log, and a queue of incoming booking requests.

One fleet, one set of rentals. A bike marked out on hire in the admin panel shows as unavailable on the public site, and a booking request approved in the admin panel becomes a live rental.

---

## What it does

### Public site (no login)

| Route | What it is |
|---|---|
| `/` | The shop's home page: hero, about, rental prices, sales, reviews, gallery, booking form, visit info. |
| `/bikes` | The live fleet, read straight from the admin panel's `bikes` table: name, size, type, hourly and daily rate. Bikes that are `out` or in `maintenance` are shown greyed out and marked unavailable — not hidden — and cannot be booked. |

**Booking form** (`/` → `#book`): pick an available bike, enter rider name and phone, pick-up date and time, and a duration (1–4 hours, a full day, 2 days or 3 days). Submitting creates a **booking request** — not a rental — and the server checks the bike is free for that window before accepting, so two riders cannot book the same bike for the same hours.

On success the rider sees a **reference number** (e.g. `SP-84Z9ZM7D`), the bike, the quoted amount, pick-up and return times, and a **WhatsApp button** that opens a chat with the shop pre-filled with the reference. No payment is taken online. Riders book as guests — there are no rider accounts.

### Admin panel (login required)

| Route | What it is |
|---|---|
| `/login`, `/signup` | Email/password accounts. |
| `/admin` | Dashboard: bikes out right now with rider name, phone, start time, due time, amount and an overdue flag; a banner when booking requests are waiting; and statistics — bikes out vs. available, rentals this week and this month, revenue this month and all time, average rental length, most-rented bike, overdue count, bikes in maintenance. |
| `/admin/bikes` | Fleet: add, edit and remove bikes — name, size, type, hourly rate (default KES 50), daily rate (default KES 350), status (`available` / `out` / `maintenance`), notes. |
| `/admin/rentals` | Rental log: start a rental, mark one returned, filter by active / returned / overdue / all. |
| `/admin/requests` | Incoming booking requests with rider, phone, bike, requested window, length, amount and reference. **Approve** turns the request into a live rental and marks the bike out; **Decline** frees the slot. Filter by pending / approved / declined / all. |

Every admin query is scoped to the signed-in owner (`ctx.user.id`), so one shop never sees another shop's fleet or rentals.

### How the double-booking guard works

`createBookingRequest` runs inside a transaction: it locks the bike row, then performs a guarded `INSERT … SELECT` with `NOT EXISTS` clauses against both live rentals and undecided (`pending` / `approved`) booking requests for the same bike and overlapping window. If the window is taken the insert returns no rows and the API answers `409 Conflict`. The quote is computed in SQL from the bike's own rates, so it cannot drift from the fleet.

A declined request no longer blocks its window, so the slot is free again.

---

## Tech stack

- **Frontend:** React 19, Vite 8, Tailwind CSS 4, wouter (routing), TanStack Query, tRPC client, lucide-react icons.
- **Backend:** Node.js 20+, Hono, tRPC 11, Zod 4, Drizzle ORM, `pg` (node-postgres) or Neon serverless HTTP driver.
- **Database:** PostgreSQL.
- **Auth:** email/password with bcrypt hashing and a signed session cookie (JWT via `jose`).
- **Tests:** Vitest 4 (Node environment).
- **Language:** TypeScript throughout.

The platform SDK lives under `server/_core/` and `client/src/_core/` (auth, database, storage, tRPC wiring, env access). Business code lives in `drizzle/schema.ts`, `server/db.ts`, `server/routers.ts`, and `client/src/`.

---

## Getting started

### Prerequisites

- Node.js **>= 20.19.0**
- pnpm **11.15.1** (the version pinned in `package.json`)
- A PostgreSQL database

### Install

```bash
pnpm install
```

### Environment variables

Create `.env` in the app root (it is gitignored). The app reads these:

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | yes | Postgres connection string. `drizzle-kit migrate` always connects over TCP, so on Neon use the direct (non-pooler) string. |
| `JWT_SECRET` | yes | Signs the session cookie. In production it must be at least 16 characters and not a placeholder. |
| `DB_DRIVER` | no | `tcp` (default, node-postgres pool) or `http` (Neon serverless HTTP). |
| `DB_POOL_MAX` | no | Max TCP connections in the pool. Default `5`. |
| `AUTH_PROVIDER` | no | `local` (default, email/password), `none`, or `sso`. This app uses `local`. |
| `APP_SLUG` | no | Per-app slug used to name the session cookie. Default `app`. |
| `PORT` | no | Web port in dev / app port in prod. Default `3000`. |
| `API_PORT` | no | API port in dev. Default `3001`. |
| `NODE_ENV` | no | `production` enables the stricter secret checks. |
| `APP_STORAGE_PRESIGN_URL`, `APP_STORAGE_TOKEN` | no | Platform file-storage credentials (the app's `files` router uses them; the shop features do not). |

`.env` is gitignored. Never commit real secrets.

### Database setup and migrations

The schema is in `drizzle/schema.ts`; ordered SQL migrations are in `drizzle/migrations/` and are the source of truth for production.

```bash
# Generate a migration after changing drizzle/schema.ts
pnpm db:generate

# Apply pending migrations to the database in DATABASE_URL
pnpm db:migrate
```

Tables:

- `users` — accounts (system table; auth columns are managed by the platform SDK).
- `files` — uploaded-file index (system table).
- `bikes` — the fleet: owner, name, size, type, hourly/daily rate, status, notes.
- `rentals` — one row per hire: bike, rider, start/due/returned times, rate type, amount, status (`active` / `returned`). "Overdue" is derived (active and due in the past), not stored.
- `booking_requests` — public booking requests: bike, unique reference, rider, start/end, rate type, quoted amount, status (`pending` / `approved` / `declined`), and the `rental_id` it became when approved.

### Run locally

```bash
pnpm dev
```

This starts the API (`tsx watch server/_core/index.ts` on `API_PORT`, default 3001) and the Vite dev server (on `PORT`, default 3000) together. Open `http://localhost:3000` for the public site and `http://localhost:3000/admin` for the admin panel.

Other scripts:

```bash
pnpm dev:api      # API only
pnpm dev:web      # Vite only
pnpm build        # build the web bundle and the server
pnpm start        # run the built server (node dist/index.js)
pnpm typecheck    # tsc --noEmit
pnpm test         # vitest run
```

### Demo data

`seed_bookings.mjs` inserts four sample booking requests for the first user in the database, using that user's available bikes. It is a dev convenience only and does nothing if requests already exist:

```bash
node seed_bookings.mjs
```

It is not wired into any npm script and is not run automatically.

---

## Tests

```bash
pnpm test
```

Vitest runs in the Node environment (no jsdom) and discovers:

- `server/**/*.test.ts` — API and data-layer tests, including the booking-request flow, approve/decline, the double-booking guard, and the platform SDK tests under `server/_core/`.
- `client/src/**/*.test.ts` — route registration checks (`App.routes.test.ts`) and formatting helpers.
- `shared/**/*.test.ts`

`pnpm typecheck` runs the TypeScript compiler across the whole project.

---

## Project structure

```
app/
├── client/
│   ├── index.html
│   ├── public/images/          # shop photos used by the public site
│   └── src/
│       ├── App.tsx             # routes: public site + /admin panel
│       ├── main.tsx
│       ├── index.css           # Tailwind + design tokens (forest green, clay, sand)
│       ├── _core/              # platform SDK: tRPC client, auth hook, protected route
│       ├── components/
│       │   ├── PublicLayout.tsx    # public site header/footer
│       │   ├── AppShell.tsx        # admin panel shell and nav
│       │   ├── BookingForm.tsx     # public booking form + confirmation
│       │   └── ui-bits.tsx         # shared small UI pieces
│       ├── pages/
│       │   ├── Home.tsx            # public home page
│       │   ├── Bikes.tsx           # public live fleet
│       │   ├── Login.tsx, Signup.tsx
│       │   ├── Dashboard.tsx       # /admin
│       │   ├── Fleet.tsx           # /admin/bikes
│       │   ├── Rentals.tsx         # /admin/rentals
│       │   └── Requests.tsx        # /admin/requests
│       └── lib/                # formatting and class-name helpers
├── server/
│   ├── _core/                  # platform SDK: auth, db, env, storage, tRPC, HTTP server
│   ├── db.ts                   # business queries: fleet, rentals, stats, booking requests
│   ├── routers.ts              # tRPC API: auth, bikes, rentals, stats, requests, booking, files
│   └── services/               # place for external integrations (currently empty)
├── shared/                     # constants and types shared by client and server
├── drizzle/
│   ├── schema.ts               # Drizzle table definitions
│   └── migrations/             # generated SQL migrations + journal
├── scripts/build-server.mjs    # bundles the server for production
├── seed_bookings.mjs           # dev-only sample booking requests
├── drizzle.config.ts
├── vite.config.ts
├── vitest.config.ts
└── package.json
```

---

## API surface (tRPC)

Mounted under `/trpc`. Procedures are grouped into routers:

- `auth` — `me`, `signup`, `login`, `logout`
- `bikes` — `list`, `create`, `update`, `remove` (protected)
- `rentals` — `list`, `active`, `start`, `return` (protected)
- `stats` — `overview`, `pendingRequests` (protected)
- `requests` — `list`, `approve`, `decline` (protected)
- `booking` — `fleet`, `checkWindow`, `create` (public — the only anonymous procedures)
- `files` — upload helpers (protected)

---

## Design

The app uses the shop's own identity rather than a generic admin theme: forest green, clay orange and sand, with Barlow Condensed headings and Manrope body text. The tokens are defined in `client/src/index.css`.

---

## Not included

- **No online payment.** The `amount` on a rental or booking request is a record of the quote, not a charge.
- **No SMS or email to riders.** The shop contacts riders by phone or WhatsApp.
- **No rider accounts.** Riders book as guests; the reference number is their only handle on a request.
- **No public cancel or edit.** A rider cannot change or cancel a booking from the site; the shop decides every request in the admin panel.
