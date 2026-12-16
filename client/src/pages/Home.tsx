import { Link } from "wouter";
import {
  ArrowRight,
  Bike,
  CheckCircle2,
  Clock,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Star,
  Users,
} from "lucide-react";
import { trpc } from "@/_core/trpc";
import PublicLayout, { SHOP } from "@/components/PublicLayout";
import BookingForm from "@/components/BookingForm";

const EYEBROW = "font-display text-xs font-bold uppercase tracking-[0.22em] text-[#e2601f]";
const H2 = "font-display text-4xl font-bold uppercase leading-[0.98] sm:text-5xl";
const BODY = "text-[#5f6f68]";

const PLANS = [
  {
    tag: null,
    title: "Hourly",
    blurb: "Campus commutes, errands and short spins around town.",
    price: "50",
    unit: "/ hour",
    note: "Minimum one hour · pay as you ride",
    points: [
      "Durable mountain bike, sized to you",
      "Helmet and lock included",
      "Safety check before every ride",
      "Walk-in or book ahead",
    ],
    cta: "Book hourly",
  },
  {
    tag: "Most popular",
    title: "Full Day",
    blurb: "For the long ride — hills, back roads and a proper afternoon out.",
    price: "350",
    unit: "/ day",
    note: "Best value for rides over 4 hours",
    points: [
      "Up to a full day with the bike",
      "Helmet, lock and pump included",
      "Trail-ready tyres and brakes",
      "Free route tips from the team",
    ],
    cta: "Book a full day",
  },
  {
    tag: "Repeat Rider",
    title: "Ride with us often?",
    blurb: "The price gets better the more you come back.",
    price: "10%",
    unit: "off",
    note: "Discount applied on returning rentals",
    points: [
      "Discount for repeat riders",
      "Priority on the best bikes",
      "Same bike reserved each time",
      "Group and club rates on request",
    ],
    cta: "Ask about rates",
  },
];

const REVIEWS = [
  {
    quote:
      "Rented a bike for the afternoon and it rode like new. Took it out past the farms for about 20km and didn't have a single issue. Staff set it up for me in minutes.",
    initials: "JM",
    name: "James M.",
    role: "Student · Egerton",
  },
  {
    quote:
      "The friendliest bike place around. I rent every week for class and they always have something ready. The repeat discount is a nice touch for students.",
    initials: "AW",
    name: "Amina W.",
    role: "Regular rider · Njoro",
  },
  {
    quote:
      "Bought my first mountain bike here. They didn't push me into anything expensive — just asked how I ride and found the right fit. Still going strong months later.",
    initials: "DK",
    name: "David K.",
    role: "Bought a bike · Njoro",
  },
];

const GALLERY = [
  { src: "/images/photo-1.webp", alt: "The crew on the road", span: "sm:col-span-2 sm:row-span-2" },
  { src: "/images/photo-2.webp", alt: "Climbing out of Njoro", span: "" },
  { src: "/images/photo-3.webp", alt: "Wrenching on the trail", span: "" },
  { src: "/images/photo-4.webp", alt: "The shop at Kasten", span: "sm:col-span-2" },
  { src: "/images/photo-5.webp", alt: "The fleet", span: "" },
];

/** The public shop site: the same copy, photos and prices as before, now live. */
export default function Home() {
  const fleet = trpc.booking.fleet.useQuery();
  const availableCount = (fleet.data ?? []).filter((b) => b.available).length;

  return (
    <PublicLayout>
      {/* ── Hero ─────────────────────────────────────────────────────────── */}
      <section className="relative flex min-h-[100svh] items-end overflow-hidden bg-[#0d1411] pt-36">
        <div className="absolute inset-0">
          <img
            src="/images/hero-shop.webp"
            alt="Swift Pedals at Kasten, Egerton University"
            className="h-full w-full scale-105 object-cover object-[center_42%]"
          />
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(9,16,13,.72)_0%,rgba(9,16,13,.28)_34%,rgba(9,16,13,.72)_74%,rgba(9,16,13,.96)_100%)]" />
        </div>

        <div className="relative z-10 mx-auto w-full max-w-[1180px] px-6 pb-16">
          <span className="mb-6 inline-flex items-center gap-2.5 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-semibold text-white backdrop-blur">
            <span className="h-1.5 w-1.5 rounded-full bg-[#7ee08a] shadow-[0_0_0_4px_rgba(126,224,138,.18)]" />
            Open on campus · Kasten, Egerton University
          </span>

          <h1 className="max-w-[15ch] font-display text-[clamp(3.1rem,8.4vw,7rem)] font-bold uppercase leading-[0.92] text-white">
            Ride more.
            <br />
            <span className="text-[#e2601f]">Worry less.</span>
          </h1>

          <p className="mt-6 max-w-2xl text-base leading-relaxed text-white/80 sm:text-lg">
            Your adventure starts here. Swift Pedals is a cycling, bike hire, sales and adventure
            community at Kasten, Egerton University — bringing together people who love riding,
            exploring, fitness and making unforgettable memories. Hourly from KES 50, daily for the long
            rides.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <a
              href="#book"
              className="inline-flex items-center gap-2 rounded-full bg-[#e2601f] px-7 py-4 text-sm font-bold text-white shadow-[0_10px_24px_-12px_rgba(226,96,31,.9)] transition-colors hover:bg-[#c44e13]"
            >
              Book a ride <ArrowRight className="h-4 w-4" />
            </a>
            <a
              href={SHOP.maps}
              className="inline-flex items-center gap-2 rounded-full border border-white/40 px-7 py-4 text-sm font-bold text-white transition-colors hover:bg-white/10"
            >
              <MapPin className="h-4 w-4" /> Get directions
            </a>
          </div>

          <dl className="mt-12 grid max-w-2xl grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-white/15 bg-white/8 p-4 backdrop-blur">
              <dt className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-white/60">
                <Star className="h-3.5 w-3.5 fill-[#e2601f] text-[#e2601f]" /> Rated
              </dt>
              <dd className="mt-1 font-display text-3xl font-bold text-white">4.9</dd>
              <p className="text-xs text-white/60">108 Google reviews</p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/8 p-4 backdrop-blur">
              <dt className="text-xs font-semibold uppercase tracking-[0.14em] text-white/60">Rentals</dt>
              <dd className="mt-1 font-display text-3xl font-bold text-white">KES 50</dd>
              <p className="text-xs text-white/60">per hour, from</p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/8 p-4 backdrop-blur">
              <dt className="text-xs font-semibold uppercase tracking-[0.14em] text-white/60">Bikes free</dt>
              <dd className="mt-1 font-display text-3xl font-bold text-white">
                {fleet.isLoading ? "—" : availableCount}
              </dd>
              <p className="text-xs text-white/60">ready to ride today</p>
            </div>
          </dl>
        </div>
      </section>

      {/* ── Marquee strip ────────────────────────────────────────────────── */}
      <div className="overflow-hidden border-y border-[#0d1411]/10 bg-[#16302a] py-3.5">
        <div className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-center gap-x-8 gap-y-2 px-6 text-xs font-semibold uppercase tracking-[0.14em] text-[#f5f1e8]/70">
          {[
            "Rentals from KES 50 / hour",
            "Well-maintained bikes",
            "Student friendly",
            "Repeat rider discounts",
            "Online booking",
            "Bikes for sale",
          ].map((t) => (
            <span key={t} className="flex items-center gap-2">
              <span className="h-1 w-1 rounded-full bg-[#e2601f]" />
              {t}
            </span>
          ))}
        </div>
      </div>

      {/* ── About ────────────────────────────────────────────────────────── */}
      <section id="about" className="mx-auto max-w-[1180px] px-6 py-24">
        <div className="grid gap-12 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
          <div>
            <p className={EYEBROW}>The shop</p>
            <h2 className={`${H2} mt-4`}>
              Ride together.
              <br />
              Explore together.
            </h2>
            <p className={`mt-6 text-lg leading-relaxed ${BODY}`}>
              Swift Pedals sits at <strong className="text-[#0d1411]">Kasten, right beside Egerton University in Njoro</strong> —
              and it's more than a bike shop. We're a cycling, bike hire, sales and adventure community,
              bringing together people who love riding, exploring, fitness and making unforgettable
              memories.
            </p>
            <p className={`mt-4 leading-relaxed ${BODY}`}>
              We rent out durable mountain bikes on flexible hourly and daily terms, and sell quality
              bicycles at prices that make sense for students and the local riding community. Every bike
              that leaves the stand has been checked, tuned and ridden — so you can ride more and worry
              less.
            </p>

            <ul className="mt-8 grid gap-4 sm:grid-cols-3">
              {[
                {
                  icon: Clock,
                  title: "Flexible hourly & daily rentals",
                  body: "From KES 50 per hour — pay for the time you actually ride.",
                },
                {
                  icon: ShieldCheck,
                  title: "Bikes that hold up on long rides",
                  body: "Riders keep telling us the same thing: no mechanical surprises.",
                },
                {
                  icon: Users,
                  title: "Friendship & teamwork",
                  body: "Respect everyone, ride responsibly, support one another — that's the rule on every ride.",
                },
              ].map(({ icon: Icon, title, body }) => (
                <li key={title} className="rounded-2xl border border-[#0d1411]/10 bg-white p-4">
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-[#e2601f]/10 text-[#e2601f]">
                    <Icon className="h-4.5 w-4.5" />
                  </span>
                  <p className="mt-3 text-sm font-bold leading-snug">{title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#5f6f68]">{body}</p>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-[18px] bg-[#16302a] p-8 text-center text-[#f5f1e8]">
            <p className="font-display text-6xl font-bold leading-none">4.9</p>
            <div className="mt-2 flex justify-center gap-1">
              {[0, 1, 2, 3, 4].map((i) => (
                <Star key={i} className="h-4 w-4 fill-[#e2601f] text-[#e2601f]" />
              ))}
            </div>
            <p className="mt-3 text-sm text-[#f5f1e8]/70">Rated by 108 riders</p>
            <a
              href={SHOP.maps}
              className="mt-6 inline-flex items-center gap-2 rounded-full border border-white/30 px-5 py-2.5 text-xs font-bold transition-colors hover:bg-white/10"
            >
              Read the reviews <ArrowRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </section>

      {/* ── Rentals ──────────────────────────────────────────────────────── */}
      <section id="rentals" className="bg-[#f5f1e8] py-24">
        <div className="mx-auto max-w-[1180px] px-6">
          <div className="max-w-2xl">
            <p className={EYEBROW}>Rentals</p>
            <h2 className={`${H2} mt-4`}>Pick your ride time</h2>
            <p className={`mt-4 ${BODY}`}>
              Hourly for the quick campus run, daily for the long loop out past Njoro. Every rental
              includes a helmet, a lock and a quick safety check before you leave.
            </p>
          </div>

          <div className="mt-12 grid gap-5 lg:grid-cols-3">
            {PLANS.map((p) => (
              <div
                key={p.title}
                className={`relative flex flex-col rounded-[18px] border bg-white p-6 ${
                  p.tag === "Most popular" ? "border-[#e2601f] shadow-[0_18px_40px_-24px_rgba(226,96,31,.6)]" : "border-[#0d1411]/10"
                }`}
              >
                {p.tag && (
                  <span className="absolute -top-3 left-6 rounded-full bg-[#e2601f] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-white">
                    {p.tag}
                  </span>
                )}
                <h3 className="font-display text-2xl font-bold uppercase">{p.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#5f6f68]">{p.blurb}</p>
                <p className="mt-5 flex items-baseline gap-1.5">
                  <span className="text-xs font-bold uppercase tracking-[0.1em] text-[#5f6f68]">KES</span>
                  <span className="font-display text-5xl font-bold leading-none">{p.price}</span>
                  <span className="text-sm text-[#5f6f68]">{p.unit}</span>
                </p>
                <p className="mt-1 text-xs text-[#5f6f68]">{p.note}</p>
                <ul className="mt-5 flex-1 space-y-2.5 text-sm">
                  {p.points.map((pt) => (
                    <li key={pt} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#2f5d4a]" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
                <a
                  href="#book"
                  className="mt-6 rounded-full bg-[#0d1411] px-5 py-3 text-center text-sm font-bold text-white transition-colors hover:bg-[#16302a]"
                >
                  {p.cta}
                </a>
              </div>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-[18px] border border-[#0d1411]/10 bg-white p-5">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-[#2f5d4a]/10 text-[#2f5d4a]">
                <Bike className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-bold">See what's on the stand right now</p>
                <p className="text-xs text-[#5f6f68]">
                  Live from the shop — every bike, its size and its rate.
                </p>
              </div>
            </div>
            <Link
              to="/bikes"
              className="inline-flex items-center gap-2 rounded-full border border-[#0d1411]/20 px-5 py-2.5 text-sm font-bold transition-colors hover:border-[#0d1411] hover:bg-[#0d1411]/5"
            >
              View the fleet <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* ── Sales ────────────────────────────────────────────────────────── */}
      <section id="sales" className="mx-auto max-w-[1180px] px-6 py-24">
        <div className="grid gap-12 lg:grid-cols-2 lg:items-center">
          <div className="order-2 lg:order-1">
            <p className={EYEBROW}>Bikes for sale</p>
            <h2 className={`${H2} mt-4`}>
              Stop renting.
              <br />
              Start owning.
            </h2>
            <p className={`mt-6 leading-relaxed ${BODY}`}>
              We sell quality bicycles at local prices — the kind of bike that gets you to class every
              morning and still handles a weekend out past the university farms.
            </p>
            <p className={`mt-4 leading-relaxed ${BODY}`}>
              Come in, tell us how you ride and what you want to spend. We'll walk you through what's on
              the floor, set the fit, and make sure you leave knowing how to look after it.
            </p>

            <ul className="mt-8 grid gap-4 sm:grid-cols-2">
              {[
                { title: "Local prices", body: "Student-friendly pricing, no inflated showroom markup." },
                { title: "Set up properly", body: "Saddle height, tyre pressure and brakes dialled in before you ride off." },
                { title: "Checked & maintained", body: "Every bike is inspected before it goes out the door." },
                { title: "Advice that fits", body: "Honest guidance for commuters, students and casual riders." },
              ].map((f) => (
                <li key={f.title} className="rounded-2xl border border-[#0d1411]/10 bg-white p-4">
                  <p className="text-sm font-bold">{f.title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#5f6f68]">{f.body}</p>
                </li>
              ))}
            </ul>

            <a
              href={`https://wa.me/254758560290?text=${encodeURIComponent("Hi Swift Pedals, I'm interested in buying a bike.")}`}
              className="mt-8 inline-flex items-center gap-2 rounded-full bg-[#e2601f] px-6 py-3.5 text-sm font-bold text-white transition-colors hover:bg-[#c44e13]"
            >
              <MessageCircle className="h-4 w-4" /> Ask what's in stock
            </a>
          </div>

          <div className="order-1 overflow-hidden rounded-[18px] lg:order-2">
            <img
              src="/images/photo-5.webp"
              alt="The fleet at Swift Pedals"
              className="h-full max-h-[520px] w-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* ── What we do ───────────────────────────────────────────────────── */}
      <section className="bg-[#16302a] py-24 text-[#f5f1e8]">
        <div className="mx-auto max-w-[1180px] px-6">
          <div className="max-w-2xl">
            <p className="font-display text-xs font-bold uppercase tracking-[0.22em] text-[#e2601f]">
              What we do
            </p>
            <h2 className={`${H2} mt-4`}>
              Ride more.
              <br />
              Worry less.
            </h2>
            <p className="mt-4 text-[#f5f1e8]/70">
              Bike hire and sales, adventure rides, group cycling, nature exploration, friendship,
              fitness and new destinations — what 108 reviewers keep mentioning, in their own words.
            </p>
          </div>

          <div className="mt-12 grid gap-5 lg:grid-cols-3">
            {[
              {
                title: "Bikes that hold up",
                body: "Riders consistently note the bikes are well-maintained and handle longer distances smoothly — no mechanical issues, no mid-ride surprises. Ride more, worry less.",
              },
              {
                title: "Friendship & teamwork",
                body: "Reviewers highlight a welcoming setup — whether you're a daily campus commuter or a casual rider out to unwind. Respect everyone, ride responsibly, support one another.",
              },
              {
                title: "Fair, flexible pricing",
                body: "Hourly from KES 50, daily when you need the whole day, and a discount that rewards you for coming back.",
              },
            ].map((c) => (
              <div key={c.title} className="rounded-[18px] border border-white/12 bg-white/5 p-6">
                <h3 className="font-display text-xl font-bold uppercase">{c.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#f5f1e8]/70">{c.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Reviews ──────────────────────────────────────────────────────── */}
      <section id="reviews" className="mx-auto max-w-[1180px] px-6 py-24">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-xl">
            <p className={EYEBROW}>Reviews</p>
            <h2 className={`${H2} mt-4`}>Rated 4.9 by 108 riders</h2>
            <p className={`mt-4 ${BODY}`}>
              Students, commuters and weekend riders from around Njoro.
            </p>
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-[#0d1411]/10 bg-white px-5 py-4">
            <p className="font-display text-4xl font-bold leading-none">4.9</p>
            <div>
              <div className="flex gap-0.5">
                {[0, 1, 2, 3, 4].map((i) => (
                  <Star key={i} className="h-3.5 w-3.5 fill-[#e2601f] text-[#e2601f]" />
                ))}
              </div>
              <p className="mt-1 text-xs text-[#5f6f68]">108 Google reviews</p>
            </div>
          </div>
        </div>

        <div className="mt-10 grid gap-5 lg:grid-cols-3">
          {REVIEWS.map((r) => (
            <figure key={r.name} className="flex flex-col rounded-[18px] border border-[#0d1411]/10 bg-white p-6">
              <div className="flex gap-0.5">
                {[0, 1, 2, 3, 4].map((i) => (
                  <Star key={i} className="h-3.5 w-3.5 fill-[#e2601f] text-[#e2601f]" />
                ))}
              </div>
              <blockquote className="mt-4 flex-1 text-sm leading-relaxed text-[#0d1411]">
                “{r.quote}”
              </blockquote>
              <figcaption className="mt-5 flex items-center gap-3 border-t border-[#0d1411]/8 pt-4">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-[#16302a] text-xs font-bold text-[#f5f1e8]">
                  {r.initials}
                </span>
                <span>
                  <span className="block text-sm font-bold">{r.name}</span>
                  <span className="block text-xs text-[#5f6f68]">{r.role}</span>
                </span>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      {/* ── Gallery ──────────────────────────────────────────────────────── */}
      <section id="gallery" className="bg-[#f5f1e8] py-24">
        <div className="mx-auto max-w-[1180px] px-6">
          <div className="max-w-2xl">
            <p className={EYEBROW}>Gallery</p>
            <h2 className={`${H2} mt-4`}>Inside the shop & out on the trail</h2>
            <p className={`mt-4 ${BODY}`}>
              Real photos from the shop and from our rides out past Njoro — the fleet, the crew and the
              roads we ride.
            </p>
          </div>

          <div className="mt-10 grid auto-rows-[180px] grid-cols-2 gap-3 sm:grid-cols-4">
            {GALLERY.map((g) => (
              <figure key={g.src} className={`group relative overflow-hidden rounded-2xl ${g.span}`}>
                <img
                  src={g.src}
                  alt={g.alt}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-3 text-xs font-semibold text-white">
                  {g.alt}
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* ── Booking ──────────────────────────────────────────────────────── */}
      <section id="book" className="mx-auto max-w-[1180px] px-6 py-24">
        <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
          <div>
            <p className={EYEBROW}>Booking</p>
            <h2 className={`${H2} mt-4`}>Reserve your bike</h2>
            <p className={`mt-4 ${BODY}`}>
              Tell us when you want to ride and we'll have a bike ready and set up for you. Booking takes
              under a minute.
            </p>

            <ol className="mt-8 space-y-5">
              {[
                { n: "1", title: "Fill in your ride details", body: "Bike, date, time and how long you need it." },
                { n: "2", title: "Get your reference", body: "We check the bike is free for your hours and give you a code on screen." },
                { n: "3", title: "Confirm and collect", body: "Message the shop on WhatsApp with your reference, then pick up at Kasten." },
              ].map((s) => (
                <li key={s.n} className="flex gap-4">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#e2601f] font-display text-sm font-bold text-white">
                    {s.n}
                  </span>
                  <div>
                    <p className="text-sm font-bold">{s.title}</p>
                    <p className="mt-0.5 text-sm text-[#5f6f68]">{s.body}</p>
                  </div>
                </li>
              ))}
            </ol>

            <div className="mt-8 rounded-2xl border border-[#0d1411]/10 bg-[#f5f1e8] p-5">
              <p className="text-sm font-bold">Prefer to talk to someone?</p>
              <p className="mt-1 text-xs text-[#5f6f68]">
                Call or WhatsApp the shop and we'll sort it out.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <a
                  href={SHOP.whatsapp}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#16302a] px-4 py-2 text-xs font-bold text-white"
                >
                  <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                </a>
                <a
                  href={`tel:${SHOP.phone}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#0d1411]/20 px-4 py-2 text-xs font-bold"
                >
                  0758 560 290
                </a>
              </div>
            </div>
          </div>

          <BookingForm />
        </div>
      </section>

      {/* ── Visit ────────────────────────────────────────────────────────── */}
      <section id="visit" className="bg-[#f5f1e8] py-24">
        <div className="mx-auto max-w-[1180px] px-6">
          <div className="max-w-2xl">
            <p className={EYEBROW}>Visit us</p>
            <h2 className={`${H2} mt-4`}>Find us at Kasten</h2>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: MapPin,
                label: "Location",
                lines: ["Kasten, Egerton University", "Njoro, Nakuru County"],
              },
              { icon: Clock, label: "Hours", lines: ["Open 24 hours, every day", "Rentals and sales at the Kasten shop."] },
              { icon: Users, label: "Instagram", lines: ["@swift_pedals", "Follow the rides"] },
              {
                icon: MessageCircle,
                label: "Call & WhatsApp",
                lines: ["0758 560 290", "0739 221 698"],
              },
            ].map(({ icon: Icon, label, lines }) => (
              <div key={label} className="rounded-[18px] border border-[#0d1411]/10 bg-white p-5">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-[#e2601f]/10 text-[#e2601f]">
                  <Icon className="h-4.5 w-4.5" />
                </span>
                <p className="mt-3 text-xs font-bold uppercase tracking-[0.12em] text-[#5f6f68]">{label}</p>
                {lines.map((l) => (
                  <p key={l} className="mt-1 text-sm leading-snug">
                    {l}
                  </p>
                ))}
              </div>
            ))}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-[18px] bg-[#16302a] p-6 text-[#f5f1e8]">
            <div>
              <p className="font-display text-xl font-bold uppercase">Kasten, Egerton University</p>
              <p className="mt-1 text-sm text-[#f5f1e8]/70">
                Two minutes from the main campus gate in Njoro. Open the map for turn-by-turn
                directions.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <a
                href={SHOP.maps}
                className="inline-flex items-center gap-2 rounded-full bg-[#e2601f] px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-[#c44e13]"
              >
                <MapPin className="h-4 w-4" /> Open in Google Maps
              </a>
              <a
                href={SHOP.instagram}
                className="inline-flex items-center gap-2 rounded-full border border-white/30 px-5 py-3 text-sm font-bold transition-colors hover:bg-white/10"
              >
                Follow @swift_pedals
              </a>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
