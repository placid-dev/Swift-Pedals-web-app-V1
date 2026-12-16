// Small formatting helpers shared by the admin pages.

export function kes(amount: number): string {
  return `KES ${amount.toLocaleString("en-KE")}`;
}

/** "12 Dec, 14:30" — short, unambiguous, local time. */
export function shortDateTime(value: string | Date): string {
  const d = typeof value === "string" ? new Date(value) : value;
  return d.toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** "2h 15m" / "45m" — a duration in words. */
export function durationWords(from: string | Date, to: string | Date): string {
  const a = typeof from === "string" ? new Date(from) : from;
  const b = typeof to === "string" ? new Date(to) : to;
  const mins = Math.max(0, Math.round((b.getTime() - a.getTime()) / 60000));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

/** "in 3h" / "2h ago" — how far a moment is from now. */
export function relativeWords(value: string | Date): string {
  const d = typeof value === "string" ? new Date(value) : value;
  const mins = Math.round((d.getTime() - Date.now()) / 60000);
  const abs = Math.abs(mins);
  const unit =
    abs < 60 ? `${abs}m` : abs < 1440 ? `${Math.round(abs / 60)}h` : `${Math.round(abs / 1440)}d`;
  return mins >= 0 ? `in ${unit}` : `${unit} ago`;
}

/** Value for a <input type="datetime-local">, in the browser's own zone. */
export function toLocalInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const BIKE_STATUS_LABEL: Record<string, string> = {
  available: "Available",
  out: "Out on hire",
  maintenance: "Maintenance",
};

export const BIKE_TYPES = ["mountain", "hybrid", "road", "kids", "e-bike"] as const;
export const BIKE_SIZES = ["XS", "S", "M", "L", "XL"] as const;
