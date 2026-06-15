// Demo Mode seed — populates the in-memory DB so the CEO walkthrough
// feels alive: dense weekly schedules (realistic utilization), real
// open marketplace slots (only when the therapist is actually
// available), in-flight SMS recovery, expiring authorizations.
//
// Key invariants:
//   - "open_slot" ALWAYS means the therapist is actually free and bookable
//   - therapist-out cancellations DO NOT create open_slots (therapist is unavailable)
//   - family cancellations free the therapist's hour → create an open_slot
//   - intentional availability blocks add additional open_slots
//   - schedule density targets 75-90% utilization vs 28h weekly target

import { ADDRESSES } from "./addresses";
import { SCHOOL_ADDRESS } from "./commute";
import {
  DEFAULT_BILLING_TYPES,
  DEFAULT_RATES,
  DEFAULT_SMART_BLAST_SETTINGS,
  type Appointment,
  type AppointmentStatus,
  type BillingType,
  type CancellationReason,
  type FamilyBilling,
  type Child,
  type Discipline,
  type LostRevenueEvent,
  type RecoveredRevenueEvent,
  type SmartBlast,
  type SmsThread,
  type Therapist,
} from "./models";
import type { Snapshot } from "./db";

// Deterministic RNG so the demo is reproducible across reloads.
function mulberry32(seed: number) {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function isoAt(dateStr: string, hours: number, minutes = 0): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d, hours, minutes, 0, 0);
  return dt.toISOString();
}
function addDays(dateStr: string, n: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + n);
  return dt.toISOString().slice(0, 10);
}
function dayOfWeek(dateStr: string): number {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d).getDay();
}

let _id = 1;
const id = (prefix: string) => `${prefix}_${(_id++).toString(36)}`;

function buildTherapists(): Therapist[] {
  const team: Omit<Therapist, "id" | "startAddress" | "avatarHue" | "bufferMinutes" | "weeklyTargetHours">[] = [
    { name: "Aislinn McKeown", credentials: "MS, OTR/L", title: "Clinical Coordinator & Occupational Therapist", discipline: "OT" },
    { name: "Gaby Ritter", credentials: "MT-BC", title: "Music Therapist", discipline: "MT" },
    { name: "Savannah Ricciardulli", credentials: "M.S. CFY-SLP", title: "Speech Language Pathologist", discipline: "SLP" },
    { name: "Lauren Tasse", credentials: "MA, CCC-SLP", title: "Speech Language Pathologist", discipline: "SLP" },
    { name: "Kelly Penny", credentials: "MA, CCC-SLP", title: "Bilingual Speech Language Pathologist", discipline: "SLP", bilingual: true },
    { name: "Amy Kilby", credentials: "MA, CCC-SLP", title: "Speech Language Pathologist", discipline: "SLP" },
    { name: "Sarah Isdaner", credentials: "PT, DPT", title: "Physical Therapist", discipline: "PT" },
    { name: "Caitlin R. Dotson", credentials: "MT-BC", title: "Music Therapist", discipline: "MT" },
    { name: "Samantha Belanger", credentials: "MS, OTR/L", title: "Occupational Therapist", discipline: "OT" },
    { name: "Rebecca Aricheta", credentials: "MS, OTR/L", title: "Occupational Therapist", discipline: "OT" },
    { name: "Sarah Moskowitz", credentials: "OTD, OTR/L", title: "Occupational Therapist", discipline: "OT" },
  ];

  return team.map((t, i) => ({
    id: `th_${i + 1}`,
    name: t.name,
    credentials: t.credentials,
    title: t.title,
    discipline: t.discipline,
    bilingual: t.bilingual,
    startAddress: SCHOOL_ADDRESS,
    bufferMinutes: 15,
    weeklyTargetHours: 28,
    avatarHue: (i * 53) % 360,
  }));
}

function buildChildren(_today: string): Child[] {
  type Spec = {
    first: string;
    last: string;
    age: number;
    parent: string;
    phone: string;
    addrKey: keyof typeof ADDRESSES;
    pref: "school" | "home" | "other";
    // Per-discipline monthly allocation (hours per calendar month).
    // Default per discipline = 5h. Some kids have more (10) or fewer disciplines.
    auth: Partial<Record<Discipline, number>>;
    travelNotes?: string;
    otherKey?: keyof typeof ADDRESSES;
  };

  const specs: Spec[] = [
    { first: "Mateo",   last: "Alvarez",   age: 4, parent: "Sofia Alvarez",     phone: "(619) 555-0114", addrKey: "PB_DIAMOND",           pref: "school", auth: { SLP: 5, OT: 5 } },
    { first: "Lily",    last: "Chen",      age: 6, parent: "Anna Chen",         phone: "(858) 555-0182", addrKey: "LJ_FAY",               pref: "home",   auth: { OT: 10 }, travelNotes: "Park on Eads side; gate code at front" },
    { first: "Noah",    last: "Williams",  age: 5, parent: "Jessica Williams",  phone: "(619) 555-0143", addrKey: "PB_OPAL",              pref: "school", auth: { SLP: 5 } },
    { first: "Aria",    last: "Patel",     age: 3, parent: "Priya Patel",       phone: "(858) 555-0119", addrKey: "CARMEL_VALLEY",        pref: "home",   auth: { MT: 5, SLP: 5 }, travelNotes: "Naps 12–2pm" },
    { first: "Eli",     last: "Rosenberg", age: 7, parent: "Daniel Rosenberg",  phone: "(619) 555-0166", addrKey: "NORTH_PARK_30TH",      pref: "home",   auth: { OT: 5, PT: 5 } },
    { first: "Sienna",  last: "Garcia",    age: 4, parent: "Mariana Garcia",    phone: "(619) 555-0177", addrKey: "PL_CATALINA",          pref: "school", auth: { SLP: 5 } },
    { first: "Owen",    last: "Thompson",  age: 8, parent: "Rachel Thompson",   phone: "(858) 555-0148", addrKey: "LJ_NAUTILUS",          pref: "school", auth: { PT: 10, OT: 5 } },
    { first: "Maya",    last: "Kim",       age: 5, parent: "Helen Kim",         phone: "(619) 555-0192", addrKey: "PB_BAYARD",            pref: "home",   auth: { MT: 2 }, travelNotes: "Dog in front yard — text on arrival" },
    { first: "Jack",    last: "Murphy",    age: 6, parent: "Megan Murphy",      phone: "(619) 555-0125", addrKey: "MB_MISSION_BLVD",      pref: "school", auth: { SLP: 5, OT: 5 } },
    { first: "Zoe",     last: "Nguyen",    age: 4, parent: "Kim Nguyen",        phone: "(858) 555-0157", addrKey: "CLAIREMONT_BALBOA",    pref: "home",   auth: { OT: 5 } },
    { first: "Theo",    last: "Brooks",    age: 3, parent: "Lauren Brooks",     phone: "(619) 555-0138", addrKey: "MISSION_VALLEY_FRIARS",pref: "home",   auth: { SLP: 5, MT: 5 } },
    { first: "Isla",    last: "Romero",    age: 7, parent: "Carolina Romero",   phone: "(619) 555-0162", addrKey: "HILLCREST_FOURTH",     pref: "other",  otherKey: "PL_SUNSET_CLIFFS", auth: { PT: 10 }, travelNotes: "Grandma's house Tues/Thurs" },
    { first: "Henry",   last: "Park",      age: 5, parent: "Grace Park",        phone: "(619) 555-0107", addrKey: "PB_DIAMOND",           pref: "school", auth: { SLP: 5 } },
    { first: "Nora",    last: "Schultz",   age: 6, parent: "Hannah Schultz",    phone: "(858) 555-0173", addrKey: "DEL_MAR_CAMINO",       pref: "home",   auth: { OT: 5, MT: 5 }, travelNotes: "Limited parking — use guest spots" },
    { first: "Diego",   last: "Hernandez", age: 4, parent: "Ana Hernandez",     phone: "(619) 555-0194", addrKey: "CLAIREMONT_BURGENER",  pref: "school", auth: { SLP: 5 } },
    { first: "Ruby",    last: "Foster",    age: 8, parent: "Jenna Foster",      phone: "(760) 555-0145", addrKey: "ENCINITAS_K",          pref: "home",   auth: { OT: 5, PT: 5 }, travelNotes: "Wednesdays only — long drive" },

    // --- Additional roster (procedural, realistic) — needed so 11 therapists
    // hit realistic 75%+ utilization. Mix of 5h/mo defaults and a few 10h.
    { first: "Liam",     last: "Bennett",   age: 5, parent: "Erin Bennett",     phone: "(619) 555-0211", addrKey: "PB_BAYARD",            pref: "school", auth: { OT: 5, SLP: 5 } },
    { first: "Ava",      last: "Cohen",     age: 4, parent: "Rachel Cohen",     phone: "(858) 555-0223", addrKey: "LJ_NAUTILUS",          pref: "school", auth: { SLP: 5 } },
    { first: "Mason",    last: "Diaz",      age: 6, parent: "Veronica Diaz",    phone: "(619) 555-0234", addrKey: "PL_CATALINA",          pref: "home",   auth: { OT: 5 } },
    { first: "Charlotte",last: "Edwards",   age: 7, parent: "Lindsey Edwards",  phone: "(858) 555-0245", addrKey: "CARMEL_VALLEY",        pref: "school", auth: { PT: 5, OT: 5 } },
    { first: "Ethan",    last: "Flores",    age: 3, parent: "Maria Flores",     phone: "(619) 555-0256", addrKey: "PB_OPAL",              pref: "school", auth: { SLP: 5, MT: 5 } },
    { first: "Mia",      last: "Gupta",     age: 5, parent: "Anjali Gupta",     phone: "(858) 555-0267", addrKey: "DEL_MAR_CAMINO",       pref: "home",   auth: { OT: 10 } },
    { first: "Lucas",    last: "Hayes",     age: 4, parent: "Sarah Hayes",      phone: "(619) 555-0278", addrKey: "NORTH_PARK_30TH",      pref: "school", auth: { SLP: 5 } },
    { first: "Amelia",   last: "Iyer",      age: 6, parent: "Divya Iyer",       phone: "(858) 555-0289", addrKey: "LJ_FAY",               pref: "school", auth: { OT: 5, PT: 5 } },
    { first: "Logan",    last: "Jackson",   age: 8, parent: "Tasha Jackson",    phone: "(619) 555-0290", addrKey: "HILLCREST_FOURTH",     pref: "home",   auth: { PT: 5 } },
    { first: "Harper",   last: "Klein",     age: 4, parent: "Rebecca Klein",    phone: "(858) 555-0301", addrKey: "MISSION_VALLEY_FRIARS",pref: "home",   auth: { SLP: 5 } },
    { first: "Benjamin", last: "Lopez",     age: 5, parent: "Mia Lopez",        phone: "(619) 555-0312", addrKey: "CLAIREMONT_BURGENER",  pref: "school", auth: { OT: 5, SLP: 5 } },
    { first: "Evelyn",   last: "Morales",   age: 7, parent: "Camila Morales",   phone: "(619) 555-0323", addrKey: "MB_MISSION_BLVD",      pref: "school", auth: { MT: 5 } },
    { first: "Carter",   last: "O'Brien",   age: 3, parent: "Erin O'Brien",     phone: "(858) 555-0334", addrKey: "PB_DIAMOND",           pref: "home",   auth: { SLP: 5, OT: 5 } },
    { first: "Sophia",   last: "Patel",     age: 6, parent: "Neha Patel",       phone: "(619) 555-0345", addrKey: "ENCINITAS_K",          pref: "home",   auth: { OT: 5 } },
    { first: "Wyatt",    last: "Reyes",     age: 5, parent: "Daniela Reyes",    phone: "(619) 555-0356", addrKey: "PL_SUNSET_CLIFFS",     pref: "school", auth: { SLP: 5, PT: 5 } },
    { first: "Aurora",   last: "Stein",     age: 4, parent: "Beth Stein",       phone: "(858) 555-0367", addrKey: "CLAIREMONT_BALBOA",    pref: "home",   auth: { OT: 5 } },
    { first: "Daniel",   last: "Tan",       age: 7, parent: "Mei Tan",          phone: "(619) 555-0378", addrKey: "PB_OPAL",              pref: "school", auth: { SLP: 10 } },
    { first: "Hazel",    last: "Underwood", age: 4, parent: "Kate Underwood",   phone: "(619) 555-0389", addrKey: "MB_MISSION_BLVD",      pref: "school", auth: { OT: 5, MT: 5 } },
    { first: "Sebastian",last: "Vargas",    age: 6, parent: "Lucia Vargas",     phone: "(858) 555-0390", addrKey: "LJ_NAUTILUS",          pref: "school", auth: { PT: 5 } },
    { first: "Penelope", last: "Walsh",     age: 5, parent: "Bridget Walsh",    phone: "(619) 555-0401", addrKey: "HILLCREST_FOURTH",     pref: "home",   auth: { SLP: 5 } },
    { first: "Jaxon",    last: "Xu",        age: 3, parent: "Lin Xu",           phone: "(858) 555-0412", addrKey: "CARMEL_VALLEY",        pref: "home",   auth: { SLP: 5, OT: 5 } },
    { first: "Stella",   last: "Yates",     age: 7, parent: "Holly Yates",      phone: "(858) 555-0423", addrKey: "DEL_MAR_CAMINO",       pref: "school", auth: { OT: 5 } },
    { first: "Oliver",   last: "Zane",      age: 6, parent: "Whitney Zane",     phone: "(619) 555-0434", addrKey: "NORTH_PARK_30TH",      pref: "school", auth: { SLP: 5, OT: 5 } },
    { first: "Hannah",   last: "Bryant",    age: 4, parent: "Olivia Bryant",    phone: "(619) 555-0445", addrKey: "PL_CATALINA",          pref: "home",   auth: { MT: 5, SLP: 5 } },
    { first: "Caleb",    last: "Cassidy",   age: 5, parent: "Brooke Cassidy",   phone: "(858) 555-0456", addrKey: "LJ_FAY",               pref: "school", auth: { OT: 10, PT: 5 } },
  ];

  return specs.map((s, i) => {
    const availability = (() => {
      const windows = [];
      windows.push({ dayOfWeek: 1, startMinutes: 14 * 60, endMinutes: 19 * 60 });
      windows.push({ dayOfWeek: 2, startMinutes: 14 * 60, endMinutes: 19 * 60 });
      windows.push({ dayOfWeek: 3, startMinutes: 14 * 60, endMinutes: 19 * 60 });
      windows.push({ dayOfWeek: 4, startMinutes: 14 * 60, endMinutes: 19 * 60 });
      windows.push({ dayOfWeek: 5, startMinutes: 13 * 60, endMinutes: 17 * 60 });
      if (i % 3 === 0) windows.push({ dayOfWeek: 6, startMinutes: 9 * 60, endMinutes: 12 * 60 });
      if (i % 4 === 0) {
        windows.push({ dayOfWeek: 1, startMinutes: 9 * 60, endMinutes: 12 * 60 });
        windows.push({ dayOfWeek: 3, startMinutes: 9 * 60, endMinutes: 12 * 60 });
      }
      return windows;
    })();

    const disciplines = Object.keys(s.auth) as Discipline[];

    return {
      id: `ch_${i + 1}`,
      firstName: s.first,
      lastName: s.last,
      ageYears: s.age,
      parentName: s.parent,
      parentPhone: s.phone,
      homeAddress: ADDRESSES[s.addrKey],
      preferredLocation: s.pref,
      otherAddress: s.otherKey ? ADDRESSES[s.otherKey] : undefined,
      parentAvailability: availability,
      travelNotes: s.travelNotes,
      monthlyAuthHours: s.auth,
      disciplinesAuthorized: disciplines,
    } satisfies Child;
  });
}

// Picks a session duration — only whole hours or 30-min increments.
// No 45-min sessions: keeps hour math clean (no 0.75h, 1.25h values).
function pickDuration(disc: Discipline, rand: () => number): number {
  const opts: Record<Discipline, number[]> = {
    OT:  [60, 60, 60, 30],
    PT:  [60, 60, 60, 30],
    SLP: [30, 30, 60, 60],
    MT:  [30, 30, 60],
    ABA: [60, 60, 90, 90],
  };
  const choices = opts[disc] ?? [45];
  return choices[Math.floor(rand() * choices.length)];
}

function childAddressFor(child: Child): { type: "school" | "home" | "other"; addr: typeof SCHOOL_ADDRESS } {
  if (child.preferredLocation === "home") return { type: "home", addr: child.homeAddress };
  if (child.preferredLocation === "other" && child.otherAddress) {
    return { type: "other", addr: child.otherAddress };
  }
  return { type: "school", addr: SCHOOL_ADDRESS };
}

// Build dense weekly schedules so utilization lands at 75-90%.
function buildAppointments(
  today: string,
  therapists: Therapist[],
  children: Child[],
): { appointments: Appointment[]; smsThreads: SmsThread[]; recovered: RecoveredRevenueEvent[] } {
  const appts: Appointment[] = [];
  const recovered: RecoveredRevenueEvent[] = [];
  const smsThreads: SmsThread[] = [];

  // Monday-anchored week of `today`. Generate ±2 weeks so calendar nav has data.
  const weekday = dayOfWeek(today);
  const monday = addDays(today, weekday === 0 ? -6 : 1 - weekday);
  const todayTs = new Date(today + "T12:00:00").getTime();

  // Week offsets: -2,-1,0,+1,+2 relative to current week
  const WEEK_OFFSETS = [-2, -1, 0, 1, 2];

  const rand = mulberry32(2026_05_21);

  // Bucket tracker — hours already scheduled for each (childId, discipline)
  // during the current month. Honors the monthly auth cap.
  const usedHours = new Map<string, number>();
  const usedKey = (childId: string, d: Discipline) => `${childId}::${d}`;

  function hasRoom(child: Child, d: Discipline, addingHours: number): boolean {
    const cap = child.monthlyAuthHours[d] ?? 0;
    const used = usedHours.get(usedKey(child.id, d)) ?? 0;
    return used + addingHours <= cap + 0.01;
  }
  function consume(child: Child, d: Discipline, hours: number) {
    const k = usedKey(child.id, d);
    usedHours.set(k, (usedHours.get(k) ?? 0) + hours);
  }

  for (let tIdx = 0; tIdx < therapists.length; tIdx++) {
    const therapist = therapists[tIdx];
    const fullPool = children.filter((c) => c.disciplinesAuthorized.includes(therapist.discipline));
    if (fullPool.length === 0) continue;

    // Generate the same daily pattern across all weeks.
    // Use a separate cursor per therapist so the child rotation stays consistent.
    let cursor = tIdx;

    for (const weekOff of WEEK_OFFSETS) {
      const weekMonday = addDays(monday, weekOff * 7);

    for (let dayOffset = 0; dayOffset < 5; dayOffset++) {
      const date = addDays(weekMonday, dayOffset);
      let cur = 9 * 60;
      const endOfDay = 17 * 60 + 30;

      let sessionsToday = 0;
      const maxSessions = 6;

      while (cur < endOfDay && sessionsToday < maxSessions) {
        const dur = pickDuration(therapist.discipline, rand);
        const hoursThisSession = dur / 60;
        if (cur + dur > endOfDay) break;

        // For non-current weeks, skip bucket-room check (recurring pattern).
        // For current week only, enforce bucket math.
        let chosen: Child | null = null;
        if (weekOff === 0) {
          for (let tries = 0; tries < fullPool.length; tries++) {
            const candidate = fullPool[(cursor + tries) % fullPool.length];
            if (hasRoom(candidate, therapist.discipline, hoursThisSession)) {
              chosen = candidate;
              cursor = (cursor + tries + 1) % fullPool.length;
              break;
            }
          }
        } else {
          // Other weeks: simple rotation, no bucket check
          chosen = fullPool[cursor % fullPool.length];
          cursor = (cursor + 1) % fullPool.length;
        }
        if (!chosen) break;

        const startStr = isoAt(date, Math.floor(cur / 60), cur % 60);
        const endDt = new Date(startStr);
        endDt.setMinutes(endDt.getMinutes() + dur);

        const { type: locationType, addr: address } = childAddressFor(chosen);
        const startTs = new Date(startStr).getTime();
        // Past weeks = completed, current week = time-based, future weeks = scheduled
        const status: AppointmentStatus =
          weekOff < 0 ? "completed"
          : weekOff > 0 ? "scheduled"
          : startTs < todayTs ? "completed" : "scheduled";

        appts.push({
          id: id("ap"),
          childId: chosen.id,
          therapistId: therapist.id,
          discipline: therapist.discipline,
          start: startStr,
          end: endDt.toISOString(),
          locationType,
          address,
          status,
        });
        if (weekOff === 0) consume(chosen, therapist.discipline, hoursThisSession);

        let advance = dur + 15;
        if (cur >= 11 * 60 && cur < 13 * 60 && sessionsToday === 2) {
          advance += 30;
        }
        cur += advance;
        sessionsToday++;
      }
    } // end dayOffset loop
    } // end weekOff loop
  } // end tIdx loop

  // ---- Layer cancellations on top of the generated week ----
  // Pull a small set of FUTURE scheduled sessions and flip them.
  const future = appts.filter((a) => a.status === "scheduled");
  // Shuffle deterministically
  const shuffled = [...future].sort((a, b) => {
    const ha = hash(a.id);
    const hb = hash(b.id);
    return ha - hb;
  });

  const familyCancelReasons: CancellationReason[] = [
    "child_sick",
    "family_travel",
    "parent_forgot",
    "school_conflict",
    "insurance_auth_delay",
  ];
  const therapistOutReasons: CancellationReason[] = ["therapist_out", "weather"];

  // ~7 family cancellations (each ALSO creates an open_slot for therapist freed time)
  const familyCancellations = shuffled.slice(0, 7);
  // ~5 therapist-out cancellations (NO open_slot — therapist unavailable)
  const therapistOuts = shuffled.slice(7, 12);

  for (const target of familyCancellations) {
    const reason = familyCancelReasons[hash(target.id) % familyCancelReasons.length];
    target.status = "cancelled_family";
    target.cancelledBy = "family";
    target.cancellationReason = reason;
    target.cancelledAt = isoAt(addDays(today, -1), 8 + (hash(target.id) % 8), 15);

    // Create a paired open_slot for the therapist's now-free time.
    // Keep same start/end/therapist; appointment has no child until filled.
    const therapist = therapists.find((t) => t.id === target.therapistId)!;
    appts.push({
      id: id("ap"),
      childId: null,
      therapistId: target.therapistId,
      discipline: target.discipline,
      start: target.start,
      end: target.end,
      locationType: "school", // freed time defaults to school base; matching swaps to child's location
      address: therapist.startAddress, // therapist is at school
      status: "open_slot",
      cancellationReason: undefined,
      notes: `Backfill: ${target.childId ? "family cancelled" : "freed time"} — therapist available`,
      replacesAppointmentId: target.id,
    });
  }

  for (const target of therapistOuts) {
    const reason = therapistOutReasons[hash(target.id) % therapistOutReasons.length];
    target.status = "cancelled_therapist";
    target.cancelledBy = "therapist";
    target.cancellationReason = reason;
    target.cancelledAt = isoAt(addDays(today, -1), 16, 30);
    // No open_slot created — therapist is unavailable for that hour
  }

  // Intentional availability blocks — each therapist gets one extra "open" hour
  // mid-week to simulate "intentionally open for makeup work".
  for (let tIdx = 0; tIdx < therapists.length; tIdx++) {
    if (tIdx % 3 === 0) continue; // not every therapist
    const therapist = therapists[tIdx];
    // Pick a future weekday at 4pm
    const future = [3, 4]; // Thu/Fri
    const dayOffset = future[tIdx % future.length];
    const date = addDays(monday, dayOffset);
    const startStr = isoAt(date, 16, 0);
    if (new Date(startStr).getTime() < todayTs) continue;
    const endDt = new Date(startStr);
    endDt.setMinutes(endDt.getMinutes() + (therapist.discipline === "SLP" || therapist.discipline === "MT" ? 30 : 45));

    // Use the therapist's last completed appointment address as the "from"
    // (approximated by school here; matching engine recomputes properly).
    appts.push({
      id: id("ap"),
      childId: null,
      therapistId: therapist.id,
      discipline: therapist.discipline,
      start: startStr,
      end: endDt.toISOString(),
      locationType: "school",
      address: therapist.startAddress,
      status: "open_slot",
      notes: "Intentionally open availability — makeup block",
    });
  }

  // ---- Recovered makeups (filled from marketplace) ----
  const recoveredSpecs: Array<{
    therapistId: string;
    childIndex: number;
    day: 0 | 1 | 2 | 3 | 4;
    hour: number;
    minute: number;
    durationMin: number;
  }> = [
    { therapistId: "th_1", childIndex: 6, day: 1, hour: 16, minute: 0, durationMin: 45 },
    { therapistId: "th_3", childIndex: 2, day: 0, hour: 15, minute: 0, durationMin: 30 },
    { therapistId: "th_7", childIndex: 4, day: 0, hour: 16, minute: 30, durationMin: 45 },
    { therapistId: "th_9", childIndex: 1, day: 0, hour: 15, minute: 30, durationMin: 45 },
    { therapistId: "th_2", childIndex: 7, day: 0, hour: 11, minute: 0, durationMin: 30 },
  ];

  for (const r of recoveredSpecs) {
    const child = children[r.childIndex];
    const therapist = therapists.find((t) => t.id === r.therapistId)!;
    const date = addDays(monday, r.day);
    const start = isoAt(date, r.hour, r.minute);
    const endDt = new Date(start);
    endDt.setMinutes(endDt.getMinutes() + r.durationMin);
    const { type: locationType, addr: address } = childAddressFor(child);
    const startTs = new Date(start).getTime();
    if (startTs > todayTs + 1_000) {
      // future "recovered" doesn't make narrative sense — skip
      continue;
    }
    const appt: Appointment = {
      id: id("ap"),
      childId: child.id,
      therapistId: therapist.id,
      discipline: therapist.discipline,
      start,
      end: endDt.toISOString(),
      locationType,
      address,
      status: "filled_makeup",
    };
    appts.push(appt);
    // Revenue amount is computed live in revenue.ts from rates — leave a
    // legacy snapshot $ but real calc reads rates. Use a reasonable est.
    recovered.push({
      id: id("rev"),
      appointmentId: appt.id,
      childId: child.id,
      therapistId: therapist.id,
      amount: 0, // not used — computeRevenue reads from rates × hours
      occurredAt: appt.start,
    });
  }

  // ---- SMS threads tied to current open_slots ----
  // Outbound bodies are PHI-free (no child name, discipline, provider name
  // or location). All details revealed behind the magic link's auth wall.
  const openSlots = appts.filter((a) => a.status === "open_slot");
  const todayDate = new Date(today + "T12:00:00");
  const relDay = (d: Date) => {
    const startOf = (x: Date) => {
      const y = new Date(x);
      y.setHours(0, 0, 0, 0);
      return y.getTime();
    };
    const diff = Math.round((startOf(d) - startOf(todayDate)) / 86_400_000);
    if (diff === 0) return "today";
    if (diff === 1) return "tomorrow";
    return d.toLocaleDateString("en-US", { weekday: "long" });
  };
  openSlots.slice(0, 3).forEach((slot, i) => {
    const targetChild = children[[6, 4, 11][i] ?? 0];
    const therapist = therapists.find((t) => t.id === slot.therapistId)!;
    const sentAt = isoAt(today, 8, 32 + i * 7);
    const when = new Date(slot.start);
    const time = when.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
    const link = `wmln.app/o/${slot.id.replace(/^ap_/, "")}`;
    const t: SmsThread = {
      id: id("sms"),
      childId: targetChild.id,
      // Internal topic (visible to coordinators) — can include identifying
      // detail since it stays inside the authenticated app. The SMS body
      // itself is PHI-free.
      topic: `Visit offer — ${therapist.name.split(" ")[0]} · ${when.toLocaleString("en-US", { weekday: "short", hour: "numeric", minute: "2-digit" })}`,
      status: i === 0 ? "accepted" : i === 1 ? "awaiting_reply" : "declined",
      lastUpdatedAt: sentAt,
      messages: [],
    };

    t.messages.push({
      id: id("msg"),
      threadId: t.id,
      direction: "outbound",
      body: `Includ(Ed): A make-up appointment is available ${relDay(when)} at ${time}.\nTap to view and claim: ${link}`,
      sentAt,
      relatedAppointmentId: slot.id,
    });
    if (i === 0) {
      t.messages.push({
        id: id("msg"),
        threadId: t.id,
        direction: "inbound",
        body: "Just claimed it. Thanks!",
        sentAt: isoAt(today, 8, 41),
        relatedAppointmentId: slot.id,
      });
      t.messages.push({
        id: id("msg"),
        threadId: t.id,
        direction: "outbound",
        body: `Includ(Ed): Confirmed. We'll send a reminder 1 hour before the visit.`,
        sentAt: isoAt(today, 8, 42),
        relatedAppointmentId: slot.id,
      });
      t.lastUpdatedAt = isoAt(today, 8, 42);
    } else if (i === 2) {
      t.messages.push({
        id: id("msg"),
        threadId: t.id,
        direction: "inbound",
        body: "Can't make it this week — out of town. Thanks though!",
        sentAt: isoAt(today, 9, 12),
        relatedAppointmentId: slot.id,
      });
      t.lastUpdatedAt = isoAt(today, 9, 12);
    }
    smsThreads.push(t);
  });

  // Family-cancellation reschedule thread
  const familyCancel = appts.find((a) => a.status === "cancelled_family");
  if (familyCancel) {
    const child = children.find((c) => c.id === familyCancel.childId);
    if (child) {
      const sentAt = isoAt(today, 7, 50);
      const t: SmsThread = {
        id: id("sms"),
        childId: child.id,
        // Internal topic only — body sent over SMS is PHI-free.
        topic: `Reschedule request — ${child.firstName} ${child.lastName[0]}.`,
        status: "awaiting_reply",
        lastUpdatedAt: sentAt,
        messages: [
          {
            id: id("msg"),
            threadId: "_",
            // Inbound from the family — they self-disclose, which is fine.
            direction: "inbound",
            body: `Hi - ${child.firstName} won't make today's visit, can we reschedule this week?`,
            sentAt: isoAt(today, 7, 48),
          },
          {
            id: id("msg"),
            threadId: "_",
            direction: "outbound",
            body: `Includ(Ed): Thanks for letting us know. We'll send make-up options shortly. Tap to view available times: wmln.app/o/r${familyCancel.id.replace(/^ap_/, "")}`,
            sentAt,
          },
        ],
      };
      t.messages.forEach((m) => (m.threadId = t.id));
      smsThreads.push(t);
    }
  }

  return { appointments: appts, smsThreads, recovered };
}

// Small deterministic hash for spreading choices
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  }
  return (h >>> 0);
}

function buildLostEvents(today: string, children: Child[]): LostRevenueEvent[] {
  const specs: Array<{
    childIdx: number;
    discipline: Discipline;
    hours: number;
    daysAgo: number;
    reason: LostRevenueEvent["reason"];
  }> = [
    { childIdx: 1, discipline: "OT", hours: 2, daysAgo: 18, reason: "auth_expired" },
    { childIdx: 7, discipline: "MT", hours: 1.5, daysAgo: 12, reason: "auth_expired" },
    { childIdx: 9, discipline: "OT", hours: 1, daysAgo: 24, reason: "no_match_found" },
    { childIdx: 15, discipline: "PT", hours: 0.75, daysAgo: 6, reason: "no_match_found" },
    { childIdx: 4, discipline: "OT", hours: 1.5, daysAgo: 28, reason: "auth_expired" },
  ];
  return specs.map((s) => ({
    id: id("lost"),
    childId: children[s.childIdx]?.id ?? children[0].id,
    discipline: s.discipline,
    hours: s.hours,
    reason: s.reason,
    occurredAt: addDays(today, -s.daysAgo) + "T15:00:00.000Z",
  }));
}

// A few seeded Smart Blasts so the dashboard tile and history feed have signal.
function buildSeededBlasts(
  today: string,
  appts: Appointment[],
  children: Child[],
  threads: SmsThread[],
): SmartBlast[] {
  const blasts: SmartBlast[] = [];

  // 1) A "live" blast — sent this morning, awaiting responses, tied to an
  //    open marketplace slot.
  const liveSlot = appts.find((a) => a.status === "open_slot");
  if (liveSlot) {
    const eligible = children
      .filter((c) => c.disciplinesAuthorized.includes(liveSlot.discipline))
      .slice(0, 6);
    blasts.push({
      id: id("blast"),
      slotId: liveSlot.id,
      therapistId: liveSlot.therapistId,
      discipline: liveSlot.discipline,
      sentAt: isoAt(today, 8, 12),
      mode: "standard",
      recipients: eligible.map((c) => ({
        childId: c.id,
        parentPhone: c.parentPhone,
        threadId: threads[0]?.id ?? "",
        status: "sent",
      })),
      status: "live",
    });
  }

  // 2) A claimed blast — already filled, history feed signal.
  const filled = appts.find((a) => a.status === "filled_makeup" && a.childId);
  if (filled && filled.childId) {
    const eligible = children
      .filter((c) => c.disciplinesAuthorized.includes(filled.discipline))
      .slice(0, 5);
    blasts.push({
      id: id("blast"),
      slotId: filled.id,
      therapistId: filled.therapistId,
      discipline: filled.discipline,
      sentAt: isoAt(addDays(today, -1), 7, 50),
      mode: "standard",
      recipients: eligible.map((c) => ({
        childId: c.id,
        parentPhone: c.parentPhone,
        threadId: "",
        status: c.id === filled.childId ? "claimed" : "missed_out",
      })),
      status: "claimed",
      claimedByChildId: filled.childId,
      claimedAt: isoAt(addDays(today, -1), 7, 58),
    });
  }

  // 3) Another claimed blast for variety
  const filledTwo = appts.filter((a) => a.status === "filled_makeup" && a.childId)[1];
  if (filledTwo && filledTwo.childId) {
    const eligible = children
      .filter((c) => c.disciplinesAuthorized.includes(filledTwo.discipline))
      .slice(0, 4);
    blasts.push({
      id: id("blast"),
      slotId: filledTwo.id,
      therapistId: filledTwo.therapistId,
      discipline: filledTwo.discipline,
      sentAt: isoAt(addDays(today, -2), 9, 5),
      mode: "last_minute",
      recipients: eligible.map((c) => ({
        childId: c.id,
        parentPhone: c.parentPhone,
        threadId: "",
        status: c.id === filledTwo.childId ? "claimed" : "missed_out",
      })),
      status: "claimed",
      claimedByChildId: filledTwo.childId,
      claimedAt: isoAt(addDays(today, -2), 9, 14),
    });
  }

  return blasts;
}

function buildBillingData(children: ReturnType<typeof buildChildren>): {
  billingTypes: BillingType[];
  familyBilling: Record<string, FamilyBilling>;
} {
  const billingTypes: BillingType[] = DEFAULT_BILLING_TYPES.map((bt) => ({
    ...bt,
    createdAt: "2026-01-01T00:00:00.000Z",
  }));

  // Distribute the three billing types across families realistically:
  // ~40% SDRC, ~35% private pay, ~25% private pay with travel
  const familyBilling: Record<string, FamilyBilling> = {};
  const btIds = ["sdrc", "private_pay", "private_pay", "private_pay_travel"];
  children.forEach((child, i) => {
    const btId = btIds[i % btIds.length];
    familyBilling[child.id] = {
      billingTypeId: btId,
      // A few families have custom negotiated rates
      ...(i % 7 === 0 ? { customRatePerHour: btId === "private_pay" ? 200 : btId === "private_pay_travel" ? 225 : undefined } : {}),
    };
  });

  return { billingTypes, familyBilling };
}

export function seedDemoData(today: string): Snapshot {
  _id = 1;
  const therapists = buildTherapists();
  const children = buildChildren(today);
  const { appointments, smsThreads, recovered } = buildAppointments(today, therapists, children);
  const lost = buildLostEvents(today, children);
  const blasts = buildSeededBlasts(today, appointments, children, smsThreads);
  const { billingTypes, familyBilling } = buildBillingData(children);
  return {
    therapists,
    children,
    appointments,
    smsThreads,
    recovered,
    lost,
    blasts,
    smartBlastSettings: { ...DEFAULT_SMART_BLAST_SETTINGS },
    rates: { ...DEFAULT_RATES },
    ratesUpdatedAt: new Date(today + "T08:00:00.000Z").toISOString(),
    billingTypes,
    familyBilling,
    generatedAt: today,
  };
}
