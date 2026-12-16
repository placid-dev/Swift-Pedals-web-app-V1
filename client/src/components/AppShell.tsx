import type { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { Bike, LayoutDashboard, LogOut, ClipboardList, Inbox, ExternalLink } from "lucide-react";
import { useAuth } from "@/_core/useAuth";
import { trpc } from "@/_core/trpc";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/requests", label: "Requests", icon: Inbox, badge: true },
  { href: "/admin/bikes", label: "Fleet", icon: Bike },
  { href: "/admin/rentals", label: "Rentals", icon: ClipboardList },
];

/**
 * The shop's admin chrome: a forest-green top bar with the Swift Pedals mark,
 * the four sections, and the signed-in owner. Collapses to a scrollable tab
 * row on a phone.
 */
export default function AppShell({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  const { user, logout } = useAuth();
  const pending = trpc.stats.pendingRequests.useQuery();
  const waiting = pending.data ?? 0;

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-secondary text-secondary-foreground">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3 sm:px-6">
          <Link to="/admin" className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-primary text-primary-foreground">
              <Bike className="h-5 w-5" />
            </span>
            <span className="leading-none">
              <span className="block font-display text-lg font-bold uppercase tracking-wide">
                Swift Pedals
              </span>
              <span className="block text-[11px] uppercase tracking-[0.18em] text-secondary-foreground/60">
                Shop admin
              </span>
            </span>
          </Link>

          <nav className="order-3 -mx-1 flex w-full gap-1 overflow-x-auto sm:order-none sm:mx-0 sm:w-auto">
            {NAV.map(({ href, label, icon: Icon, badge }) => {
              const active = href === "/admin" ? location === "/admin" : location.startsWith(href);
              return (
                <Link
                  key={href}
                  to={href}
                  className={cn(
                    "flex shrink-0 items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors",
                    active
                      ? "bg-primary text-primary-foreground"
                      : "text-secondary-foreground/75 hover:bg-white/10 hover:text-secondary-foreground",
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                  {badge && waiting > 0 && (
                    <span
                      className={cn(
                        "ml-0.5 grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[11px] font-bold",
                        active ? "bg-primary-foreground text-primary" : "bg-primary text-primary-foreground",
                      )}
                    >
                      {waiting}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="ml-auto flex items-center gap-3">
            <Link
              to="/"
              className="hidden items-center gap-1.5 rounded-full border border-white/20 px-3 py-1.5 text-xs font-medium text-secondary-foreground/85 transition-colors hover:bg-white/10 sm:flex"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              View site
            </Link>
            <span className="hidden text-xs text-secondary-foreground/60 lg:block">{user?.email}</span>
            <button
              type="button"
              onClick={() => void logout()}
              className="flex items-center gap-1.5 rounded-full border border-white/20 px-3 py-1.5 text-xs font-medium text-secondary-foreground/85 transition-colors hover:bg-white/10"
            >
              <LogOut className="h-3.5 w-3.5" />
              Log out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>
    </div>
  );
}
