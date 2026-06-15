// In-memory singleton "database". Same shape as a Prisma client would
// surface — `db.children.findMany()` etc. Easy to replace later.

import { seedDemoData } from "./seed";
import type {
  Appointment,
  BillingType,
  Child,
  FamilyBilling,
  LostRevenueEvent,
  RateMap,
  RecoveredRevenueEvent,
  SmartBlast,
  SmartBlastSettings,
  SmsThread,
  Therapist,
} from "./models";
import { DEFAULT_RATES, DEFAULT_BILLING_TYPES } from "./models";

export interface Snapshot {
  therapists: Therapist[];
  children: Child[];
  appointments: Appointment[];
  smsThreads: SmsThread[];
  recovered: RecoveredRevenueEvent[];
  lost: LostRevenueEvent[];
  blasts: SmartBlast[];
  smartBlastSettings: SmartBlastSettings;
  rates: RateMap;
  ratesUpdatedAt: string;
  billingTypes: BillingType[];
  familyBilling: Record<string, FamilyBilling>; // childId → billing
  generatedAt: string; // ISO date the demo was generated for
}

// We want a stable "today" so the demo is reproducible AND always looks
// alive — never landing on a weekend where every appointment is in the past.
// Default: Tuesday of the current calendar week. That way there are always
// ~3 future weekdays for cancellations / openings / recovery actions to
// populate the dashboard and queue with meaningful data.
function tuesdayOfCurrentWeek(): string {
  const d = new Date();
  const dow = d.getDay(); // 0=Sun ... 6=Sat
  const daysFromMonday = dow === 0 ? -6 : 1 - dow; // move to Monday
  d.setDate(d.getDate() + daysFromMonday + 1); // +1 → Tuesday
  return d.toISOString().slice(0, 10);
}
const DEMO_TODAY = process.env.DEMO_TODAY ?? tuesdayOfCurrentWeek();

declare global {
  // eslint-disable-next-line no-var
  var __WATERMELON_DB__: Snapshot | undefined;
}

function init(): Snapshot {
  return seedDemoData(DEMO_TODAY);
}

export function getDb(): Snapshot {
  if (!globalThis.__WATERMELON_DB__) {
    globalThis.__WATERMELON_DB__ = init();
  }
  return globalThis.__WATERMELON_DB__;
}

export function resetDb(): Snapshot {
  globalThis.__WATERMELON_DB__ = init();
  return globalThis.__WATERMELON_DB__;
}

// Mutators — kept narrow so swap-to-Prisma is a search-and-replace.
export function updateAppointment(id: string, patch: Partial<Appointment>): Appointment | null {
  const db = getDb();
  const idx = db.appointments.findIndex((a) => a.id === id);
  if (idx < 0) return null;
  db.appointments[idx] = { ...db.appointments[idx], ...patch };
  return db.appointments[idx];
}

export function addAppointment(appt: Appointment) {
  const db = getDb();
  db.appointments.push(appt);
  return appt;
}

export function addRecovered(event: RecoveredRevenueEvent) {
  getDb().recovered.push(event);
  return event;
}

export function addSmsThread(thread: SmsThread) {
  getDb().smsThreads.push(thread);
  return thread;
}

export function appendSms(threadId: string, message: SmsThread["messages"][number]) {
  const t = getDb().smsThreads.find((x) => x.id === threadId);
  if (!t) return null;
  t.messages.push(message);
  t.lastUpdatedAt = message.sentAt;
  return t;
}

export function updateRates(patch: Partial<RateMap>): RateMap {
  const db = getDb();
  db.rates = { ...db.rates, ...patch };
  db.ratesUpdatedAt = new Date().toISOString();
  return db.rates;
}

export function getRates(): RateMap {
  return getDb().rates;
}

export function addBlast(blast: SmartBlast) {
  getDb().blasts.push(blast);
  return blast;
}

export function updateSmartBlastSettings(patch: Partial<SmartBlastSettings>): SmartBlastSettings {
  const db = getDb();
  db.smartBlastSettings = { ...db.smartBlastSettings, ...patch };
  return db.smartBlastSettings;
}
