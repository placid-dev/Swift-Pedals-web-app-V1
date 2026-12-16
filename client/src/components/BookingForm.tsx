import { useMemo, useState, type FormEvent } from "react";
import { CheckCircle2, MessageCircle } from "lucide-react";
import { trpc } from "@/_core/trpc";
import { kes } from "@/lib/format";

/**
 * The ride lengths the shop actually sells. `rate` decides which of the bike's
 * two rates the quote uses — a full day is the daily rate, not 8 × hourly.
 */
const DURATIONS = [
  { key: "1h", label: "1 hour", hours: 1, rate: "hourly" as const },
  { key: "2h", label: "2 hours", hours: 2, rate: "hourly" as const },
  { key: "3h", label: "3 hours", hours: 3, rate: "hourly" as const },
  { key: "4h", label: "4 hours", hours: 4, rate: "hourly" as const },
  { key: "day", label: "Full day (8 hours)", hours: 8, rate: "daily" as const },
  { key: "2d", label: "2 days", hours: 48, rate: "daily" as const },
  { key: "3d", label: "3 days", hours: 72, rate: "daily" as const },
];

function todayValue(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function nextHourValue(): string {
  const d = new Date(Date.now() + 3_600_000);
  return `${String(d.getHours()).padStart(2, "0")}:00`;
}

const FIELD =
  "h-11 w-full rounded-xl border border-[#0d1411]/15 bg-white px-3.5 text-sm text-[#0d1411] outline-none transition-colors focus:border-[#e2601f] focus:ring-2 focus:ring-[#e2601f]/20";
const LABEL = "mb-1.5 block text-xs font-bold uppercase tracking-[0.12em] text-[#5f6f68]";

type Confirmed = {
  reference: string;
  amount: number;
  startAt: string | Date;
  endAt: string | Date;
  rateType: string;
};

/**
 * The booking form. It creates a REAL booking request in the shop's database —
 * not a WhatsApp hand-off — and the server refuses a window that is already
 * taken, so two riders cannot book the same bike for the same hours.
 */
export default function BookingForm({ defaultBikeId }: { defaultBikeId?: string }) {
  const utils = trpc.useUtils();
  const fleet = trpc.booking.fleet.useQuery();
  const create = trpc.booking.create.useMutation();

  const [bikeId, setBikeId] = useState(defaultBikeId ?? "");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [date, setDate] = useState(todayValue);
  const [time, setTime] = useState(nextHourValue);
  const [durationKey, setDurationKey] = useState("2h");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<Confirmed | null>(null);

  const available = useMemo(() => (fleet.data ?? []).filter((b) => b.available), [fleet.data]);
  const bike = useMemo(() => (fleet.data ?? []).find((b) => b.id === bikeId), [fleet.data, bikeId]);
  const duration = DURATIONS.find((d) => d.key === durationKey) ?? DURATIONS[1];

  const estimate = useMemo(() => {
    if (!bike) return 0;
    if (duration.rate === "daily") {
      return Math.max(1, Math.ceil(duration.hours / 24)) * bike.dailyRate;
    }
    return Math.max(1, duration.hours) * bike.hourlyRate;
  }, [bike, duration]);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    if (!bikeId) {
      setError("Pick a bike first.");
      return;
    }
    const startAt = new Date(`${date}T${time}`);
    if (Number.isNaN(startAt.getTime())) {
      setError("That date and time do not look right.");
      return;
    }
    const endAt = new Date(startAt.getTime() + duration.hours * 3_600_000);

    try {
      const result = await create.mutateAsync({
        bikeId,
        riderName: name.trim(),
        riderPhone: phone.trim(),
        startAt,
        endAt,
        rateType: duration.rate,
        notes: notes.trim() || undefined,
      });
      setConfirmed(result);
      void utils.booking.fleet.invalidate();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send the booking. Please try again.");
    }
  }

  function reset() {
    setConfirmed(null);
    setBikeId("");
    setName("");
    setPhone("");
    setNotes("");
    setError(null);
  }

  // ── Confirmed: the reference, the quote, and a WhatsApp button ──────────────
  if (confirmed) {
    const start = new Date(confirmed.startAt);
    const end = new Date(confirmed.endAt);
    const when = (d: Date) =>
      d.toLocaleString(undefined, {
        weekday: "short",
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      });
    const message = encodeURIComponent(
      `Hi Swift Pedals, I booked a bike on your site.\n\nReference: ${confirmed.reference}\nBike: ${bike?.name ?? ""} (${bike?.size ?? ""})\nName: ${name}\nPick-up: ${when(start)}\nReturn: ${when(end)}\nQuote: ${kes(confirmed.amount)}`,
    );

    return (
      <div className="rounded-[18px] border border-[#2f5d4a]/25 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-start gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#2f5d4a]/12 text-[#2f5d4a]">
            <CheckCircle2 className="h-6 w-6" />
          </span>
          <div>
            <h3 className="font-display text-2xl font-bold uppercase">Booking request sent</h3>
            <p className="mt-1 text-sm text-[#5f6f68]">
              The shop will confirm it on WhatsApp. Nothing has been charged.
            </p>
          </div>
        </div>

        <div className="mt-6 rounded-xl bg-[#f5f1e8] p-5">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#5f6f68]">Your reference</p>
          <p className="mt-1 font-display text-3xl font-bold tracking-[0.08em] text-[#0d1411]">
            {confirmed.reference}
          </p>
          <p className="mt-1 text-xs text-[#5f6f68]">
            Keep this — quote it when you message the shop or collect the bike.
          </p>
        </div>

        <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs font-bold uppercase tracking-[0.12em] text-[#5f6f68]">Bike</dt>
            <dd className="mt-0.5 font-semibold">
              {bike?.name} · size {bike?.size}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-bold uppercase tracking-[0.12em] text-[#5f6f68]">Quote</dt>
            <dd className="mt-0.5 font-semibold">{kes(confirmed.amount)}</dd>
          </div>
          <div>
            <dt className="text-xs font-bold uppercase tracking-[0.12em] text-[#5f6f68]">Pick-up</dt>
            <dd className="mt-0.5">{when(start)}</dd>
          </div>
          <div>
            <dt className="text-xs font-bold uppercase tracking-[0.12em] text-[#5f6f68]">Return</dt>
            <dd className="mt-0.5">{when(end)}</dd>
          </div>
        </dl>

        <div className="mt-6 flex flex-wrap gap-2.5">
          <a
            href={`https://wa.me/254758560290?text=${message}`}
            className="inline-flex items-center gap-2 rounded-full bg-[#e2601f] px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-[#c44e13]"
          >
            <MessageCircle className="h-4 w-4" /> Message the shop on WhatsApp
          </a>
          <button
            type="button"
            onClick={reset}
            className="rounded-full border border-[#0d1411]/20 px-5 py-3 text-sm font-bold transition-colors hover:border-[#0d1411] hover:bg-[#0d1411]/5"
          >
            Book another bike
          </button>
        </div>
      </div>
    );
  }

  // ── The form ────────────────────────────────────────────────────────────────
  return (
    <form onSubmit={onSubmit} className="rounded-[18px] border border-[#0d1411]/10 bg-white p-6 shadow-sm sm:p-8">
      <h3 className="font-display text-2xl font-bold uppercase">Book a bike</h3>
      <p className="mt-1 text-sm text-[#5f6f68]">
        No payment online — you pay when you collect at Kasten.
      </p>

      {fleet.isLoading && <p className="mt-5 text-sm text-[#5f6f68]">Loading the fleet…</p>}
      {fleet.error && (
        <p className="mt-5 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">
          Could not load the fleet. Please refresh the page.
        </p>
      )}

      {fleet.data && available.length === 0 && (
        <p className="mt-5 rounded-xl border border-[#0d1411]/10 bg-[#f5f1e8] px-4 py-3 text-sm text-[#5f6f68]">
          Every bike is out on hire or in the workshop right now. Message the shop on WhatsApp and we
          will tell you when one is free.
        </p>
      )}

      {available.length > 0 && (
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className={LABEL} htmlFor="bike">
              Bike
            </label>
            <select
              id="bike"
              value={bikeId}
              onChange={(e) => setBikeId(e.target.value)}
              className={FIELD}
              required
            >
              <option value="">Choose a bike…</option>
              {available.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.size}) — {kes(b.hourlyRate)}/hr · {kes(b.dailyRate)}/day
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={LABEL} htmlFor="rider">
              Your name
            </label>
            <input
              id="rider"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={FIELD}
              placeholder="Brian K."
              required
            />
          </div>

          <div>
            <label className={LABEL} htmlFor="phone">
              Phone
            </label>
            <input
              id="phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className={FIELD}
              placeholder="+254 7…"
              required
            />
          </div>

          <div>
            <label className={LABEL} htmlFor="date">
              Ride date
            </label>
            <input
              id="date"
              type="date"
              value={date}
              min={todayValue()}
              onChange={(e) => setDate(e.target.value)}
              className={FIELD}
              required
            />
          </div>

          <div>
            <label className={LABEL} htmlFor="time">
              Pick-up time
            </label>
            <input
              id="time"
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className={FIELD}
              required
            />
          </div>

          <div className="sm:col-span-2">
            <label className={LABEL} htmlFor="duration">
              Duration
            </label>
            <select
              id="duration"
              value={durationKey}
              onChange={(e) => setDurationKey(e.target.value)}
              className={FIELD}
            >
              {DURATIONS.map((d) => (
                <option key={d.key} value={d.key}>
                  {d.label}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className={LABEL} htmlFor="notes">
              Anything else? <span className="font-normal normal-case tracking-normal">(optional)</span>
            </label>
            <textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              className="w-full rounded-xl border border-[#0d1411]/15 bg-white px-3.5 py-2.5 text-sm outline-none transition-colors focus:border-[#e2601f] focus:ring-2 focus:ring-[#e2601f]/20"
              placeholder="Two helmets, please"
            />
          </div>
        </div>
      )}

      {bike && (
        <p className="mt-4 rounded-xl bg-[#f5f1e8] px-4 py-3 text-sm text-[#0d1411]">
          Estimated total <span className="font-bold">{kes(estimate)}</span> for {duration.label.toLowerCase()}
          {duration.rate === "daily" ? " at the daily rate" : " at the hourly rate"}. The shop confirms the
          final amount when you collect.
        </p>
      )}

      {error && (
        <p className="mt-4 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {available.length > 0 && (
        <button
          type="submit"
          disabled={create.isPending}
          className="mt-5 w-full rounded-full bg-[#e2601f] px-6 py-3.5 text-sm font-bold text-white shadow-[0_10px_24px_-12px_rgba(226,96,31,.9)] transition-colors hover:bg-[#c44e13] disabled:opacity-60"
        >
          {create.isPending ? "Sending…" : "Reserve this bike"}
        </button>
      )}

      <p className="mt-3 text-center text-xs text-[#5f6f68]">
        You get a reference number on screen. Nothing is charged here.
      </p>
    </form>
  );
}
