// ── AGENT-OWNED: tRPC API surface ────────────────────────────────────────────
// Compose the app's procedures here. Keep them thin: validate input with zod,
// call server/db.ts for data and server/services/* for external integrations.
// Auth is provided by _core — do NOT reimplement sessions. Access levels:
// publicProcedure (anyone) / protectedProcedure (ctx.user set) / adminProcedure.
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, publicProcedure, protectedProcedure } from "./_core/trpc";
import { authProvider, registerLocalUser, AuthError, EmailTakenError } from "./_core/auth";
import { storageCommit, storageDeleteOwned, storageListByOwner, storagePutUrl, StorageError } from "./_core/storage";
import * as q from "./db";

// Auth: login/logout are provider-agnostic (go through the AuthProvider).
// signup is LOCAL-only (SSO signup happens at the IdP) — guard if you switch.
const authRouter = router({
  me: publicProcedure.query(({ ctx }) => ctx.user),

  signup: publicProcedure
    .input(z.object({ email: z.email(), password: z.string().min(8), name: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      try {
        const user = await registerLocalUser(input.email, input.password, input.name);
        await authProvider().login(ctx.c, input.email, input.password); // set session cookie
        return user;
      } catch (e: unknown) {
        // CONFLICT, not a 500: the request was well-formed, the address is just
        // taken. registerLocalUser has already turned the driver's SQLSTATE
        // 23505 into this type — never pattern-match a DB error message here,
        // Drizzle hides it behind a "Failed query: <sql>" wrapper.
        if (e instanceof EmailTakenError) throw new TRPCError({ code: "CONFLICT", message: e.message });
        throw e;
      }
    }),

  login: publicProcedure
    .input(z.object({ email: z.email(), password: z.string() }))
    .mutation(async ({ ctx, input }) => {
      try {
        return await authProvider().login(ctx.c, input.email, input.password);
      } catch (e) {
        if (e instanceof AuthError) throw new TRPCError({ code: "UNAUTHORIZED", message: e.message });
        throw e;
      }
    }),

  logout: publicProcedure.mutation(async ({ ctx }) => {
    await authProvider().logout(ctx.c);
    return { ok: true };
  }),
});

// ── Swift Pedals: fleet ─────────────────────────────────────────────────────
const bikeStatus = z.enum(["available", "out", "maintenance"]);

const bikesRouter = router({
  list: protectedProcedure.query(({ ctx }) => q.listBikes(ctx.user.id)),

  create: protectedProcedure
    .input(
      z.object({
        name: z.string().trim().min(1, "Give the bike a name"),
        size: z.string().trim().min(1).default("M"),
        type: z.string().trim().min(1).default("mountain"),
        hourlyRate: z.number().int().min(0).default(50),
        dailyRate: z.number().int().min(0).default(350),
        status: bikeStatus.default("available"),
        notes: z.string().trim().max(500).optional(),
      }),
    )
    .mutation(({ ctx, input }) => q.createBike({ ownerId: ctx.user.id, ...input })),

  update: protectedProcedure
    .input(
      z.object({
        id: z.uuid(),
        name: z.string().trim().min(1).optional(),
        size: z.string().trim().min(1).optional(),
        type: z.string().trim().min(1).optional(),
        hourlyRate: z.number().int().min(0).optional(),
        dailyRate: z.number().int().min(0).optional(),
        status: bikeStatus.optional(),
        notes: z.string().trim().max(500).nullable().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { id, ...patch } = input;
      const row = await q.updateBike(id, ctx.user.id, patch);
      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "That bike is not in your fleet." });
      return row;
    }),

  remove: protectedProcedure.input(z.object({ id: z.uuid() })).mutation(async ({ ctx, input }) => {
    const row = await q.deleteBike(input.id, ctx.user.id);
    if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "That bike is not in your fleet." });
    return { ok: true };
  }),
});

// ── Swift Pedals: rentals ───────────────────────────────────────────────────
const rentalsRouter = router({
  list: protectedProcedure
    .input(z.object({ filter: z.enum(["active", "returned", "overdue", "all"]).default("all") }))
    .query(({ ctx, input }) => q.listRentals(ctx.user.id, input.filter)),

  active: protectedProcedure.query(({ ctx }) => q.listActiveRentals(ctx.user.id)),

  start: protectedProcedure
    .input(
      z.object({
        bikeId: z.uuid(),
        riderName: z.string().trim().min(1, "Who is riding it?"),
        riderPhone: z.string().trim().min(1, "A phone number to reach the rider"),
        startedAt: z.coerce.date(),
        dueAt: z.coerce.date(),
        rateType: z.enum(["hourly", "daily"]).default("hourly"),
        notes: z.string().trim().max(500).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      if (input.dueAt.getTime() <= input.startedAt.getTime()) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "The due time has to be after the start time." });
      }
      const result = await q.startRental({ ownerId: ctx.user.id, ...input });
      if (!result.ok) {
        throw new TRPCError({
          code: result.reason === "not_found" ? "NOT_FOUND" : "CONFLICT",
          message:
            result.reason === "not_found"
              ? "That bike is not in your fleet."
              : "That bike is not available — it is already out or in maintenance.",
        });
      }
      return result.rental;
    }),

  return: protectedProcedure.input(z.object({ id: z.uuid() })).mutation(async ({ ctx, input }) => {
    const result = await q.returnRental(input.id, ctx.user.id);
    if (!result.ok) {
      throw new TRPCError({
        code: result.reason === "not_found" ? "NOT_FOUND" : "CONFLICT",
        message:
          result.reason === "not_found"
            ? "That rental is not in your log."
            : "That rental has already been marked returned.",
      });
    }
    return result.rental;
  }),
});

// ── Swift Pedals: statistics ────────────────────────────────────────────────
const statsRouter = router({
  overview: protectedProcedure.query(({ ctx }) => q.getStats(ctx.user.id)),

  /** The dashboard badge: how many booking requests are waiting on the shop. */
  pendingRequests: protectedProcedure.query(({ ctx }) => q.countPendingRequests(ctx.user.id)),
});

// ── Swift Pedals: booking requests (shop side) ────────────────────────────────
const requestsRouter = router({
  list: protectedProcedure
    .input(z.object({ filter: z.enum(["pending", "approved", "declined", "all"]).default("pending") }))
    .query(({ ctx, input }) => q.listBookingRequests(ctx.user.id, input.filter)),

  approve: protectedProcedure.input(z.object({ id: z.uuid() })).mutation(async ({ ctx, input }) => {
    const result = await q.approveBookingRequest(input.id, ctx.user.id);
    if (!result.ok) {
      const message =
        result.reason === "not_found"
          ? "That booking request is not in your shop."
          : result.reason === "bike_unavailable"
            ? "That bike is not available — it is already out or in maintenance. Mark it back in first, then approve."
            : "That request has already been approved or declined.";
      throw new TRPCError({
        code: result.reason === "not_found" ? "NOT_FOUND" : "CONFLICT",
        message,
      });
    }
    return result.rental;
  }),

  decline: protectedProcedure.input(z.object({ id: z.uuid() })).mutation(async ({ ctx, input }) => {
    const result = await q.declineBookingRequest(input.id, ctx.user.id);
    if (!result.ok) {
      throw new TRPCError({
        code: "CONFLICT",
        message: "That request has already been approved or declined.",
      });
    }
    return result.request;
  }),
});

// ── Swift Pedals: the PUBLIC booking app ─────────────────────────────────────
// No login: riders book as guests. These are the only procedures in the app that
// an anonymous visitor can reach, and they are deliberately narrow — read the
// fleet, check a window, create a request. There is no public update or delete:
// a rider cannot change or cancel a booking from the site, and the shop decides
// every request in the admin panel.
const bookingRouter = router({
  /** The live fleet, straight from the admin panel's bikes table. */
  fleet: publicProcedure.query(() => q.listPublicFleet()),

  /** Is this bike free for this window? Used to warn before submitting. */
  checkWindow: publicProcedure
    .input(z.object({ bikeId: z.uuid(), startAt: z.coerce.date(), endAt: z.coerce.date() }))
    .query(async ({ input }) => {
      if (input.endAt.getTime() <= input.startAt.getTime()) return { free: false, reason: "window" as const };
      const free = await q.isWindowFree(input.bikeId, input.startAt, input.endAt);
      return { free, reason: free ? null : ("taken" as const) };
    }),

  create: publicProcedure
    .input(
      z.object({
        bikeId: z.uuid(),
        riderName: z.string().trim().min(2, "Tell us your name"),
        riderPhone: z.string().trim().min(7, "A phone number we can reach you on"),
        startAt: z.coerce.date(),
        endAt: z.coerce.date(),
        rateType: z.enum(["hourly", "daily"]).default("hourly"),
        notes: z.string().trim().max(500).optional(),
      }),
    )
    .mutation(async ({ input }) => {
      if (input.endAt.getTime() <= input.startAt.getTime()) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "The return time has to be after the pick-up time." });
      }
      // A booking more than a year out is a typo, not a plan.
      if (input.startAt.getTime() > Date.now() + 366 * 86_400_000) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "That date is too far ahead — book within the next year." });
      }

      const result = await q.createBookingRequest(input);
      if (!result.ok) {
        const message =
          result.reason === "not_found"
            ? "That bike is not in the shop's fleet."
            : result.reason === "unavailable"
              ? "That bike is not available right now — it is out on hire or in maintenance. Pick another bike."
              : "Someone just booked that bike for those hours. Pick another time or another bike.";
        throw new TRPCError({
          code: result.reason === "not_found" ? "NOT_FOUND" : "CONFLICT",
          message,
        });
      }

      // Only what the rider needs back: their reference and the quote.
      return {
        reference: result.request.reference,
        amount: result.request.amount,
        startAt: result.request.startAt,
        endAt: result.request.endAt,
        rateType: result.request.rateType,
      };
    }),
});

// Sanitize a caller-supplied filename down to a safe key BASENAME: take the
// last path segment (so "/../shared/report.pdf" can't steer the rest of the
// key), keep only [A-Za-z0-9._-], strip leading dots (so a survivor of "." or
// ".." can't slip through as a bare segment), and fall back to a fixed constant
// when nothing survives. Exported so it can be unit-tested directly.
//
// The stem and the extension are sanitized SEPARATELY, and that split is the
// whole point. Sanitizing the basename as one string used to destroy the
// extension of any file whose stem was entirely non-ASCII: the allowlist below
// deleted every CJK character in "风景.png", leaving ".png", and the leading-dot
// strip — there to kill "." / ".." / dotfiles — then ate the extension
// separator, because by that point it was the only dot left. The object landed
// in storage as "<uuid>-png". Splitting first means the leading-dot rule only
// ever sees the stem, where a leading dot really is a dotfile prefix.
export function sanitizeBasename(name: string): string {
  // Split on "\\" too: it cannot steer a path segment (the key joins on "/"),
  // but a Windows path would otherwise fold its directories into the stem.
  const last = name.split(/[/\\]/).pop() ?? "";
  // `> 0`, not `>= 0`: in ".gitignore" the dot is a dotfile prefix, not an
  // extension separator, so the whole name is the stem.
  const dot = last.lastIndexOf(".");
  const rawStem = dot > 0 ? last.slice(0, dot) : last;
  const rawExt = dot > 0 ? last.slice(dot + 1) : "";
  const stem =
    rawStem.replace(/[^A-Za-z0-9._-]/g, "").replace(/^\.+/, "") || "upload";
  // No dots or separators in an extension, and capped — the key is
  // `${uuid}-${basename}`, so a long tail buys nothing.
  const ext = rawExt.replace(/[^A-Za-z0-9]/g, "").slice(0, 10);
  return ext ? `${stem}.${ext}` : stem;
}

// Example file-upload router. The three-step protocol matters: the browser PUTs
// straight to object storage, so the server only learns the upload succeeded when
// the client calls `commit`. Skipping commit leaves an unindexed orphan object —
// never a row pointing at nothing.
//
//   1. uploadUrl  → signed PUT URL + the key to commit later
//   2. browser    → PUT the bytes to uploadUrl
//   3. commit     → index it (size/type are read back from storage)
const filesRouter = router({
  uploadUrl: protectedProcedure
    .input(z.object({ name: z.string().min(1), contentType: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      // The uuid prefix makes the key unguessable ONLY if the rest of the key
      // isn't attacker-controlled — sanitizeBasename strips the client-supplied
      // `name` down to a safe basename first, so it can't steer path segments
      // (e.g. "/../report.pdf") into someone else's key.
      const key = `${crypto.randomUUID()}-${sanitizeBasename(input.name)}`;
      try {
        const { uploadUrl, publicPath } = await storagePutUrl(key, input.contentType, {
          ownerId: ctx.user.id,
        });
        return { key, uploadUrl, publicPath };
      } catch (e) {
        if (e instanceof StorageError && e.code === "failed") {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message:
              "upload rejected by storage — check contentType is on the platform's whitelist " +
              "(see AGENT.md: png/jpeg/gif/webp/avif, pdf, text/plain, csv, json, mpeg/wav audio, mp4/webm video)",
          });
        }
        throw e;
      }
    }),

  commit: protectedProcedure
    .input(z.object({ key: z.string().min(1), name: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      try {
        return await storageCommit(input.key, { ownerId: ctx.user.id, name: input.name });
      } catch (e) {
        if (e instanceof StorageError && e.code === "not_found") {
          throw new TRPCError({ code: "NOT_FOUND", message: "upload not found — did the PUT succeed?" });
        }
        if (e instanceof StorageError && e.code === "forbidden") {
          throw new TRPCError({ code: "FORBIDDEN", message: "that key belongs to another user" });
        }
        throw e;
      }
    }),

  list: protectedProcedure.query(({ ctx }) => storageListByOwner(ctx.user.id)),

  remove: protectedProcedure
    .input(z.object({ key: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      try {
        return await storageDeleteOwned(ctx.user.id, input.key);
      } catch (e) {
        if (e instanceof StorageError && e.code === "forbidden") {
          throw new TRPCError({ code: "BAD_REQUEST", message: "malformed key" });
        }
        throw e;
      }
    }),
});

export const appRouter = router({
  auth: authRouter,
  bikes: bikesRouter,
  rentals: rentalsRouter,
  stats: statsRouter,
  requests: requestsRouter,
  booking: bookingRouter,
  files: filesRouter,
});

export type AppRouter = typeof appRouter;
