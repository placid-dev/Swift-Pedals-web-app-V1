import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { Bike, Camera, MapPin, Menu, Phone, X } from "lucide-react";
import { cn } from "@/lib/utils";

/** The shop's real contact details, in one place. */
export const SHOP = {
  whatsapp: "https://wa.me/254758560290?text=Hi%20Swift%20Pedals%21",
  phone: "+254758560290",
  phone2: "+254739221698",
  instagram: "https://instagram.com/swift_pedals",
  maps: "https://share.google/08gNFbuBf6zk5Bt27",
};

const NAV = [
  { href: "/#rentals", label: "Rentals" },
  { href: "/#sales", label: "Bikes for Sale" },
  { href: "/#reviews", label: "Reviews" },
  { href: "/#gallery", label: "Gallery" },
  { href: "/#visit", label: "Visit" },
];

/** The clay-orange bike mark, used in the header and the footer. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#e2601f] text-white shadow-[0_6px_16px_-8px_rgba(226,96,31,.9)]",
        className,
      )}
    >
      <Bike className="h-5 w-5" />
    </span>
  );
}

/**
 * The public site's chrome: a header that sits transparent over the hero and
 * turns to paper once you scroll, and the shop's footer.
 */
export default function PublicLayout({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  const isHome = location === "/";
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const solid = scrolled || !isHome;

  return (
    <div className="min-h-screen bg-[#fffdf8] text-[#0d1411]">
      <header
        className={cn(
          "fixed inset-x-0 top-0 z-50 transition-all duration-300",
          solid
            ? "bg-[#fffdf8]/95 py-2.5 shadow-[0_1px_0_rgba(13,20,17,.12)] backdrop-blur-md"
            : "py-4",
        )}
      >
        <div className="mx-auto flex max-w-[1180px] items-center justify-between gap-6 px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <BrandMark />
            <span className="leading-none">
              <span
                className={cn(
                  "block font-display text-xl font-bold uppercase tracking-wide transition-colors",
                  solid ? "text-[#0d1411]" : "text-white",
                )}
              >
                Swift Pedals
              </span>
              <span
                className={cn(
                  "mt-1 block text-[10px] font-semibold uppercase tracking-[0.2em] transition-colors",
                  solid ? "text-[#5f6f68]" : "text-white/70",
                )}
              >
                Njoro · Egerton
              </span>
            </span>
          </Link>

          <nav className="hidden items-center gap-7 lg:flex">
            {NAV.map((n) => (
              <a
                key={n.href}
                href={n.href}
                className={cn(
                  "text-sm font-semibold transition-colors",
                  solid ? "text-[#5f6f68] hover:text-[#0d1411]" : "text-white/85 hover:text-white",
                )}
              >
                {n.label}
              </a>
            ))}
          </nav>

          <div className="hidden items-center gap-2.5 sm:flex">
            <a
              href="/#book"
              className="rounded-full border border-[#0d1411]/20 px-5 py-2.5 text-sm font-bold transition-colors hover:border-[#0d1411] hover:bg-[#0d1411]/5"
              style={solid ? undefined : { color: "#fff", borderColor: "rgba(255,255,255,.45)" }}
            >
              Book a bike
            </a>
            <a
              href="/#rentals"
              className="rounded-full bg-[#e2601f] px-5 py-2.5 text-sm font-bold text-white shadow-[0_10px_24px_-12px_rgba(226,96,31,.9)] transition-colors hover:bg-[#c44e13]"
            >
              Rent now
            </a>
          </div>

          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label="Menu"
            className={cn("p-2 lg:hidden", solid ? "text-[#0d1411]" : "text-white")}
          >
            {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>

        {open && (
          <div className="mx-4 mt-3 rounded-2xl border border-[#0d1411]/10 bg-[#fffdf8] p-4 shadow-lg lg:hidden">
            <nav className="grid gap-1">
              {NAV.map((n) => (
                <a
                  key={n.href}
                  href={n.href}
                  onClick={() => setOpen(false)}
                  className="rounded-lg px-3 py-2.5 text-sm font-semibold text-[#0d1411] hover:bg-[#f5f1e8]"
                >
                  {n.label}
                </a>
              ))}
              <a
                href="/#book"
                onClick={() => setOpen(false)}
                className="mt-2 rounded-full bg-[#e2601f] px-4 py-2.5 text-center text-sm font-bold text-white"
              >
                Book a bike
              </a>
            </nav>
          </div>
        )}
      </header>

      <main>{children}</main>

      <footer className="bg-[#16302a] text-[#f5f1e8]">
        <div className="mx-auto max-w-[1180px] px-6 py-14">
          <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <div className="flex items-center gap-2.5">
                <BrandMark />
                <span className="leading-none">
                  <span className="block font-display text-xl font-bold uppercase tracking-wide">
                    Swift Pedals
                  </span>
                  <span className="mt-1 block text-[10px] font-semibold uppercase tracking-[0.2em] text-[#f5f1e8]/60">
                    Njoro · Egerton
                  </span>
                </span>
              </div>
              <p className="mt-4 max-w-xs text-sm leading-relaxed text-[#f5f1e8]/70">
                A cycling, bike hire, sales and adventure community at Kasten, Egerton University. Ride
                together, explore together, create unforgettable memories. Rentals from KES 50 per hour.
              </p>
            </div>

            <div>
              <p className="font-display text-sm font-bold uppercase tracking-[0.14em] text-[#f5f1e8]/50">
                Explore
              </p>
              <ul className="mt-4 space-y-2.5 text-sm">
                {[
                  { href: "/#rentals", label: "Rentals" },
                  { href: "/#sales", label: "Bikes for sale" },
                  { href: "/#reviews", label: "Reviews" },
                  { href: "/#gallery", label: "Gallery" },
                  { href: "/bikes", label: "The fleet" },
                ].map((l) => (
                  <li key={l.href}>
                    <a href={l.href} className="text-[#f5f1e8]/75 transition-colors hover:text-white">
                      {l.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="font-display text-sm font-bold uppercase tracking-[0.14em] text-[#f5f1e8]/50">
                Ride with us
              </p>
              <ul className="mt-4 space-y-2.5 text-sm">
                <li>
                  <a href="/#book" className="text-[#f5f1e8]/75 transition-colors hover:text-white">
                    Book a bike
                  </a>
                </li>
                <li>
                  <a href={SHOP.whatsapp} className="text-[#f5f1e8]/75 transition-colors hover:text-white">
                    WhatsApp
                  </a>
                </li>
                <li>
                  <a
                    href={SHOP.instagram}
                    className="inline-flex items-center gap-1.5 text-[#f5f1e8]/75 transition-colors hover:text-white"
                  >
                    <Camera className="h-3.5 w-3.5" /> @swift_pedals
                  </a>
                </li>
                <li>
                  <a href={SHOP.maps} className="text-[#f5f1e8]/75 transition-colors hover:text-white">
                    Google listing
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <p className="font-display text-sm font-bold uppercase tracking-[0.14em] text-[#f5f1e8]/50">
                Find us
              </p>
              <ul className="mt-4 space-y-2.5 text-sm text-[#f5f1e8]/75">
                <li className="flex items-start gap-2">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#e2601f]" />
                  <span>
                    Kasten, Egerton University
                    <br />
                    Njoro, Nakuru County
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <Phone className="h-4 w-4 shrink-0 text-[#e2601f]" />
                  <a href={`tel:${SHOP.phone}`} className="hover:text-white">
                    0758 560 290
                  </a>
                </li>
                <li className="flex items-center gap-2">
                  <Phone className="h-4 w-4 shrink-0 text-[#e2601f]" />
                  <a href={`tel:${SHOP.phone2}`} className="hover:text-white">
                    0739 221 698
                  </a>
                </li>
                <li>
                  <a href={SHOP.maps} className="font-semibold text-[#e2601f] hover:text-white">
                    Get directions →
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-12 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-6 text-xs text-[#f5f1e8]/50">
            <p>© 2026 Swift Pedals. All rights reserved.</p>
            <Link to="/admin" className="transition-colors hover:text-white">
              Shop admin
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
