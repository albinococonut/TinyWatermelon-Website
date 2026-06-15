// Revenue model — Option B (auth-month scope).
//
// Therapy hours missed during an auth period can only be made up
// during that same period. Once the period closes, those hours are
// permanently lost.
//
// Four metrics:
//   1. Recoverable Opportunity  — ALL still-recoverable missed hours in the
//                                  current auth period × GP$/hr. The broad
//                                  pool of unrecovered cancellations whose
//                                  child auth hasn't yet expired.
//   2. Open Slots Ready to Fill — Immediately bookable marketplace slots.
//                                  A subset of #1 that has a therapist on
//                                  the other side ready right now.
//   3. At Risk This Week        — Subset of #1 whose authorization expires
//                                  within ~10 days. Time-pressure metric.
//   4. Permanently Lost (30d)   — Hours that already expired or couldn't
//                                  be matched in prior periods.

import { getDb } from "./db";
import { bucketRoomThisMonth, currentMonthBounds, daysUntilMonthEnd } from "./auth";
import type { Appointment, Discipline, RateMap } from "./models";

function hoursOf(a: Appointment): number {
  return (new Date(a.end).getTime() - new Date(a.start).getTime()) / 3_600_000;
}
function valueOf(a: Appointment, rates: RateMap): number {
  const rate = rates[a.discipline] ?? 0;
  return hoursOf(a) * rate;
}

function mondayOf(d: Date): number {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const day = x.getDay();
  x.setDate(x.getDate() - (day === 0 ? 6 : day - 1));
  return x.getTime();
}
function inSameWeek(a: Date, b: Date): boolean {
  return mondayOf(a) === mondayOf(b);
}

// Pool A — missed sessions still recoverable in the current calendar month.
// "Recoverable" means: cancelled this month, no replacement booked yet,
// and the child still has bucket room in this discipline to receive a makeup.
// Used by revenue math AND by the matching engine for candidate ranking.
export function recoverableMissedSessions(): Appointment[] {
  const db = getDb();
  const today = new Date(db.generatedAt + "T12:00:00");
  const { start, end } = currentMonthBounds(today);

  return db.appointments.filter((a) => {
    const at = new Date(a.start);
    if (at < start || at > end) return false;

    if (a.filledByAppointmentId) return false;

    if (a.status !== "cancelled_family" && a.status !== "cancelled_therapist") {
      return false;
    }

    if (a.childId) {
      const child = db.children.find((c) => c.id === a.childId);
      if (!child) return false;
      // Bucket must have room to absorb a makeup. Add the cancelled session
      // back into "room" since the cancellation freed an already-scheduled hour.
      const room = bucketRoomThisMonth(child, a.discipline, today) + hoursOf(a);
      if (room < hoursOf(a)) return false;
    }
    return true;
  });
}

// Children with at least one unrecovered missed session this month.
// All children share the same deadline: end of the current calendar month.
export function childrenNeedingMakeup(): Array<{
  childId: string;
  missedAppointments: Appointment[];
  totalHours: number;
  totalValue: number;
  daysUntilMonthEnd: number;
}> {
  const db = getDb();
  const today = new Date(db.generatedAt + "T12:00:00");
  const missed = recoverableMissedSessions();
  const byChild = new Map<string, Appointment[]>();
  for (const a of missed) {
    if (!a.childId) continue;
    const arr = byChild.get(a.childId) ?? [];
    arr.push(a);
    byChild.set(a.childId, arr);
  }
  const dEnd = daysUntilMonthEnd(today);
  const out: ReturnType<typeof childrenNeedingMakeup> = [];
  for (const [childId, appts] of byChild) {
    const child = db.children.find((c) => c.id === childId);
    if (!child) continue;
    const totalHours = appts.reduce((s, a) => s + hoursOf(a), 0);
    const totalValue = appts.reduce((s, a) => s + valueOf(a, db.rates), 0);
    out.push({
      childId,
      missedAppointments: appts,
      totalHours,
      totalValue,
      daysUntilMonthEnd: dEnd,
    });
  }
  // Sort by hours owed (most behind first), then by name implicitly.
  out.sort((a, b) => b.totalHours - a.totalHours);
  return out;
}

export interface RevenueSnapshot {
  // 1. Recoverable Opportunity — all still-recoverable missed hours
  recoverableOpportunity: number;
  recoverableHours: number;
  recoverableSessionCount: number;
  recoverableChildCount: number;

  // 2. Open Slots Ready to Fill — bookable marketplace right now
  openSlotsValue: number;
  openSlotsCount: number;
  openSlotsHours: number;

  // 3. At Risk This Month — recoverable subset expiring soon
  atRiskValue: number;
  atRiskHours: number;
  atRiskSessionCount: number;

  // 4. Permanently Lost (prior periods, last 30 days)
  permanentlyLostValue: number;
  permanentlyLostHours: number;

  // Already filled this week
  recoveredThisWeekValue: number;
  recoveredThisWeekCount: number;

  // All-time recovered
  recoveredAllTimeValue: number;

  ratesUpdatedAt: string;
  rates: RateMap;
}

export function computeRevenue(): RevenueSnapshot {
  const db = getDb();
  const today = new Date(db.generatedAt + "T12:00:00");
  const rates = db.rates;

  // Pool A: recoverable missed sessions in the current auth period
  const missed = recoverableMissedSessions();
  const recoverableOpportunity = missed.reduce((s, a) => s + valueOf(a, rates), 0);
  const recoverableHours = missed.reduce((s, a) => s + hoursOf(a), 0);
  const recoverableSessionCount = missed.length;
  const recoverableChildCount = new Set(missed.map((a) => a.childId).filter(Boolean)).size;

  // Pool B: open marketplace slots (therapist genuinely available)
  const openSlots = db.appointments.filter((a) => a.status === "open_slot");
  const openSlotsValue = openSlots.reduce((s, a) => s + valueOf(a, rates), 0);
  const openSlotsHours = openSlots.reduce((s, a) => s + hoursOf(a), 0);

  // At Risk: missed sessions when month end is within 14 days. Every child
  // shares the same calendar-month deadline, so this is a binary cutoff.
  // (Subset of recoverableOpportunity, not double-counted.)
  const dEnd = daysUntilMonthEnd(today);
  const atRiskAppts = dEnd <= 14 ? missed : [];
  const atRiskHours = atRiskAppts.reduce((s, a) => s + hoursOf(a), 0);
  const atRiskValue = atRiskAppts.reduce((s, a) => s + valueOf(a, rates), 0);

  // Recovered this week
  const filledThisWeek = db.appointments.filter(
    (a) => a.status === "filled_makeup" && inSameWeek(new Date(a.start), today),
  );
  const recoveredThisWeekValue = filledThisWeek.reduce((s, a) => s + valueOf(a, rates), 0);

  // Permanently lost — auth-expired or no-match events in last 30 days
  const thirtyAgo = today.getTime() - 30 * 86_400_000;
  const lostRecent = db.lost.filter((e) => new Date(e.occurredAt).getTime() >= thirtyAgo);
  const permanentlyLostValue = lostRecent.reduce(
    (s, e) => s + e.hours * (rates[e.discipline] ?? 0),
    0,
  );
  const permanentlyLostHours = lostRecent.reduce((s, e) => s + e.hours, 0);

  const recoveredAllTimeValue = db.appointments
    .filter((a) => a.status === "filled_makeup")
    .reduce((s, a) => s + valueOf(a, rates), 0);

  return {
    recoverableOpportunity,
    recoverableHours,
    recoverableSessionCount,
    recoverableChildCount,
    openSlotsValue,
    openSlotsCount: openSlots.length,
    openSlotsHours,
    atRiskValue,
    atRiskHours,
    atRiskSessionCount: atRiskAppts.length,
    permanentlyLostValue,
    permanentlyLostHours,
    recoveredThisWeekValue,
    recoveredThisWeekCount: filledThisWeek.length,
    recoveredAllTimeValue,
    ratesUpdatedAt: db.ratesUpdatedAt,
    rates,
  };
}

// Per-slot value — used in marketplace cards & one-tap fill API.
export function slotValue(a: Appointment): number {
  return valueOf(a, getDb().rates);
}
