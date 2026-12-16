import { db } from "./server/_core/db.ts";
import { bikes, bookingRequests, users } from "./drizzle/schema.ts";
import { eq } from "drizzle-orm";

const [owner] = await db.select().from(users).limit(1);
if (!owner) { console.log("no owner"); process.exit(0); }
const fleet = await db.select().from(bikes).where(eq(bikes.ownerId, owner.id));
console.log("owner", owner.email, "bikes", fleet.length);

const existing = await db.select().from(bookingRequests);
if (existing.length > 0) { console.log("already", existing.length, "requests"); process.exit(0); }

const avail = fleet.filter(b => b.status === "available");
const pick = (i) => avail[i % avail.length];
const now = Date.now();
const H = 3600_000;

const rows = [
  { b: pick(0), name: "Brian Kimani", phone: "+254712345678", start: now + 2*H, hours: 2, rate: "hourly", notes: "Two helmets please" },
  { b: pick(1), name: "Faith Wanjiru", phone: "+254723456789", start: now + 26*H, hours: 8, rate: "daily", notes: null },
  { b: pick(2), name: "Kevin Otieno", phone: "+254734567890", start: now + 50*H, hours: 3, rate: "hourly", notes: "Coming with a friend" },
  { b: pick(3), name: "Mercy Chebet", phone: "+254745678901", start: now + 74*H, hours: 48, rate: "daily", notes: null },
];

const alphabet = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const ref = () => "SP-" + Array.from({length:8}, () => alphabet[Math.floor(Math.random()*alphabet.length)]).join("");

for (const r of rows) {
  const startAt = new Date(r.start);
  const endAt = new Date(r.start + r.hours*H);
  const amount = r.rate === "daily"
    ? Math.max(1, Math.ceil(r.hours/24)) * r.b.dailyRate
    : Math.max(1, r.hours) * r.b.hourlyRate;
  await db.insert(bookingRequests).values({
    ownerId: owner.id, bikeId: r.b.id, reference: ref(),
    riderName: r.name, riderPhone: r.phone,
    startAt, endAt, rateType: r.rate, amount, status: "pending", notes: r.notes,
  });
  console.log("seeded", r.name, r.b.name, amount);
}
process.exit(0);
