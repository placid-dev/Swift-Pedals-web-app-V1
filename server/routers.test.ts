import { describe, expect, it, vi } from "vitest";
import { TRPCError } from "@trpc/server";
import { makeCaller } from "./_core/test-caller";

// Full rationale for what gets mocked below (and why ./_core/trpc doesn't
// need to be) lives on server/_core/test-caller.ts, next to makeCaller —
// mock every _core module routers.ts touches.
vi.mock("./_core/auth", () => {
  class AuthError extends Error {}
  return {
    authProvider: () => ({ login: vi.fn(), logout: vi.fn(), getSession: vi.fn() }),
    registerLocalUser: vi.fn(),
    AuthError,
    EmailTakenError: class EmailTakenError extends AuthError {},
  };
});

vi.mock("./_core/storage", () => ({
  storageCommit: vi.fn(),
  storageDeleteOwned: vi.fn(),
  storageListByOwner: vi.fn(),
  storagePutUrl: vi.fn(),
  StorageError: class StorageError extends Error {
    code: string;
    constructor(message: string, code: string) {
      super(message);
      this.code = code;
    }
  },
}));

vi.mock("./db", () => ({
  listBikes: vi.fn(),
  createBike: vi.fn(),
  updateBike: vi.fn(),
  deleteBike: vi.fn(),
  listRentals: vi.fn(),
  listActiveRentals: vi.fn(),
  startRental: vi.fn(),
  returnRental: vi.fn(),
  getStats: vi.fn(),
  computeAmount: vi.fn(),
  listPublicFleet: vi.fn(),
  isWindowFree: vi.fn(),
  createBookingRequest: vi.fn(),
  listBookingRequests: vi.fn(),
  countPendingRequests: vi.fn(),
  approveBookingRequest: vi.fn(),
  declineBookingRequest: vi.fn(),
}));

const { sanitizeBasename } = await import("./routers");
const { storageDeleteOwned, StorageError } = await import("./_core/storage");
const { registerLocalUser, EmailTakenError } = await import("./_core/auth");
const q = await import("./db");

// C1c: uploadUrl's key is `${uuid}-${sanitizeBasename(name)}`. The uuid prefix
// only makes the key unguessable if the REST of the key isn't
// attacker-controlled — sanitizeBasename is what stops a caller-supplied
// `name` like "/../report.pdf" from steering path segments into someone
// else's key (which canonicalKey in storage.ts would then reject outright,
// but the point of sanitizing here is to never construct that key at all).
describe("sanitizeBasename", () => {
  it("passes a normal filename through unchanged", () => {
    expect(sanitizeBasename("report.pdf")).toBe("report.pdf");
  });

  it("takes only the last path segment, dropping any directory traversal", () => {
    expect(sanitizeBasename("/../report.pdf")).toBe("report.pdf");
    expect(sanitizeBasename("a/b/../evil.png")).toBe("evil.png");
    expect(sanitizeBasename("../../etc/passwd")).toBe("passwd");
  });

  it("strips characters outside [A-Za-z0-9._-]", () => {
    expect(sanitizeBasename("my file (final)!.png")).toBe("myfilefinal.png");
    expect(sanitizeBasename("héllo.png")).toBe("hllo.png");
  });

  it("collapses leading dots so a bare '.' or '..' basename can't survive", () => {
    expect(sanitizeBasename("..")).toBe("upload");
    expect(sanitizeBasename(".")).toBe("upload");
    // "upload.hidden", not "hidden": the leading dots are still gone (that is
    // the security property), but the last dot is now read as the extension
    // separator rather than deleted along with them.
    expect(sanitizeBasename("...hidden")).toBe("upload.hidden");
  });

  // Regression (observed 2026-08, published app gallery-app-gpkd51ak): a file
  // named 风景.png landed in storage as "<uuid>-png" — no dot, no extension.
  // Two rules compounded. The allowlist is ASCII-only, so a stem written
  // entirely in CJK is deleted, leaving ".png"; the leading-dot strip that
  // follows then ate the dot, because by that point the only dot left in the
  // string is the extension separator, not a dotfile prefix.
  //
  // The trigger is a stem with NO surviving ASCII, which is the common case for
  // Chinese/Japanese/Korean filenames — "微信图片_2026.png" was always fine,
  // because "_2026" survives and keeps a stem in front of the dot. That is why
  // this went unnoticed.
  it("keeps the extension when the stem is entirely non-ASCII", () => {
    expect(sanitizeBasename("风景.png")).toBe("upload.png");
    expect(sanitizeBasename("日本語.jpeg")).toBe("upload.jpeg");
    expect(sanitizeBasename("한글.png")).toBe("upload.png");
    expect(sanitizeBasename("相册/风景.png")).toBe("upload.png");
  });

  it("keeps the extension on names that already sanitized cleanly", () => {
    expect(sanitizeBasename("微信图片_2026.png")).toBe("_2026.png");
    expect(sanitizeBasename("IMG_1234.PNG")).toBe("IMG_1234.PNG");
    expect(sanitizeBasename("archive.tar.gz")).toBe("archive.tar.gz");
  });

  // A dotfile has no extension to preserve — the whole name is the stem.
  it("treats a leading-dot name as a stem, not as a bare extension", () => {
    expect(sanitizeBasename(".png")).toBe("png");
    expect(sanitizeBasename(".gitignore")).toBe("gitignore");
  });

  // The key is `${uuid}-${basename}`, so a "/" or "\\" surviving here would
  // steer path segments; an over-long extension would pad the key for no gain.
  it("never emits a path separator, and caps the extension", () => {
    expect(sanitizeBasename("C:\\photos\\风景.png")).toBe("upload.png");
    expect(sanitizeBasename("x." + "a".repeat(40))).toBe("x." + "a".repeat(10));
  });

  it("falls back to a constant when nothing survives sanitization", () => {
    expect(sanitizeBasename("???")).toBe("upload");
    expect(sanitizeBasename("")).toBe("upload");
    expect(sanitizeBasename("///")).toBe("upload");
  });
});

// C1d (regression): storageDeleteOwned runs the key through canonicalKey,
// which throws StorageError("forbidden") for a malformed key (e.g. a
// "../"-traversal segment) BEFORE any db/network access. files.remove had no
// try/catch, so that throw used to escape as a raw StorageError, which tRPC
// wraps as an opaque INTERNAL_SERVER_ERROR (500) for what is plainly bad
// client input. Exercise the real router (only auth/storage/db are mocked —
// ./_core/trpc is real) via makeCaller so this asserts the actual error the
// client would receive, not a re-implementation of the mapping.
describe("files.remove", () => {
  it("maps a malformed key (StorageError forbidden) to TRPCError BAD_REQUEST, not a raw throw", async () => {
    vi.mocked(storageDeleteOwned).mockRejectedValueOnce(
      new StorageError("unsafe storage key (diverges from platform normalization): ../evil.pdf", "forbidden"),
    );
    const caller = makeCaller({
      c: {} as never,
      db: {} as never,
      user: { id: "user-1" } as never,
    });

    const err = await caller.files.remove({ key: "../evil.pdf" }).catch((e) => e);

    expect(err).toBeInstanceOf(TRPCError);
    expect((err as TRPCError).code).toBe("BAD_REQUEST");
  });
});

// Regression (observed 2026-08-26, published app): signing up twice with the
// same email answered 500 INTERNAL_SERVER_ERROR whose message was the raw
// Drizzle failure — the INSERT statement plus every bound param, bcrypt hash
// included — which the signup form then printed at the user. The mapping now
// hangs off a type (EmailTakenError from _core/auth), not a regex over a
// driver-specific message.
describe("auth.signup", () => {
  const anonymous = { c: {} as never, db: {} as never, user: null };

  it("maps an already-registered email to TRPCError CONFLICT, not a 500", async () => {
    vi.mocked(registerLocalUser).mockRejectedValueOnce(
      new EmailTakenError("That email is already registered — try logging in instead."),
    );
    const caller = makeCaller(anonymous);

    const err = await caller.auth
      .signup({ email: "asce1885@gmail.com", password: "hunter2hunter2", name: "asce" })
      .catch((e) => e);

    expect(err).toBeInstanceOf(TRPCError);
    expect((err as TRPCError).code).toBe("CONFLICT");
    expect((err as TRPCError).message).toMatch(/already registered/i);
    expect((err as TRPCError).message).not.toMatch(/insert into|Failed query|params:|\$2b\$/);
  });
});

// ── Swift Pedals: the shop's own rules ──────────────────────────────────────
// These exercise the real router (only auth/storage/db are mocked) so they
// assert what the client actually receives.
describe("rentals.start", () => {
  const owner = { c: {} as never, db: {} as never, user: { id: "owner-1" } as never };
  const input = {
    bikeId: "11111111-1111-4111-8111-111111111111",
    riderName: "Brian K.",
    riderPhone: "+254700000000",
    startedAt: new Date("2026-12-04T09:00:00Z"),
    dueAt: new Date("2026-12-04T11:00:00Z"),
    rateType: "hourly" as const,
  };

  it("refuses a due time that is not after the start time", async () => {
    const caller = makeCaller(owner);
    const err = await caller.rentals
      .start({ ...input, dueAt: new Date("2026-12-04T08:00:00Z") })
      .catch((e) => e);

    expect(err).toBeInstanceOf(TRPCError);
    expect((err as TRPCError).code).toBe("BAD_REQUEST");
    // The db layer must not even be reached for an impossible window.
    expect(q.startRental).not.toHaveBeenCalled();
  });

  it("maps a bike that is already out to CONFLICT, not a 500", async () => {
    vi.mocked(q.startRental).mockResolvedValueOnce({ ok: false, reason: "unavailable" });
    const caller = makeCaller(owner);
    const err = await caller.rentals.start(input).catch((e) => e);

    expect(err).toBeInstanceOf(TRPCError);
    expect((err as TRPCError).code).toBe("CONFLICT");
    expect((err as TRPCError).message).toMatch(/not available/i);
  });

  it("maps a bike outside the owner's fleet to NOT_FOUND", async () => {
    vi.mocked(q.startRental).mockResolvedValueOnce({ ok: false, reason: "not_found" });
    const caller = makeCaller(owner);
    const err = await caller.rentals.start(input).catch((e) => e);

    expect(err).toBeInstanceOf(TRPCError);
    expect((err as TRPCError).code).toBe("NOT_FOUND");
  });

  it("passes the signed-in owner's id down, never a client-supplied one", async () => {
    vi.mocked(q.startRental).mockResolvedValueOnce({ ok: true, rental: { id: "r1" } as never });
    const caller = makeCaller(owner);
    await caller.rentals.start(input);

    expect(q.startRental).toHaveBeenCalledWith(expect.objectContaining({ ownerId: "owner-1" }));
  });
});

describe("rentals.return", () => {
  const owner = { c: {} as never, db: {} as never, user: { id: "owner-1" } as never };

  it("maps an already-returned rental to CONFLICT", async () => {
    vi.mocked(q.returnRental).mockResolvedValueOnce({ ok: false, reason: "already_returned" });
    const caller = makeCaller(owner);
    const err = await caller.rentals
      .return({ id: "22222222-2222-4222-8222-222222222222" })
      .catch((e) => e);

    expect(err).toBeInstanceOf(TRPCError);
    expect((err as TRPCError).code).toBe("CONFLICT");
    expect((err as TRPCError).message).toMatch(/already been marked returned/i);
  });
});

describe("bikes.update", () => {
  const owner = { c: {} as never, db: {} as never, user: { id: "owner-1" } as never };

  it("answers NOT_FOUND for a bike that is not the caller's", async () => {
    vi.mocked(q.updateBike).mockResolvedValueOnce(null as never);
    const caller = makeCaller(owner);
    const err = await caller.bikes
      .update({ id: "33333333-3333-4333-8333-333333333333", name: "Trek Marlin 5" })
      .catch((e) => e);

    expect(err).toBeInstanceOf(TRPCError);
    expect((err as TRPCError).code).toBe("NOT_FOUND");
  });
});

describe("protected procedures", () => {
  it("refuses an anonymous caller on every shop route", async () => {
    const caller = makeCaller({ c: {} as never, db: {} as never, user: null });
    for (const call of [
      () => caller.bikes.list(),
      () => caller.rentals.active(),
      () => caller.rentals.list({ filter: "all" }),
      () => caller.stats.overview(),
      () => caller.stats.pendingRequests(),
      () => caller.requests.list({ filter: "pending" }),
      () => caller.requests.approve({ id: "44444444-4444-4444-8444-444444444444" }),
      () => caller.requests.decline({ id: "44444444-4444-4444-8444-444444444444" }),
    ]) {
      const err = await call().catch((e) => e);
      expect(err).toBeInstanceOf(TRPCError);
      expect((err as TRPCError).code).toBe("UNAUTHORIZED");
    }
  });
});

// ── The public booking app ───────────────────────────────────────────────────
// These are the only procedures an anonymous visitor can reach, so the tests
// that matter are: they work WITHOUT a login, they never leak the shop's
// internal ids, and a taken window is refused rather than silently double-booked.

describe("booking.fleet (public)", () => {
  const anonymous = { c: {} as never, db: {} as never, user: null };

  it("is reachable without a login", async () => {
    vi.mocked(q.listPublicFleet).mockResolvedValueOnce([
      {
        id: "55555555-5555-4555-8555-555555555555",
        name: "Trek Marlin 5",
        size: "M",
        type: "mountain",
        hourlyRate: 50,
        dailyRate: 350,
        status: "available",
        available: true,
      },
    ]);
    const caller = makeCaller(anonymous);
    const fleet = await caller.booking.fleet();
    expect(fleet).toHaveLength(1);
    expect(fleet[0].available).toBe(true);
  });

  it("returns bikes that are out or in maintenance, marked unavailable", async () => {
    vi.mocked(q.listPublicFleet).mockResolvedValueOnce([
      {
        id: "66666666-6666-4666-8666-666666666666",
        name: "Giant Talon",
        size: "L",
        type: "mountain",
        hourlyRate: 50,
        dailyRate: 350,
        status: "out",
        available: false,
      },
    ]);
    const caller = makeCaller(anonymous);
    const fleet = await caller.booking.fleet();
    // Not hidden — the page greys it out, so it must still be in the payload.
    expect(fleet).toHaveLength(1);
    expect(fleet[0].available).toBe(false);
  });
});

describe("booking.create (public)", () => {
  const anonymous = { c: {} as never, db: {} as never, user: null };
  const start = new Date("2026-12-20T09:00:00Z");
  const end = new Date("2026-12-20T11:00:00Z");

  it("creates a request and returns only the reference and the quote", async () => {
    vi.mocked(q.createBookingRequest).mockResolvedValueOnce({
      ok: true,
      request: {
        reference: "SP-7K3M9QRT",
        amount: 100,
        startAt: start,
        endAt: end,
        rateType: "hourly",
      },
    } as never);

    const caller = makeCaller(anonymous);
    const result = await caller.booking.create({
      bikeId: "77777777-7777-4777-8777-777777777777",
      riderName: "Brian K.",
      riderPhone: "+254712345678",
      startAt: start,
      endAt: end,
      rateType: "hourly",
    });

    expect(result.reference).toBe("SP-7K3M9QRT");
    expect(result.amount).toBe(100);
    // The rider must not receive the shop's internal ids.
    expect(result).not.toHaveProperty("ownerId");
    expect(result).not.toHaveProperty("bikeId");
  });

  it("refuses a window that is already taken, as CONFLICT", async () => {
    vi.mocked(q.createBookingRequest).mockResolvedValueOnce({ ok: false, reason: "taken" } as never);
    const caller = makeCaller(anonymous);
    const err = await caller.booking
      .create({
        bikeId: "77777777-7777-4777-8777-777777777777",
        riderName: "Brian K.",
        riderPhone: "+254712345678",
        startAt: start,
        endAt: end,
        rateType: "hourly",
      })
      .catch((e) => e);

    expect(err).toBeInstanceOf(TRPCError);
    expect((err as TRPCError).code).toBe("CONFLICT");
    expect((err as TRPCError).message).toMatch(/just booked/i);
  });

  it("refuses a bike that is out or in maintenance, as CONFLICT", async () => {
    vi.mocked(q.createBookingRequest).mockResolvedValueOnce({ ok: false, reason: "unavailable" } as never);
    const caller = makeCaller(anonymous);
    const err = await caller.booking
      .create({
        bikeId: "77777777-7777-4777-8777-777777777777",
        riderName: "Brian K.",
        riderPhone: "+254712345678",
        startAt: start,
        endAt: end,
        rateType: "hourly",
      })
      .catch((e) => e);

    expect(err).toBeInstanceOf(TRPCError);
    expect((err as TRPCError).code).toBe("CONFLICT");
  });

  it("refuses a return time that is not after the pick-up time", async () => {
    vi.mocked(q.createBookingRequest).mockClear();
    const caller = makeCaller(anonymous);
    const err = await caller.booking
      .create({
        bikeId: "77777777-7777-4777-8777-777777777777",
        riderName: "Brian K.",
        riderPhone: "+254712345678",
        startAt: end,
        endAt: start,
        rateType: "hourly",
      })
      .catch((e) => e);

    expect(err).toBeInstanceOf(TRPCError);
    expect((err as TRPCError).code).toBe("BAD_REQUEST");
    // The DB layer must never be reached with a backwards window.
    expect(q.createBookingRequest).not.toHaveBeenCalled();
  });

  it("refuses a booking more than a year ahead", async () => {
    const caller = makeCaller(anonymous);
    const far = new Date(Date.now() + 400 * 86_400_000);
    const err = await caller.booking
      .create({
        bikeId: "77777777-7777-4777-8777-777777777777",
        riderName: "Brian K.",
        riderPhone: "+254712345678",
        startAt: far,
        endAt: new Date(far.getTime() + 3_600_000),
        rateType: "hourly",
      })
      .catch((e) => e);

    expect(err).toBeInstanceOf(TRPCError);
    expect((err as TRPCError).code).toBe("BAD_REQUEST");
  });
});

describe("requests.approve / decline (shop side)", () => {
  const owner = { c: {} as never, db: {} as never, user: { id: "owner-1" } as never };

  it("passes the signed-in owner's id down, never a client-supplied one", async () => {
    vi.mocked(q.approveBookingRequest).mockResolvedValueOnce({
      ok: true,
      rental: { id: "r1" },
      request: { id: "b1" },
    } as never);
    const caller = makeCaller(owner);
    await caller.requests.approve({ id: "44444444-4444-4444-8444-444444444444" });
    expect(q.approveBookingRequest).toHaveBeenCalledWith(
      "44444444-4444-4444-8444-444444444444",
      "owner-1",
    );
  });

  it("maps a bike that is already out to CONFLICT, not a 500", async () => {
    vi.mocked(q.approveBookingRequest).mockResolvedValueOnce({
      ok: false,
      reason: "bike_unavailable",
    } as never);
    const caller = makeCaller(owner);
    const err = await caller.requests
      .approve({ id: "44444444-4444-4444-8444-444444444444" })
      .catch((e) => e);

    expect(err).toBeInstanceOf(TRPCError);
    expect((err as TRPCError).code).toBe("CONFLICT");
    expect((err as TRPCError).message).toMatch(/not available/i);
  });

  it("maps a request outside the shop to NOT_FOUND", async () => {
    vi.mocked(q.approveBookingRequest).mockResolvedValueOnce({ ok: false, reason: "not_found" } as never);
    const caller = makeCaller(owner);
    const err = await caller.requests
      .approve({ id: "44444444-4444-4444-8444-444444444444" })
      .catch((e) => e);

    expect(err).toBeInstanceOf(TRPCError);
    expect((err as TRPCError).code).toBe("NOT_FOUND");
  });

  it("maps a double-decline to CONFLICT", async () => {
    vi.mocked(q.declineBookingRequest).mockResolvedValueOnce({
      ok: false,
      reason: "already_decided",
    } as never);
    const caller = makeCaller(owner);
    const err = await caller.requests
      .decline({ id: "44444444-4444-4444-8444-444444444444" })
      .catch((e) => e);

    expect(err).toBeInstanceOf(TRPCError);
    expect((err as TRPCError).code).toBe("CONFLICT");
  });
});
