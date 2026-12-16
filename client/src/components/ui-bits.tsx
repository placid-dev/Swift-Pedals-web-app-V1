import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** A page heading: eyebrow, title, and an optional action on the right. */
export function PageHeader({
  eyebrow,
  title,
  subtitle,
  action,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && <p className="sp-eyebrow mb-1">{eyebrow}</p>}
        <h1 className="text-3xl sm:text-4xl">{title}</h1>
        {subtitle && <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

/** A big-number statistic tile. */
export function StatCard({
  label,
  value,
  hint,
  tone = "default",
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  tone?: "default" | "accent" | "warn";
}) {
  return (
    <div
      className={cn(
        "rounded-[var(--radius)] border bg-card p-4 shadow-sm",
        tone === "accent" && "border-primary/30 bg-primary/5",
        tone === "warn" && "border-destructive/30 bg-destructive/5",
      )}
    >
      <p className="sp-eyebrow">{label}</p>
      <p
        className={cn(
          "sp-num mt-2 text-3xl sm:text-4xl",
          tone === "accent" && "text-primary",
          tone === "warn" && "text-destructive",
        )}
      >
        {value}
      </p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** A small coloured pill. */
export function Pill({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: "neutral" | "ok" | "warn" | "info";
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide",
        tone === "neutral" && "bg-muted text-muted-foreground",
        tone === "ok" && "bg-emerald-600/12 text-emerald-700",
        tone === "warn" && "bg-destructive/12 text-destructive",
        tone === "info" && "bg-primary/12 text-primary",
      )}
    >
      {children}
    </span>
  );
}

/** The designed empty state every list needs. */
export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon?: ReactNode;
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-[var(--radius)] border border-dashed bg-card/60 px-6 py-12 text-center">
      {icon && (
        <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-full bg-muted text-muted-foreground">
          {icon}
        </div>
      )}
      <h3 className="text-lg">{title}</h3>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">{body}</p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

/** Loading and error placeholders, so a page is never a blank panel. */
export function Loading({ label = "Loading…" }: { label?: string }) {
  return <p className="py-10 text-center text-sm text-muted-foreground">{label}</p>;
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-[var(--radius)] border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
      {children}
    </p>
  );
}
