import { useState, type FormEvent } from "react";
import { Bike, Pencil, Plus, Trash2, X } from "lucide-react";
import { trpc } from "@/_core/trpc";
import AppShell from "@/components/AppShell";
import { EmptyState, ErrorNote, Loading, PageHeader, Pill } from "@/components/ui-bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BIKE_SIZES, BIKE_STATUS_LABEL, BIKE_TYPES, kes } from "@/lib/format";

type BikeRow = {
  id: string;
  name: string;
  size: string;
  type: string;
  hourlyRate: number;
  dailyRate: number;
  status: string;
  notes: string | null;
};

const EMPTY = {
  name: "",
  size: "M",
  type: "mountain",
  hourlyRate: 50,
  dailyRate: 350,
  status: "available",
  notes: "",
};

function statusTone(status: string): "ok" | "warn" | "neutral" {
  if (status === "available") return "ok";
  if (status === "out") return "warn";
  return "neutral";
}

/** The fleet: add, edit and retire the bikes the shop rents out. */
export default function Bikes() {
  const utils = trpc.useUtils();
  const list = trpc.bikes.list.useQuery();
  const create = trpc.bikes.create.useMutation({ onSuccess: () => utils.bikes.list.invalidate() });
  const update = trpc.bikes.update.useMutation({ onSuccess: () => utils.bikes.list.invalidate() });
  const remove = trpc.bikes.remove.useMutation({ onSuccess: () => utils.bikes.list.invalidate() });

  const [form, setForm] = useState({ ...EMPTY });
  const [editing, setEditing] = useState<BikeRow | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  function reset() {
    setForm({ ...EMPTY });
    setEditing(null);
    setError(null);
    setShowForm(false);
  }

  function startEdit(b: BikeRow) {
    setEditing(b);
    setForm({
      name: b.name,
      size: b.size,
      type: b.type,
      hourlyRate: b.hourlyRate,
      dailyRate: b.dailyRate,
      status: b.status,
      notes: b.notes ?? "",
    });
    setError(null);
    setShowForm(true);
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const payload = {
      name: form.name.trim(),
      size: form.size,
      type: form.type,
      hourlyRate: Number(form.hourlyRate),
      dailyRate: Number(form.dailyRate),
      status: form.status as "available" | "out" | "maintenance",
      notes: form.notes.trim() || undefined,
    };
    try {
      if (editing) await update.mutateAsync({ id: editing.id, ...payload });
      else await create.mutateAsync(payload);
      reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the bike");
    }
  }

  async function onDelete(b: BikeRow) {
    if (!window.confirm(`Remove ${b.name} from the fleet? Its rental history goes with it.`)) return;
    try {
      await remove.mutateAsync({ id: b.id });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove the bike");
    }
  }

  const busy = create.isPending || update.isPending;

  return (
    <AppShell>
      <PageHeader
        eyebrow="Swift Pedals · Fleet"
        title="The bikes"
        subtitle="Everything the shop rents out, with its size, type and your rates."
        action={
          <Button onClick={() => (showForm ? reset() : setShowForm(true))}>
            {showForm ? (
              <>
                <X className="h-4 w-4" /> Close
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" /> Add a bike
              </>
            )}
          </Button>
        }
      />

      {showForm && (
        <form
          onSubmit={onSubmit}
          className="mb-6 rounded-[var(--radius)] border bg-card p-5 shadow-sm"
        >
          <h2 className="mb-4 text-lg">{editing ? `Edit ${editing.name}` : "Add a bike"}</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="name">Name</Label>
              <Input
                id="name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Trek Marlin 5"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="size">Size</Label>
              <select
                id="size"
                value={form.size}
                onChange={(e) => setForm({ ...form, size: e.target.value })}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                {BIKE_SIZES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="type">Type</Label>
              <select
                id="type"
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                {BIKE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="hourly">Hourly rate (KES)</Label>
              <Input
                id="hourly"
                type="number"
                min={0}
                value={form.hourlyRate}
                onChange={(e) => setForm({ ...form, hourlyRate: Number(e.target.value) })}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="daily">Daily rate (KES)</Label>
              <Input
                id="daily"
                type="number"
                min={0}
                value={form.dailyRate}
                onChange={(e) => setForm({ ...form, dailyRate: Number(e.target.value) })}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="status">Status</Label>
              <select
                id="status"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="available">Available</option>
                <option value="out">Out on hire</option>
                <option value="maintenance">Maintenance</option>
              </select>
            </div>
            <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
              <Label htmlFor="notes">Notes (optional)</Label>
              <Input
                id="notes"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Front brake needs a service"
              />
            </div>
          </div>
          {error && (
            <div className="mt-4">
              <ErrorNote>{error}</ErrorNote>
            </div>
          )}
          <div className="mt-5 flex gap-2">
            <Button type="submit" disabled={busy}>
              {busy ? "Saving…" : editing ? "Save changes" : "Add to fleet"}
            </Button>
            <Button type="button" variant="outline" onClick={reset}>
              Cancel
            </Button>
          </div>
        </form>
      )}

      {list.isLoading && <Loading label="Loading the fleet…" />}
      {list.error && <ErrorNote>{list.error.message}</ErrorNote>}

      {list.data?.length === 0 && !showForm && (
        <EmptyState
          icon={<Bike className="h-6 w-6" />}
          title="No bikes yet"
          body="Add the bikes you rent out — a name, a size, the type and your hourly and daily rates. They will then be ready to hire out."
          action={
            <Button onClick={() => setShowForm(true)}>
              <Plus className="h-4 w-4" /> Add your first bike
            </Button>
          }
        />
      )}

      {list.data && list.data.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {list.data.map((b) => (
            <div key={b.id} className="rounded-[var(--radius)] border bg-card p-4 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-lg leading-tight">{b.name}</h3>
                  <p className="text-xs text-muted-foreground capitalize">
                    {b.type} · size {b.size}
                  </p>
                </div>
                <Pill tone={statusTone(b.status)}>{BIKE_STATUS_LABEL[b.status] ?? b.status}</Pill>
              </div>

              <dl className="mt-3 flex gap-4 text-sm">
                <div>
                  <dt className="sp-eyebrow">Hourly</dt>
                  <dd className="font-semibold">{kes(b.hourlyRate)}</dd>
                </div>
                <div>
                  <dt className="sp-eyebrow">Daily</dt>
                  <dd className="font-semibold">{kes(b.dailyRate)}</dd>
                </div>
              </dl>

              {b.notes && <p className="mt-3 text-xs text-muted-foreground">{b.notes}</p>}

              <div className="mt-4 flex gap-2">
                <Button size="sm" variant="outline" onClick={() => startEdit(b)}>
                  <Pencil className="h-3.5 w-3.5" /> Edit
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-destructive hover:bg-destructive/10"
                  onClick={() => void onDelete(b)}
                  disabled={remove.isPending}
                >
                  <Trash2 className="h-3.5 w-3.5" /> Remove
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </AppShell>
  );
}
