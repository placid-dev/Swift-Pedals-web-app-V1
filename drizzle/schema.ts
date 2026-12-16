import { pgTable, uuid, text, timestamp, index, bigint, integer } from "drizzle-orm/pg-core";

// ─────────────────────────────────────────────────────────────────────────────
// SYSTEM TABLE — managed by the scaffold. The Agent MUST NOT redefine or drop
// the auth columns here; it only ADDS business tables below (DESIGN §5.1).
//
// `password_hash` is LOCAL-auth-only. It is deliberately confined to this table
// and to server/_core/auth.ts — it never appears in SessionUser or any tRPC
// output. A future SsoAuthProvider would leave it null and link identities via
// an external-subject column; business tables keep FK'ing users.id regardless,
// so switching auth providers needs no business-schema change.
// ─────────────────────────────────────────────────────────────────────────────
export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash"), // null for SSO-linked users (future)
  name: text("name"),
  role: text("role").notNull().default("user"), // 'user' | 'admin'
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// SYSTEM TABLE — managed by the scaffold, written by server/_core/storage.ts.
// The Agent MUST NOT redefine, rename or drop it: `_core` inserts into it, so a
// rename breaks `_core`. Rows are created by storageCommit() AFTER the upload
// landed, with size/contentType read back from object storage — never from the
// client — so a row cannot point at an object that does not exist AT COMMIT TIME.
//
// That guarantee can still go stale: the platform's owner-facing storage panel
// can delete the underlying object directly. It has no access to this app's
// database, so it cannot (and does not) delete the matching row here. A row
// existing is therefore NOT a guarantee its object still exists — treat a 404
// from `/app-storage/<key>` as an expected, handle-able case in the UI, not a
// bug. `/app-storage/<key>` is also unauthenticated (no session check), so the
// URL itself is the read capability — never store something there that must
// not leak to anyone who obtains the link.
export const files = pgTable(
  "files",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // Path relative to this app's storage prefix; served at /app-storage/<key>.
    key: text("key").notNull().unique(),
    // Nullable on purpose: a public "contact form with attachment" has no
    // logged-in uploader. set null (not cascade) on user delete — this table is
    // the app's ONLY index of its objects, so deleting the row would
    // permanently lose the ability to find the file.
    ownerId: uuid("owner_id").references(() => users.id, { onDelete: "set null" }),
    name: text("name").notNull(),                        // original filename, for display
    size: bigint("size", { mode: "number" }).notNull(),  // bigint: integer caps at ~2.1GB
    contentType: text("content_type"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("files_owner_idx").on(t.ownerId), index("files_created_idx").on(t.createdAt)],
);

// ─────────────────────────────────────────────────────────────────────────────
// BUSINESS TABLES — the Agent writes these. Example below shows the expected
// pattern: FK to users.id, timestamps, an index on the owner column. Replace
// with the app's real domain, then `pnpm db:generate` to emit a migration.
// ─────────────────────────────────────────────────────────────────────────────
// ── Swift Pedals: the fleet ────────────────────────────────────────────────
// One row per bike the shop owns. `status` is the bike's own state:
//   available  — in the shop, can be rented
//   out        — currently on hire (set when a rental starts, cleared on return)
//   maintenance — off the road, not rentable
// Rates are whole KES (the shop quotes KES 50/hr, KES 350/day).
export const bikes = pgTable(
  "bikes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    size: text("size").notNull().default("M"),
    type: text("type").notNull().default("mountain"),
    hourlyRate: integer("hourly_rate").notNull().default(50),
    dailyRate: integer("daily_rate").notNull().default(350),
    status: text("status").notNull().default("available"), // available | out | maintenance
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("bikes_owner_idx").on(t.ownerId), index("bikes_status_idx").on(t.status)],
);

// ── Swift Pedals: one row per hire ─────────────────────────────────────────
// `status` is stored as active | returned. "Overdue" is NOT stored: it is
// derived (active AND due_at in the past), so a rental cannot sit in the wrong
// state because nobody ran a job to flip it.
// `amount` is a RECORD of what was charged — no payment is taken here.
export const rentals = pgTable(
  "rentals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    bikeId: uuid("bike_id")
      .notNull()
      .references(() => bikes.id, { onDelete: "cascade" }),
    riderName: text("rider_name").notNull(),
    riderPhone: text("rider_phone").notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
    dueAt: timestamp("due_at", { withTimezone: true }).notNull(),
    returnedAt: timestamp("returned_at", { withTimezone: true }),
    rateType: text("rate_type").notNull().default("hourly"), // hourly | daily
    amount: integer("amount").notNull().default(0),
    status: text("status").notNull().default("active"), // active | returned
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("rentals_owner_idx").on(t.ownerId),
    index("rentals_bike_idx").on(t.bikeId),
    index("rentals_status_idx").on(t.status),
    index("rentals_started_idx").on(t.startedAt),
  ],
);

// ── Swift Pedals: booking requests from the public site ───────────────────────
// A rider on the public booking app creates one of these. It is NOT a rental:
// nothing is out on hire and no money has changed hands until the shop approves
// it, at which point `approveBookingRequest` turns it into a real `rentals` row
// and flips the bike to `out`.
//
// `status` is pending | approved | declined. Only pending and approved rows
// block a window — a declined request frees its slot again, which is the whole
// point of declining.
//
// `reference` is the code the rider is shown on screen ("SP-7K3M9Q"). It is
// UNIQUE so a rider can quote it on WhatsApp and the shop can find the request.
// `amount` is the QUOTE worked out from the bike's rates at request time — a
// record, never a charge.
export const bookingRequests = pgTable(
  "booking_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // The shop that owns the bike. Taken from the bike, never from the client.
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    bikeId: uuid("bike_id")
      .notNull()
      .references(() => bikes.id, { onDelete: "cascade" }),
    reference: text("reference").notNull().unique(),
    riderName: text("rider_name").notNull(),
    riderPhone: text("rider_phone").notNull(),
    startAt: timestamp("start_at", { withTimezone: true }).notNull(),
    endAt: timestamp("end_at", { withTimezone: true }).notNull(),
    rateType: text("rate_type").notNull().default("hourly"), // hourly | daily
    amount: integer("amount").notNull().default(0),
    status: text("status").notNull().default("pending"), // pending | approved | declined
    // Set when the shop approves: the live rental this request became.
    rentalId: uuid("rental_id").references(() => rentals.id, { onDelete: "set null" }),
    notes: text("notes"),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("booking_owner_idx").on(t.ownerId),
    index("booking_bike_idx").on(t.bikeId),
    index("booking_status_idx").on(t.status),
    // The overlap check reads exactly this triple, so index it as one.
    index("booking_window_idx").on(t.bikeId, t.startAt, t.endAt),
  ],
);
