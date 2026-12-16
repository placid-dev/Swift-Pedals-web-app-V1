import { useMemo, useState, type FormEvent } from "react";
import { AlertTriangle, CheckCircle2, ClipboardList, Plus, X } from "lucide-react";
import { trpc } from "@/_core/trpc";
import AppShell from "@/components/AppShell";
import { EmptyState, ErrorNote, Loading, PageHeader, Pill } from "@/components/ui-bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { durationWords, kes, relativeWords, shortDateTime, toLocalInput } from "@/lib/format";

type Filter = "active" | "overdue" | "returned" | "all";

const FILTERS: { key: Filter; label: string }[] = [
  { key: "active", label: "Active" },
  { key: "overdue", label: "Overdue" },
  { key: "returned", label: "Returned" },
  { key: "all", label: "All" },
];

/** The rental log: start a hire, mark one returned, filter the history. */
export default function Rentals() {
  const utils = trpc.useUtils();
  const [filter, setFilter] = useState<Filter>("active");
  const list = trpc.rentals.list.useQuery({ filter });
  const bikes = trpc.bikes.list.useQuery();
  const start = trpc.rentals.start.useMutation({
    onSuccess: () => {
      void utils.rentals.list.invalidate();
      void utils.rentals.active.invalidate();
      void utils.bikes.list.invalidate();
      void utils.stats.overview.invalidate();
    },
  });
  const markReturned = trpc.rentals.return.useMutation({
    onSuccess: () => {
      void utils.rentals.list.invalidate();
      void utils.rentals.active.invalidate();
      void utils.bikes.list.invalidate();
      void utils.stats.overview.invalidate();
    },
  });

  const available = useMemo(
    () => (bikes.data ?? []).filter((b) => b.status === "available"),
    [bikes.data],
  );

  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState(() => {
    const now = new Date();
    const due = new Date(now.getTime() + 2 * 3600_000);
    return {
      bikeId: "",
      riderName: "",
      riderPhone: "",
      startedAt: toLocalInput(now),
      dueAt: toLocalInput(due),
      rateType: "hourly" as "hourly" | "daily",
      notes: "",
    };
  });

  function resetForm() {
    const now = new Date();
    const due = new Date(now.getTime() + 2 * 3600_000);
    setForm({
      bikeId: "",
      riderName: "",
      riderPhone: "",
      startedAt: toLocalInput(now),
      dueAt: toLocalInput(due),
      rateType: "hourly",
      notes: "",
    });
    setError(null);
    setShowForm(false);
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    if (!form.bikeId) {
      setError("Pick a bike to hire out.");
      return;
    }
    try {
      await start.mutateAsync({
        bikeId: form.bikeId,
        riderName: form.riderName.trim(),
        riderPhone: form.riderPhone.trim(),
        startedAt: new Date(form.startedAt),
        dueAt: new Date(form.dueAt),
        rateType: form.rateType,
        notes: form.notes.trim() || undefined,
      });
      resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start the rental");
    }
  }

  async function onReturn(id: string) {
    setError(null);
    try {
      await markReturned.mutateAsync({ id });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not mark it returned");
    }
  }

  return (
    <AppShell>
      <PageHeader
        eyebrow="Swift Pedals · Rentals"
        title="Rentals"
        subtitle="Start a hire, mark a bike back in, and look back over what has gone out."
        action={
          <Button
            onClick={() => (showForm ? resetForm() : setShowForm(true))}
            disabled={available.length === 0 && !showForm}
          >
            {showForm ? (
              <>
                <X className="h-4 w-4" /> Close
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" /> Start a rental
              </>
            )}
          </Button>
        }
      />

      {showForm && (
        <form onSubmit={onSubmit} className="mb-6 rounded-[var(--radius)] border bg-card p-5 shadow-sm">
          <h2 className="mb-4 text-lg">Start a rental</h2>
          {available.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No bikes are available right now — every bike is out on hire or in maintenance.
            </p>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="bike">Bike</Label>
                  <select
                    id="bike"
                    value={form.bikeId}
                    onChange={(e) => setForm({ ...form, bikeId: e.target.value })}
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                    required
                  >
                    <option value="">Choose a bike…</option>
                    {available.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} ({b.size}) — {kes(b.hourlyRate)}/hr
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="rider">Rider name</Label>
                  <Input
                    id="rider"
                    value={form.riderName}
                    onChange={(e) => setForm({ ...form, riderName: e.target.value })}
                    placeholder="Brian K."
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="phone">Rider phone</Label>
                  <Input
                    id="phone"
                    value={form.riderPhone}
                    onChange={(e) => setForm({ ...form, riderPhone: e.target.value })}
                    placeholder="+254 7…"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="started">Started</Label>
                  <Input
                    id="started"
                    type="datetime-local"
                    value={form.startedAt}
                    onChange={(e) => setForm({ ...form, startedAt: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="due">Due back</Label>
                  <Input
                    id="due"
                    type="datetime-local"
                    value={form.dueAt}
                    onChange={(e) => setForm({ ...form, dueAt: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="rate">Rate</Label>
                  <select
                    id="rate"
                    value={form.rateType}
                    onChange={(e) =>
                      setForm({ ...form, rateType: e.target.value as "hourly" | "daily" })
                    }
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                  >
                    <option value="hourly">Hourly</option>
                    <option value="daily">Daily</option>
                  </select>
                </div>
                <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
                  <Label htmlFor="rnotes">Notes (optional)</Label>
                  <Input
                    id="rnotes"
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    placeholder="Helmet and lock included"
                  />
                </div>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                The amount is worked out from the bike's rate and the time between start and due —
                it is a record of what was charged, not a payment.
              </p>
            </>
          )}
          {error && (
            <div className="mt-4">
              <ErrorNote>{error}</ErrorNote>
            </div>
          )}
          {available.length > 0 && (
            <div className="mt-5 flex gap-2">
              <Button type="submit" disabled={start.isPending}>
                {start.isPending ? "Starting…" : "Start rental"}
              </Button>
              <Button type="button" variant="outline" onClick={resetForm}>
                Cancel
              </Button>
            </div>
          )}
        </form>
      )}

      {/* Filter tabs */}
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

      {!showForm && error && (
        <div className="mb-4">
          <ErrorNote>{error}</ErrorNote>
        </div>
      )}

      {list.isLoading && <Loading label="Loading the rental log…" />}
      {list.error && <ErrorNote>{list.error.message}</ErrorNote>}

      {list.data?.length === 0 && (
        <EmptyState
          icon={<ClipboardList className="h-6 w-6" />}
          title={
            filter === "active"
              ? "No bikes are out right now"
              : filter === "overdue"
                ? "Nothing is overdue"
                : filter === "returned"
                  ? "No rentals have been returned yet"
                  : "No rentals recorded yet"
          }
          body={
            filter === "active"
              ? "Every bike is in the shop. Start a rental when a rider takes one out and it will appear here."
              : filter === "overdue"
                ? "Every bike that is out is still within its due time. Good news for the shop."
                : "Once you start hiring bikes out, every rental will be listed here with its rider, times and amount."
          }
          action={
            available.length > 0 ? (
              <Button onClick={() => setShowForm(true)}>
                <Plus className="h-4 w-4" /> Start a rental
              </Button>
            ) : undefined
          }
        />
      )}

      {list.data && list.data.length > 0 && (
        <div className="overflow-hidden rounded-[var(--radius)] border bg-card shadow-sm">
          <table className="hidden w-full text-sm md:table">
            <thead className="bg-muted/60 text-left">
              <tr className="sp-eyebrow">
                <th className="px-4 py-3">Bike</th>
                <th className="px-4 py-3">Rider</th>
                <th className="px-4 py-3">Started</th>
                <th className="px-4 py-3">Due</th>
                <th className="px-4 py-3">Length</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {list.data.map((r) => (
                <tr key={r.id} className="border-t">
                  <td className="px-4 py-3">
                    <span className="font-semibold">{r.bikeName}</span>
                    <span className="ml-2 text-xs text-muted-foreground">{r.bikeSize}</span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="block">{r.riderName}</span>
                    <a href={`tel:${r.riderPhone}`} className="text-xs text-muted-foreground hover:text-primary">
                      {r.riderPhone}
                    </a>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{shortDateTime(r.startedAt)}</td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <span className="block">{shortDateTime(r.dueAt)}</span>
                    {r.status === "active" && (
                      <span className="text-xs text-muted-foreground">{relativeWords(r.dueAt)}</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                    {durationWords(r.startedAt, r.returnedAt ?? r.dueAt)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 font-semibold">{kes(r.amount)}</td>
                  <td className="px-4 py-3">
                    {r.status === "returned" ? (
                      <Pill tone="neutral">Returned</Pill>
                    ) : r.overdue ? (
                      <Pill tone="warn">
                        <AlertTriangle className="h-3 w-3" /> Overdue
                      </Pill>
                    ) : (
                      <Pill tone="ok">On hire</Pill>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    {r.status === "active" && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void onReturn(r.id)}
                        disabled={markReturned.isPending}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Mark returned
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <ul className="divide-y md:hidden">
            {list.data.map((r) => (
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
                  {r.status === "returned" ? (
                    <Pill tone="neutral">Returned</Pill>
                  ) : r.overdue ? (
                    <Pill tone="warn">Overdue</Pill>
                  ) : (
                    <Pill tone="ok">On hire</Pill>
                  )}
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <dt className="sp-eyebrow">Started</dt>
                    <dd>{shortDateTime(r.startedAt)}</dd>
                  </div>
                  <div>
                    <dt className="sp-eyebrow">Due</dt>
                    <dd>{shortDateTime(r.dueAt)}</dd>
                  </div>
                  <div>
                    <dt className="sp-eyebrow">Length</dt>
                    <dd>{durationWords(r.startedAt, r.returnedAt ?? r.dueAt)}</dd>
                  </div>
                  <div>
                    <dt className="sp-eyebrow">Amount</dt>
                    <dd className="font-semibold">{kes(r.amount)}</dd>
                  </div>
                </dl>
                {r.status === "active" && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="mt-3"
                    onClick={() => void onReturn(r.id)}
                    disabled={markReturned.isPending}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Mark returned
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </AppShell>
  );
}
