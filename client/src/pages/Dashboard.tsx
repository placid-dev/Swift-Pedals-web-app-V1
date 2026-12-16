import { Link } from "wouter";
import { AlertTriangle, Bike, ClipboardList, Inbox, TrendingUp } from "lucide-react";
import { trpc } from "@/_core/trpc";
import AppShell from "@/components/AppShell";
import { EmptyState, ErrorNote, Loading, PageHeader, Pill, StatCard } from "@/components/ui-bits";
import { Button } from "@/components/ui/button";
import { kes, relativeWords, shortDateTime } from "@/lib/format";

/**
 * The shop floor at a glance: what is out right now, and the numbers behind it.
 */
export default function Dashboard() {
  const active = trpc.rentals.active.useQuery();
  const stats = trpc.stats.overview.useQuery();
  const pending = trpc.stats.pendingRequests.useQuery();
  const waiting = pending.data ?? 0;

  return (
    <AppShell>
      <PageHeader
        eyebrow="Swift Pedals · Kasten"
        title="Today at the shop"
        subtitle="Every bike that is out on hire right now, and how the rentals are going."
        action={
          <Button asChild>
            <Link to="/admin/rentals">Start a rental</Link>
          </Button>
        }
      />

      {/* ── Booking requests waiting ─────────────────────────────────────── */}
      {waiting > 0 && (
        <Link
          to="/admin/requests"
          className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius)] border border-primary/30 bg-primary/5 px-4 py-3.5 transition-colors hover:bg-primary/10"
        >
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
              <Inbox className="h-4.5 w-4.5" />
            </span>
            <div>
              <p className="text-sm font-semibold">
                {waiting} booking {waiting === 1 ? "request" : "requests"} waiting
              </p>
              <p className="text-xs text-muted-foreground">
                Riders booked on the public site — approve to put the bike out, or decline to free the slot.
              </p>
            </div>
          </div>
          <span className="text-sm font-semibold text-primary">Review →</span>
        </Link>
      )}

      {/* ── Out right now ─────────────────────────────────────────────── */}
      <section className="mb-8">
        <div className="mb-3 flex items-center gap-2">
          <h2 className="text-xl">Out right now</h2>
          {active.data && active.data.length > 0 && (
            <Pill tone="info">{active.data.length} on hire</Pill>
          )}
        </div>

        {active.isLoading && <Loading label="Checking the shop floor…" />}
        {active.error && <ErrorNote>{active.error.message}</ErrorNote>}

        {active.data?.length === 0 && (
          <EmptyState
            icon={<Bike className="h-6 w-6" />}
            title="Every bike is in the shop right now"
            body="Nothing is out on hire. When a rider takes a bike, start the rental and it will show up here with the rider, the due time and the amount."
            action={
              <Button asChild variant="outline">
                <Link to="/admin/rentals">Start a rental</Link>
              </Button>
            }
          />
        )}

        {active.data && active.data.length > 0 && (
          <div className="overflow-hidden rounded-[var(--radius)] border bg-card shadow-sm">
            {/* Table on a wide screen… */}
            <table className="hidden w-full text-sm md:table">
              <thead className="bg-muted/60 text-left">
                <tr className="sp-eyebrow">
                  <th className="px-4 py-3">Bike</th>
                  <th className="px-4 py-3">Rider</th>
                  <th className="px-4 py-3">Started</th>
                  <th className="px-4 py-3">Due</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {active.data.map((r) => (
                  <tr key={r.id} className="border-t">
                    <td className="px-4 py-3">
                      <span className="font-semibold">{r.bikeName}</span>
                      <span className="ml-2 text-xs text-muted-foreground">{r.bikeSize}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="block">{r.riderName}</span>
                      <a
                        href={`tel:${r.riderPhone}`}
                        className="text-xs text-muted-foreground hover:text-primary"
                      >
                        {r.riderPhone}
                      </a>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{shortDateTime(r.startedAt)}</td>
                    <td className="px-4 py-3">
                      <span className="block">{shortDateTime(r.dueAt)}</span>
                      <span className="text-xs text-muted-foreground">{relativeWords(r.dueAt)}</span>
                    </td>
                    <td className="px-4 py-3 font-semibold">{kes(r.amount)}</td>
                    <td className="px-4 py-3">
                      {r.overdue ? (
                        <Pill tone="warn">
                          <AlertTriangle className="h-3 w-3" /> Overdue
                        </Pill>
                      ) : (
                        <Pill tone="ok">On hire</Pill>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* …stacked cards on a phone. */}
            <ul className="divide-y md:hidden">
              {active.data.map((r) => (
                <li key={r.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold">
                        {r.bikeName} <span className="text-xs text-muted-foreground">{r.bikeSize}</span>
                      </p>
                      <p className="text-sm">{r.riderName}</p>
                      <a href={`tel:${r.riderPhone}`} className="text-xs text-muted-foreground">
                        {r.riderPhone}
                      </a>
                    </div>
                    {r.overdue ? <Pill tone="warn">Overdue</Pill> : <Pill tone="ok">On hire</Pill>}
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <dt className="sp-eyebrow">Started</dt>
                      <dd>{shortDateTime(r.startedAt)}</dd>
                    </div>
                    <div>
                      <dt className="sp-eyebrow">Due</dt>
                      <dd>
                        {shortDateTime(r.dueAt)} · {relativeWords(r.dueAt)}
                      </dd>
                    </div>
                    <div>
                      <dt className="sp-eyebrow">Amount</dt>
                      <dd className="font-semibold">{kes(r.amount)}</dd>
                    </div>
                  </dl>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* ── Statistics ────────────────────────────────────────────────── */}
      <section>
        <h2 className="mb-3 text-xl">Rental statistics</h2>

        {stats.isLoading && <Loading label="Adding up the numbers…" />}
        {stats.error && <ErrorNote>{stats.error.message}</ErrorNote>}

        {stats.data && (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              <StatCard
                label="Bikes out"
                value={stats.data.bikesOut}
                hint={`of ${stats.data.bikesTotal} in the fleet`}
                tone={stats.data.bikesOut > 0 ? "accent" : "default"}
              />
              <StatCard label="Available" value={stats.data.bikesAvailable} hint="ready to rent" />
              <StatCard
                label="Overdue"
                value={stats.data.overdueCount}
                hint={stats.data.overdueCount > 0 ? "chase these up" : "all on time"}
                tone={stats.data.overdueCount > 0 ? "warn" : "default"}
              />
              <StatCard
                label="In maintenance"
                value={stats.data.bikesMaintenance}
                hint="off the road"
              />
              <StatCard label="Rentals this week" value={stats.data.rentalsThisWeek} hint="since Monday" />
              <StatCard label="Rentals this month" value={stats.data.rentalsThisMonth} hint="this calendar month" />
              <StatCard
                label="Revenue this month"
                value={kes(stats.data.revenueThisMonth)}
                hint="recorded, not collected"
                tone="accent"
              />
              <StatCard
                label="Average hire"
                value={`${stats.data.avgRentalHours}h`}
                hint="returned rentals only"
              />
            </div>

            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div className="flex items-center gap-3 rounded-[var(--radius)] border bg-card p-4 shadow-sm">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
                  <TrendingUp className="h-5 w-5" />
                </span>
                <div>
                  <p className="sp-eyebrow">Most rented bike</p>
                  <p className="font-semibold">
                    {stats.data.mostRentedBike
                      ? `${stats.data.mostRentedBike.name} · ${stats.data.mostRentedBike.hires} hire${stats.data.mostRentedBike.hires === 1 ? "" : "s"}`
                      : "No hires recorded yet"}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-[var(--radius)] border bg-card p-4 shadow-sm">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
                  <ClipboardList className="h-5 w-5" />
                </span>
                <div>
                  <p className="sp-eyebrow">Revenue all time</p>
                  <p className="font-semibold">{kes(stats.data.revenueAllTime)}</p>
                </div>
              </div>
            </div>

            {stats.data.bikesTotal === 0 && (
              <div className="mt-4">
                <EmptyState
                  icon={<Bike className="h-6 w-6" />}
                  title="No bikes in the fleet yet"
                  body="Add the bikes you rent out — name, size, type and your rates. Once they are in, you can start a rental and these numbers will fill in."
                  action={
                    <Button asChild>
                      <Link to="/admin/bikes">Add your first bike</Link>
                    </Button>
                  }
                />
              </div>
            )}
          </>
        )}
      </section>
    </AppShell>
  );
}
