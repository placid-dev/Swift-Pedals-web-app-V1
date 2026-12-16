import { useState } from "react";
import { Check, Inbox, X } from "lucide-react";
import { trpc } from "@/_core/trpc";
import AppShell from "@/components/AppShell";
import { EmptyState, ErrorNote, Loading, PageHeader, Pill } from "@/components/ui-bits";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { durationWords, kes, shortDateTime } from "@/lib/format";

type Filter = "pending" | "approved" | "declined" | "all";

const FILTERS: { key: Filter; label: string }[] = [
  { key: "pending", label: "Waiting" },
  { key: "approved", label: "Approved" },
  { key: "declined", label: "Declined" },
  { key: "all", label: "All" },
];

/**
 * Booking requests from the public site. Approving one turns it into a live
 * rental and puts the bike out; declining frees the slot again.
 */
export default function Requests() {
  const utils = trpc.useUtils();
  const [filter, setFilter] = useState<Filter>("pending");
  const list = trpc.requests.list.useQuery({ filter });
  const [error, setError] = useState<string | null>(null);

  function refresh() {
    void utils.requests.list.invalidate();
    void utils.rentals.list.invalidate();
    void utils.rentals.active.invalidate();
    void utils.bikes.list.invalidate();
    void utils.stats.overview.invalidate();
    void utils.stats.pendingRequests.invalidate();
  }

  const approve = trpc.requests.approve.useMutation({ onSuccess: refresh });
  const decline = trpc.requests.decline.useMutation({ onSuccess: refresh });

  async function onApprove(id: string) {
    setError(null);
    try {
      await approve.mutateAsync({ id });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not approve the request");
    }
  }

  async function onDecline(id: string) {
    setError(null);
    try {
      await decline.mutateAsync({ id });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not decline the request");
    }
  }

  const busy = approve.isPending || decline.isPending;

  return (
    <AppShell>
      <PageHeader
        eyebrow="Swift Pedals · Requests"
        title="Booking requests"
        subtitle="Riders who booked on the public site. Approve one to put the bike out, or decline to free the slot."
      />

      <div className="mb-4 flex flex-wrap gap-1.5">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key)}
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors",
              filter === f.key
                ? "border-primary bg-primary text-primary-foreground"
                : "border-input bg-card text-muted-foreground hover:text-foreground",
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="mb-4">
          <ErrorNote>{error}</ErrorNote>
        </div>
      )}

      {list.isLoading && <Loading label="Loading the requests…" />}
      {list.error && <ErrorNote>{list.error.message}</ErrorNote>}

      {list.data?.length === 0 && (
        <EmptyState
          icon={<Inbox className="h-6 w-6" />}
          title={
            filter === "pending"
              ? "No requests waiting"
              : filter === "approved"
                ? "No approved requests yet"
                : filter === "declined"
                  ? "No declined requests"
                  : "No booking requests yet"
          }
          body={
            filter === "pending"
              ? "When a rider books a bike on the public site, it lands here for you to approve or decline."
              : "Requests you approve or decline will be listed here with the rider, the bike and the reference."
          }
        />
      )}

      {list.data && list.data.length > 0 && (
        <div className="grid gap-3">
          {list.data.map((r) => (
            <div key={r.id} className="rounded-[var(--radius)] border bg-card p-4 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-lg font-bold tracking-wide">{r.reference}</span>
                    {r.status === "pending" ? (
                      <Pill tone="info">Waiting</Pill>
                    ) : r.status === "approved" ? (
                      <Pill tone="ok">Approved</Pill>
                    ) : (
                      <Pill tone="neutral">Declined</Pill>
                    )}
                  </div>
                  <p className="mt-1 text-sm">
                    <span className="font-semibold">{r.riderName}</span>{" "}
                    <a href={`tel:${r.riderPhone}`} className="text-muted-foreground hover:text-primary">
                      {r.riderPhone}
                    </a>
                  </p>
                </div>
                <p className="font-display text-xl font-bold">{kes(r.amount)}</p>
              </div>

              <dl className="mt-3 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                <div>
                  <dt className="sp-eyebrow">Bike</dt>
                  <dd className="mt-0.5 font-semibold">
                    {r.bikeName} <span className="text-muted-foreground">{r.bikeSize}</span>
                  </dd>
                </div>
                <div>
                  <dt className="sp-eyebrow">Pick-up</dt>
                  <dd className="mt-0.5">{shortDateTime(r.startAt)}</dd>
                </div>
                <div>
                  <dt className="sp-eyebrow">Return</dt>
                  <dd className="mt-0.5">{shortDateTime(r.endAt)}</dd>
                </div>
                <div>
                  <dt className="sp-eyebrow">Length</dt>
                  <dd className="mt-0.5">{durationWords(r.startAt, r.endAt)}</dd>
                </div>
              </dl>

              {r.notes && (
                <p className="mt-3 rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
                  “{r.notes}”
                </p>
              )}

              {r.status === "pending" && (
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button size="sm" onClick={() => void onApprove(r.id)} disabled={busy}>
                    <Check className="h-3.5 w-3.5" /> Approve & put bike out
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void onDecline(r.id)}
                    disabled={busy}
                  >
                    <X className="h-3.5 w-3.5" /> Decline
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </AppShell>
  );
}
