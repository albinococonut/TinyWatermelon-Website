// Authorization bucket math.
//
// Each child has a per-discipline monthly allocation (e.g., 5h OT, 5h SLP).
// Hours reset at the start of each calendar month. Anything not delivered
// by the last day of the month is permanently lost.
//
// All consumers (revenue, matching, dashboard) read bucket state through
// these helpers — single source of truth.

import { getDb } from "./db";
import type { Child, Discipline } from "./models";

export function currentMonthBounds(today: Date = new Date()): {
  start: Date;
  end: Date;
} {
  const start = new Date(today.getFullYear(), today.getMonth(), 1, 0, 0, 0);
  const end = new Date(today.getFullYear(), today.getMonth() + 1, 0, 23, 59, 59);
  return { start, end };
}

export function daysUntilMonthEnd(today: Date = new Date()): number {
  // "Days remaining" — counts whole days from today's date inclusive
  // to the last day of the month inclusive (May 21 → May 31 = 11).
  const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  return Math.max(0, lastDay - today.getDate() + 1);
}

// Hours already delivered this month for a child × discipline.
// "Delivered" = completed sessions + filled_makeups.
export function hoursDeliveredThisMonth(
  childId: string,
  discipline: Discipline,
  today: Date = new Date(),
): number {
  const db = getDb();
  const { start, end } = currentMonthBounds(today);
  return db.appointments
    .filter(
      (a) =>
        a.childId === childId &&
        a.discipline === discipline &&
        (a.status === "completed" || a.status === "filled_makeup") &&
        new Date(a.start) >= start &&
        new Date(a.start) <= end,
    )
    .reduce(
      (s, a) =>
        s + (new Date(a.end).getTime() - new Date(a.start).getTime()) / 3_600_000,
      0,
    );
}

// Hours scheduled (future, not yet delivered) this month.
export function hoursScheduledThisMonth(
  childId: string,
  discipline: Discipline,
  today: Date = new Date(),
): number {
  const db = getDb();
  const { start, end } = currentMonthBounds(today);
  return db.appointments
    .filter(
      (a) =>
        a.childId === childId &&
        a.discipline === discipline &&
        a.status === "scheduled" &&
        new Date(a.start) >= start &&
        new Date(a.start) <= end,
    )
    .reduce(
      (s, a) =>
        s + (new Date(a.end).getTime() - new Date(a.start).getTime()) / 3_600_000,
      0,
    );
}

// Room left in the monthly bucket for a NEW session — accounting for
// what's already delivered AND what's already on the books.
export function bucketRoomThisMonth(
  child: Child,
  discipline: Discipline,
  today: Date = new Date(),
): number {
  const allotted = child.monthlyAuthHours[discipline] ?? 0;
  const delivered = hoursDeliveredThisMonth(child.id, discipline, today);
  const scheduled = hoursScheduledThisMonth(child.id, discipline, today);
  return Math.max(0, allotted - delivered - scheduled);
}

// "Remaining hours" across all disciplines — for dashboard summary cards.
export function totalRemainingThisMonth(
  child: Child,
  today: Date = new Date(),
): number {
  return (child.disciplinesAuthorized).reduce(
    (s, d) => s + bucketRoomThisMonth(child, d, today),
    0,
  );
}

// "Allotted total this month" across all disciplines.
export function totalAllottedThisMonth(child: Child): number {
  return child.disciplinesAuthorized.reduce(
    (s, d) => s + (child.monthlyAuthHours[d] ?? 0),
    0,
  );
}

export interface BucketBreakdown {
  discipline: Discipline;
  allotted: number;
  delivered: number;
  scheduled: number;
  remaining: number;
}

export function bucketBreakdown(
  child: Child,
  today: Date = new Date(),
): BucketBreakdown[] {
  return child.disciplinesAuthorized.map((d) => {
    const allotted = child.monthlyAuthHours[d] ?? 0;
    const delivered = hoursDeliveredThisMonth(child.id, d, today);
    const scheduled = hoursScheduledThisMonth(child.id, d, today);
    const remaining = Math.max(0, allotted - delivered - scheduled);
    return { discipline: d, allotted, delivered, scheduled, remaining };
  });
}
