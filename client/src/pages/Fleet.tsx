import { Link } from "wouter";
import { ArrowRight, Bike, CheckCircle2, Wrench } from "lucide-react";
import { trpc } from "@/_core/trpc";
import { kes } from "@/lib/format";
import PublicLayout from "@/components/PublicLayout";

const TYPE_LABEL: Record<string, string> = {
  mountain: "Mountain",
  hybrid: "Hybrid",
  road: "Road",
  kids: "Kids",
  "e-bike": "E-bike",
};

/**
 * The live fleet. Every bike the shop owns is listed — the ones that are out on
 * hire or in the workshop are greyed out and marked unavailable rather than
 * hidden, so a rider can see the whole stand and knows what to come back for.
 */
export default function Fleet() {
  const fleet = trpc.booking.fleet.useQuery();
  const available = (fleet.data ?? []).filter((b) => b.available).length;

  return (
    <PublicLayout>
      <section className="bg-[#16302a] pb-16 pt-32 text-[#f5f1e8]">
        <div className="mx-auto max-w-[1180px] px-6">
          <p className="font-display text-xs font-bold uppercase tracking-[0.22em] text-[#e2601f]">
            The fleet
          </p>
          <h1 className="mt-4 font-display text-4xl font-bold uppercase leading-[0.98] sm:text-6xl">
            What's on the stand
          </h1>
          <p className="mt-4 max-w-2xl text-[#f5f1e8]/70">
            Live from the shop. Every bike, its size and its rate — and whether it is free to ride
            right now.
          </p>
          {fleet.data && (
            <p className="mt-6 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-semibold">
              <span className="h-1.5 w-1.5 rounded-full bg-[#7ee08a]" />
              {available} of {fleet.data.length} bikes available today
            </p>
          )}
        </div>
      </section>

      <section className="mx-auto max-w-[1180px] px-6 py-16">
        {fleet.isLoading && <p className="py-16 text-center text-sm text-[#5f6f68]">Loading the fleet…</p>}

        {fleet.error && (
          <p className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">
            Could not load the fleet. Please refresh the page.
          </p>
        )}

        {fleet.data?.length === 0 && (
          <div className="rounded-[18px] border border-dashed border-[#0d1411]/20 bg-white px-6 py-16 text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-[#f5f1e8] text-[#5f6f68]">
              <Bike className="h-6 w-6" />
            </span>
            <h2 className="mt-4 font-display text-2xl font-bold uppercase">No bikes listed yet</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-[#5f6f68]">
              The shop has not added its fleet to the site yet. Message us on WhatsApp and we will tell
              you what is available.
            </p>
            <a
              href="https://wa.me/254758560290?text=Hi%20Swift%20Pedals%21"
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#e2601f] px-5 py-3 text-sm font-bold text-white"
            >
              Message the shop
            </a>
          </div>
        )}

        {fleet.data && fleet.data.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {fleet.data.map((b) => {
              const maintenance = b.status === "maintenance";
              return (
                <div
                  key={b.id}
                  className={`relative flex flex-col rounded-[18px] border p-5 ${
                    b.available
                      ? "border-[#0d1411]/10 bg-white shadow-sm"
                      : "border-[#0d1411]/8 bg-[#f5f1e8]/70"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className={b.available ? "" : "opacity-55"}>
                      <h2 className="font-display text-xl font-bold uppercase leading-tight">{b.name}</h2>
                      <p className="mt-0.5 text-xs text-[#5f6f68]">
                        {TYPE_LABEL[b.type] ?? b.type} · size {b.size}
                      </p>
                    </div>
                    {b.available ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#2f5d4a]/12 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-[#2f5d4a]">
                        <CheckCircle2 className="h-3 w-3" /> Available
                      </span>
                    ) : (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#0d1411]/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-[#5f6f68]">
                        {maintenance ? <Wrench className="h-3 w-3" /> : <Bike className="h-3 w-3" />}
                        {maintenance ? "In workshop" : "Out on hire"}
                      </span>
                    )}
                  </div>

                  <dl className={`mt-4 flex gap-5 text-sm ${b.available ? "" : "opacity-55"}`}>
                    <div>
                      <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#5f6f68]">
                        Hourly
                      </dt>
                      <dd className="font-semibold">{kes(b.hourlyRate)}</dd>
                    </div>
                    <div>
                      <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#5f6f68]">
                        Daily
                      </dt>
                      <dd className="font-semibold">{kes(b.dailyRate)}</dd>
                    </div>
                  </dl>

                  <div className="mt-5">
                    {b.available ? (
                      <Link
                        to="/#book"
                        className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#e2601f] px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#c44e13]"
                      >
                        Book this bike <ArrowRight className="h-4 w-4" />
                      </Link>
                    ) : (
                      <p className="rounded-full bg-[#0d1411]/5 px-4 py-2.5 text-center text-xs font-semibold text-[#5f6f68]">
                        {maintenance ? "Back on the road soon" : "Back in the shop soon"}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-[18px] bg-[#16302a] p-6 text-[#f5f1e8]">
          <div>
            <p className="font-display text-xl font-bold uppercase">Ready to ride?</p>
            <p className="mt-1 text-sm text-[#f5f1e8]/70">
              Pick a bike and a time — you get a reference number straight away.
            </p>
          </div>
          <Link
            to="/#book"
            className="inline-flex items-center gap-2 rounded-full bg-[#e2601f] px-6 py-3 text-sm font-bold text-white transition-colors hover:bg-[#c44e13]"
          >
            Book a bike <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </PublicLayout>
  );
}
