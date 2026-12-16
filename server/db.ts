// ── AGENT-OWNED: business data-access ────────────────────────────────────────
// Swift Pedals admin. Every query is owner-scoped: one shop never sees another
// shop's fleet or rentals.
import { and, asc, count, desc, eq, gte, lt, sql } from "drizzle-orm";
import { atomic, db } from "./_core/db";
import { bikes, bookingRequests, rentals } from "../drizzle/schema";

export type BikeStatus = "available" | "out" | "maintenance";
export type RateType = "hourly" | "daily";

// ── Fleet ───────────────────────────────────────────────────────────────────

export async function listBikes(ownerId: string) {
  return db.select().from(bikes).where(eq(bikes.ownerId, ownerId)).orderBy(asc(bikes.name));
}

export async function createBike(input: {
  ownerId: string;
  name: string;
  size: string;
  type: string;
  hourlyRate: number;
  dailyRate: number;
  status: BikeStatus;
  notes?: string | null;
}) {
  const [row] = await db
    .insert(bikes)
    .values({
      ownerId: input.ownerId,
      name: input.name,
      size: input.size,
      type: input.type,
      hourlyRate: input.hourlyRate,
      dailyRate: input.dailyRate,
      status: input.status,
      notes: input.notes ?? null,
    })
    .returning();
  return row;
}

export async function updateBike(
  id: string,
  ownerId: string,
  patch: {
    name?: string;
    size?: string;
    type?: string;
    hourlyRate?: number;
    dailyRate?: number;
    status?: BikeStatus;
    notes?: string | null;
  },
) {
  const [row] = await db
    .update(bikes)
    .set(patch)
    .where(and(eq(bikes.id, id), eq(bikes.ownerId, ownerId)))
    .returning();
  return row ?? null;
}

export async function deleteBike(id: string, ownerId: string) {
  const [row] = await db
    .delete(bikes)
    .where(and(eq(bikes.id, id), eq(bikes.ownerId, ownerId)))
    .returning();
  return row ?? null;
}

// ── Rentals ─────────────────────────────────────────────────────────────────

/** A rental joined with its bike, plus the derived overdue flag. */
export type RentalRow = {
  id: string;
  bikeId: string;
  bikeName: string;
  bikeSize: string;
  riderName: string;
  riderPhone: string;
  startedAt: Date;
  dueAt: Date;
  returnedAt: Date | null;
  rateType: string;
  amount: number;
  status: string;
  notes: string | null;
  overdue: boolean;
};

const rentalSelection = {
  id: rentals.id,
  bikeId: rentals.bikeId,
  bikeName: bikes.name,
  bikeSize: bikes.size,
  riderName: rentals.riderName,
  riderPhone: rentals.riderPhone,
  startedAt: rentals.startedAt,
  dueAt: rentals.dueAt,
  returnedAt: rentals.returnedAt,
  rateType: rentals.rateType,
  amount: rentals.amount,
  status: rentals.status,
  notes: rentals.notes,
};

function withOverdue(rows: Omit<RentalRow, "overdue">[], now = new Date()): RentalRow[] {
  return rows.map((r) => ({
    ...r,
    overdue: r.status === "active" && r.dueAt.getTime() < now.getTime(),
  }));
}

/** filter: active | returned | overdue | all */
export async function listRentals(ownerId: string, filter: "active" | "returned" | "overdue" | "all") {
  const base = db
    .select(rentalSelection)
    .from(rentals)
    .innerJoin(bikes, eq(rentals.bikeId, bikes.id))
    .$dynamic();

  const now = new Date();
  const where =
    filter === "active"
      ? and(eq(rentals.ownerId, ownerId), eq(rentals.status, "active"))
      : filter === "returned"
        ? and(eq(rentals.ownerId, ownerId), eq(rentals.status, "returned"))
        : filter === "overdue"
          ? and(eq(rentals.ownerId, ownerId), eq(rentals.status, "active"), lt(rentals.dueAt, now))
          : eq(rentals.ownerId, ownerId);

  const rows = await base.where(where).orderBy(desc(rentals.startedAt));
  return withOverdue(rows, now);
}

/** The bikes out right now, soonest due first. */
export async function listActiveRentals(ownerId: string) {
  const now = new Date();
  const rows = await db
    .select(rentalSelection)
    .from(rentals)
    .innerJoin(bikes, eq(rentals.bikeId, bikes.id))
    .where(and(eq(rentals.ownerId, ownerId), eq(rentals.status, "active")))
    .orderBy(asc(rentals.dueAt));
  return withOverdue(rows, now);
}

/**
 * Whole KES for a hire. Hourly bills every started hour (minimum 1); daily
 * bills every started day (minimum 1). Rounded up, because a shop does not
 * hand back change for eleven minutes.
 */
export function computeAmount(input: {
  rateType: RateType;
  hourlyRate: number;
  dailyRate: number;
  startedAt: Date;
  dueAt: Date;
}): number {
  const ms = Math.max(0, input.dueAt.getTime() - input.startedAt.getTime());
  if (input.rateType === "daily") {
    const days = Math.max(1, Math.ceil(ms / 86_400_000));
    return days * input.dailyRate;
  }
  const hours = Math.max(1, Math.ceil(ms / 3_600_000));
  return hours * input.hourlyRate;
}

/**
 * Start a hire. Two writes that must both land: the rental row, and the bike
 * flipping to `out`. The bike update is guarded on `status = 'available'`, so
 * two people starting a hire on the same bike at once cannot both win — the
 * second gets zero rows back and we refuse it.
 */
export async function startRental(input: {
  ownerId: string;
  bikeId: string;
  riderName: string;
  riderPhone: string;
  startedAt: Date;
  dueAt: Date;
  rateType: RateType;
  notes?: string | null;
}) {
  const [bike] = await db
    .select()
    .from(bikes)
    .where(and(eq(bikes.id, input.bikeId), eq(bikes.ownerId, input.ownerId)))
    .limit(1);
  if (!bike) return { ok: false as const, reason: "not_found" as const };
  if (bike.status !== "available") return { ok: false as const, reason: "unavailable" as const };

  const amount = computeAmount({
    rateType: input.rateType,
    hourlyRate: bike.hourlyRate,
    dailyRate: bike.dailyRate,
    startedAt: input.startedAt,
    dueAt: input.dueAt,
  });

  const rentalId = crypto.randomUUID();
  const [inserted, updated] = await atomic((d) => [
    d
      .insert(rentals)
      .values({
        id: rentalId,
        ownerId: input.ownerId,
        bikeId: input.bikeId,
        riderName: input.riderName,
        riderPhone: input.riderPhone,
        startedAt: input.startedAt,
        dueAt: input.dueAt,
        rateType: input.rateType,
        amount,
        status: "active",
        notes: input.notes ?? null,
      })
      .returning(),
    d
      .update(bikes)
      .set({ status: "out" })
      .where(and(eq(bikes.id, input.bikeId), eq(bikes.ownerId, input.ownerId), eq(bikes.status, "available")))
      .returning(),
  ]);

  if (updated.length === 0) return { ok: false as const, reason: "unavailable" as const };
  return { ok: true as const, rental: inserted[0] };
}

/** Mark a hire returned and put the bike back on the floor. */
export async function returnRental(id: string, ownerId: string) {
  const [rental] = await db
    .select()
    .from(rentals)
    .where(and(eq(rentals.id, id), eq(rentals.ownerId, ownerId)))
    .limit(1);
  if (!rental) return { ok: false as const, reason: "not_found" as const };
  if (rental.status === "returned") return { ok: false as const, reason: "already_returned" as const };

  const now = new Date();
  const [updatedRental, updatedBike] = await atomic((d) => [
    d
      .update(rentals)
      .set({ status: "returned", returnedAt: now })
      .where(and(eq(rentals.id, id), eq(rentals.ownerId, ownerId), eq(rentals.status, "active")))
      .returning(),
    d
      .update(bikes)
      .set({ status: "available" })
      .where(and(eq(bikes.id, rental.bikeId), eq(bikes.ownerId, ownerId), eq(bikes.status, "out")))
      .returning(),
  ]);

  if (updatedRental.length === 0) return { ok: false as const, reason: "already_returned" as const };
  return { ok: true as const, rental: updatedRental[0], bike: updatedBike[0] ?? null };
}

// ── Statistics ──────────────────────────────────────────────────────────────

export type Stats = {
  bikesOut: number;
  bikesAvailable: number;
  bikesMaintenance: number;
  bikesTotal: number;
  rentalsThisWeek: number;
  rentalsThisMonth: number;
  revenueThisMonth: number;
  revenueAllTime: number;
  avgRentalHours: number;
  mostRentedBike: { name: string; hires: number } | null;
  overdueCount: number;
};

/** Monday 00:00 local, as the start of "this week". */
function startOfWeek(now: Date): Date {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  const day = d.getDay(); // 0 = Sunday
  const back = day === 0 ? 6 : day - 1;
  d.setDate(d.getDate() - back);
  return d;
}

function startOfMonth(now: Date): Date {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  d.setDate(1);
  return d;
}

export async function getStats(ownerId: string): Promise<Stats> {
  const now = new Date();
  const weekStart = startOfWeek(now);
  const monthStart = startOfMonth(now);

  const [bikeCounts, weekCount, monthAgg, allAgg, avgAgg, overdueCount, topBike] = await Promise.all([
    db
      .select({ status: bikes.status, n: count() })
      .from(bikes)
      .where(eq(bikes.ownerId, ownerId))
      .groupBy(bikes.status),
    db
      .select({ n: count() })
      .from(rentals)
      .where(and(eq(rentals.ownerId, ownerId), gte(rentals.startedAt, weekStart))),
    db
      .select({ n: count(), revenue: sql<number>`coalesce(sum(${rentals.amount}), 0)::int` })
      .from(rentals)
      .where(and(eq(rentals.ownerId, ownerId), gte(rentals.startedAt, monthStart))),
    db
      .select({ revenue: sql<number>`coalesce(sum(${rentals.amount}), 0)::int` })
      .from(rentals)
      .where(eq(rentals.ownerId, ownerId)),
    db
      .select({
        avgSecs: sql<number>`coalesce(avg(extract(epoch from (${rentals.returnedAt} - ${rentals.startedAt}))), 0)::float`,
      })
      .from(rentals)
      .where(and(eq(rentals.ownerId, ownerId), eq(rentals.status, "returned"))),
    db
      .select({ n: count() })
      .from(rentals)
      .where(and(eq(rentals.ownerId, ownerId), eq(rentals.status, "active"), lt(rentals.dueAt, now))),
    db
      .select({ bikeId: rentals.bikeId, n: count() })
      .from(rentals)
      .where(eq(rentals.ownerId, ownerId))
      .groupBy(rentals.bikeId)
      .orderBy(desc(count()))
      .limit(1),
  ]);

  const byStatus = (s: string) => Number(bikeCounts.find((b) => b.status === s)?.n ?? 0);

  let mostRentedBike: Stats["mostRentedBike"] = null;
  const top = topBike[0];
  if (top) {
    const [bike] = await db
      .select({ name: bikes.name })
      .from(bikes)
      .where(and(eq(bikes.id, top.bikeId), eq(bikes.ownerId, ownerId)))
      .limit(1);
    if (bike) mostRentedBike = { name: bike.name, hires: Number(top.n) };
  }

  return {
    bikesOut: byStatus("out"),
    bikesAvailable: byStatus("available"),
    bikesMaintenance: byStatus("maintenance"),
    bikesTotal: bikeCounts.reduce((sum, b) => sum + Number(b.n), 0),
    rentalsThisWeek: Number(weekCount[0]?.n ?? 0),
    rentalsThisMonth: Number(monthAgg[0]?.n ?? 0),
    revenueThisMonth: Number(monthAgg[0]?.revenue ?? 0),
    revenueAllTime: Number(allAgg[0]?.revenue ?? 0),
    avgRentalHours: Math.round((Number(avgAgg[0]?.avgSecs ?? 0) / 3600) * 10) / 10,
    mostRentedBike,
    overdueCount: Number(overdueCount[0]?.n ?? 0),
  };
}

// ── Public booking ───────────────────────────────────────────────────────────
// The public site reads the SAME fleet the shop maintains in the admin panel.
// It gets only what a customer may see: name, size, type, rates and whether the
// bike can be taken right now. Never a rider, a phone number or an amount.

export type PublicBike = {
  id: string;
  name: string;
  size: string;
  type: string;
  hourlyRate: number;
  dailyRate: number;
  status: string;
  /** False when the bike is out on hire or in maintenance. */
  available: boolean;
};

/**
 * Every bike in the shop, for the public bikes page. Bikes that are out or in
 * maintenance are RETURNED, not filtered out — the page greys them out and
 * marks them unavailable, which is what the shop asked for.
 */
export async function listPublicFleet(): Promise<PublicBike[]> {
  const rows = await db
    .select({
      id: bikes.id,
      name: bikes.name,
      size: bikes.size,
      type: bikes.type,
      hourlyRate: bikes.hourlyRate,
      dailyRate: bikes.dailyRate,
      status: bikes.status,
    })
    .from(bikes)
    .orderBy(asc(bikes.name));

  return rows.map((b) => ({ ...b, available: b.status === "available" }));
}

/**
 * Is this bike free for the whole window? Two things can take it: a live rental,
 * or a booking request the shop has not declined. Declined requests free their
 * slot again — that is the point of declining.
 */
export async function isWindowFree(bikeId: string, startAt: Date, endAt: Date): Promise<boolean> {
  const [bike] = await db
    .select({ status: bikes.status })
    .from(bikes)
    .where(eq(bikes.id, bikeId))
    .limit(1);
  if (!bike || bike.status !== "available") return false;

  const [clash] = await db
    .select({ n: count() })
    .from(bookingRequests)
    .where(
      and(
        eq(bookingRequests.bikeId, bikeId),
        sql`${bookingRequests.status} in ('pending','approved')`,
        lt(bookingRequests.startAt, endAt),
        gte(bookingRequests.endAt, startAt),
      ),
    );
  if (Number(clash?.n ?? 0) > 0) return false;

  const [live] = await db
    .select({ n: count() })
    .from(rentals)
    .where(
      and(
        eq(rentals.bikeId, bikeId),
        eq(rentals.status, "active"),
        lt(rentals.startedAt, endAt),
        gte(rentals.dueAt, startAt),
      ),
    );
  return Number(live?.n ?? 0) === 0;
}

/** A rider-facing reference code: SP-XXXXXXXX, unambiguous alphabet. */
function makeReference(): string {
  // No 0/O/1/I/L: a rider reads this off a screen and types it into WhatsApp.
  const alphabet = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  const body = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
  return `SP-${body}`;
}

/**
 * Create a booking request, refusing a window that is already taken.
 *
 * The check and the write are ONE transaction, and the bike row is locked
 * first, so two riders booking the same bike for the same hours cannot both
 * win: the second waits on the lock, then its guarded INSERT finds the first
 * one's row and returns zero rows. Zero rows IS the signal — never an
 * assumption that the window was free because we read it a moment ago.
 *
 * The quote is computed in SQL from the bike's own rates, so it can never
 * disagree with the fleet the shop maintains.
 */
export async function createBookingRequest(input: {
  bikeId: string;
  riderName: string;
  riderPhone: string;
  startAt: Date;
  endAt: Date;
  rateType: RateType;
  notes?: string | null;
}) {
  const id = crypto.randomUUID();
  const reference = makeReference();

  const [locked, inserted] = await atomic((d) => [
    // 1. Lock the bike row. Every other booker for this bike queues here.
    d
      .select({ id: bikes.id, status: bikes.status, ownerId: bikes.ownerId })
      .from(bikes)
      .where(eq(bikes.id, input.bikeId))
      .limit(1)
      .for("update"),
    // 2. Insert only if the bike is still available AND the window is still
    //    free. Evaluated inside the transaction, after the lock is held.
    d
      .insert(bookingRequests)
      .select((qb) =>
        qb
          .select({
            id: sql`${id}::uuid`.as("id"),
            ownerId: bikes.ownerId,
            bikeId: bikes.id,
            reference: sql`${reference}`.as("reference"),
            riderName: sql`${input.riderName}`.as("rider_name"),
            riderPhone: sql`${input.riderPhone}`.as("rider_phone"),
            startAt: sql`${input.startAt}::timestamptz`.as("start_at"),
            endAt: sql`${input.endAt}::timestamptz`.as("end_at"),
            rateType: sql`${input.rateType}`.as("rate_type"),
            // Whole KES, every started hour/day, minimum one — same rule as
            // computeAmount(), but read off the bike row inside the statement.
            amount: sql`(
              case when ${input.rateType} = 'daily'
                then greatest(1, ceil(extract(epoch from (${input.endAt}::timestamptz - ${input.startAt}::timestamptz)) / 86400.0)) * ${bikes.dailyRate}
                else greatest(1, ceil(extract(epoch from (${input.endAt}::timestamptz - ${input.startAt}::timestamptz)) / 3600.0)) * ${bikes.hourlyRate}
              end
            )::int`.as("amount"),
            status: sql`'pending'`.as("status"),
            rentalId: sql`null::uuid`.as("rental_id"),
            notes: sql`${input.notes ?? null}`.as("notes"),
            decidedAt: sql`null::timestamptz`.as("decided_at"),
            createdAt: sql`now()`.as("created_at"),
          })
          .from(bikes)
          .where(
            and(
              eq(bikes.id, input.bikeId),
              eq(bikes.status, "available"),
              sql`not exists (
                select 1 from ${bookingRequests} br
                where br.bike_id = ${bikes.id}
                  and br.status in ('pending','approved')
                  and br.start_at < ${input.endAt}::timestamptz
                  and br.end_at > ${input.startAt}::timestamptz
              )`,
              sql`not exists (
                select 1 from ${rentals} rt
                where rt.bike_id = ${bikes.id}
                  and rt.status = 'active'
                  and rt.started_at < ${input.endAt}::timestamptz
                  and rt.due_at > ${input.startAt}::timestamptz
              )`,
            ),
          ),
      )
      .returning(),
  ]);

  if (locked.length === 0) return { ok: false as const, reason: "not_found" as const };
  if (locked[0].status !== "available") return { ok: false as const, reason: "unavailable" as const };
  if (inserted.length === 0) return { ok: false as const, reason: "taken" as const };
  return { ok: true as const, request: inserted[0] };
}

// ── Booking requests, shop side ──────────────────────────────────────────────

export type BookingRequestRow = {
  id: string;
  reference: string;
  bikeId: string;
  bikeName: string;
  bikeSize: string;
  riderName: string;
  riderPhone: string;
  startAt: Date;
  endAt: Date;
  rateType: string;
  amount: number;
  status: string;
  rentalId: string | null;
  notes: string | null;
  createdAt: Date;
};

const bookingSelection = {
  id: bookingRequests.id,
  reference: bookingRequests.reference,
  bikeId: bookingRequests.bikeId,
  bikeName: bikes.name,
  bikeSize: bikes.size,
  riderName: bookingRequests.riderName,
  riderPhone: bookingRequests.riderPhone,
  startAt: bookingRequests.startAt,
  endAt: bookingRequests.endAt,
  rateType: bookingRequests.rateType,
  amount: bookingRequests.amount,
  status: bookingRequests.status,
  rentalId: bookingRequests.rentalId,
  notes: bookingRequests.notes,
  createdAt: bookingRequests.createdAt,
};

/** filter: pending | approved | declined | all */
export async function listBookingRequests(
  ownerId: string,
  filter: "pending" | "approved" | "declined" | "all",
): Promise<BookingRequestRow[]> {
  const base = db
    .select(bookingSelection)
    .from(bookingRequests)
    .innerJoin(bikes, eq(bookingRequests.bikeId, bikes.id))
    .$dynamic();

  const where =
    filter === "all"
      ? eq(bookingRequests.ownerId, ownerId)
      : and(eq(bookingRequests.ownerId, ownerId), eq(bookingRequests.status, filter));

  return base.where(where).orderBy(asc(bookingRequests.startAt));
}

/** How many requests are waiting on the shop — the dashboard badge. */
export async function countPendingRequests(ownerId: string): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(bookingRequests)
    .where(and(eq(bookingRequests.ownerId, ownerId), eq(bookingRequests.status, "pending")));
  return Number(row?.n ?? 0);
}

/**
 * Approve a request: it becomes a live rental and the bike goes out.
 *
 * Three writes that must all land or none: the rental row, the bike flipping to
 * `out`, and the request marked approved with a pointer to the rental. The bike
 * update is guarded on `status = 'available'` and the request on
 * `status = 'pending'`, so a double-click or two staff members approving at once
 * cannot produce two rentals — the loser gets zero rows back.
 */
export async function approveBookingRequest(id: string, ownerId: string) {
  const [request] = await db
    .select()
    .from(bookingRequests)
    .where(and(eq(bookingRequests.id, id), eq(bookingRequests.ownerId, ownerId)))
    .limit(1);
  if (!request) return { ok: false as const, reason: "not_found" as const };
  if (request.status !== "pending") return { ok: false as const, reason: "already_decided" as const };

  const [bike] = await db
    .select()
    .from(bikes)
    .where(and(eq(bikes.id, request.bikeId), eq(bikes.ownerId, ownerId)))
    .limit(1);
  if (!bike) return { ok: false as const, reason: "not_found" as const };
  if (bike.status !== "available") return { ok: false as const, reason: "bike_unavailable" as const };

  const rentalId = crypto.randomUUID();
  const now = new Date();

  const [rentalRows, bikeRows, requestRows] = await atomic((d) => [
    d
      .insert(rentals)
      .values({
        id: rentalId,
        ownerId,
        bikeId: request.bikeId,
        riderName: request.riderName,
        riderPhone: request.riderPhone,
        startedAt: request.startAt,
        dueAt: request.endAt,
        rateType: request.rateType,
        amount: request.amount,
        status: "active",
        notes: request.notes,
      })
      .returning(),
    d
      .update(bikes)
      .set({ status: "out" })
      .where(and(eq(bikes.id, request.bikeId), eq(bikes.ownerId, ownerId), eq(bikes.status, "available")))
      .returning(),
    d
      .update(bookingRequests)
      .set({ status: "approved", rentalId, decidedAt: now })
      .where(
        and(
          eq(bookingRequests.id, id),
          eq(bookingRequests.ownerId, ownerId),
          eq(bookingRequests.status, "pending"),
        ),
      )
      .returning(),
  ]);

  if (bikeRows.length === 0) return { ok: false as const, reason: "bike_unavailable" as const };
  if (requestRows.length === 0) return { ok: false as const, reason: "already_decided" as const };
  return { ok: true as const, rental: rentalRows[0], request: requestRows[0] };
}

/** Decline a request. Its window is free again the moment this lands. */
export async function declineBookingRequest(id: string, ownerId: string) {
  const [row] = await db
    .update(bookingRequests)
    .set({ status: "declined", decidedAt: new Date() })
    .where(
      and(
        eq(bookingRequests.id, id),
        eq(bookingRequests.ownerId, ownerId),
        eq(bookingRequests.status, "pending"),
      ),
    )
    .returning();
  if (!row) return { ok: false as const, reason: "already_decided" as const };
  return { ok: true as const, request: row };
}
