// Dashboard calculations — derived live from the in-memory DB.

import { getDb } from "./db";
import { totalRemainingThisMonth } from "./auth";

export interface DashboardMetrics {
  todayDate: string;
  openSlotsCount: number;
  awaitingReplyCount: number;
  recoveredThisWeek: { count: number; revenue: number };
  utilizationPct: number; // therapy-team utilization vs target
  cancellationsThisWeek: { family: number; therapist: number };
  expiringHoursAlertCount: number; // # of kids with auth expiring <30d and hours remaining
  hoursAtRisk: number; // sum of unused hours that will expire <30d
  upcomingThisWeek: number;
  completedThisWeek: number;
}

function inSameWeek(dateA: Date, dateB: Date): boolean {
  // Monday-anchored week
  const monday = (d: Date) => {
    const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const day = x.getDay();
    x.setDate(x.getDate() - (day === 0 ? 6 : day - 1));
    return x.getTime();
  };
  const wA = monday(dateA);
  const wB = monday(dateB);
  return wA === wB;
}

export function computeDashboardMetrics(): DashboardMetrics {
  const db = getDb();
  const today = new Date(db.generatedAt + "T12:00:00");

  const thisWeek = db.appointments.filter((a) =>
    inSameWeek(new Date(a.start), today),
  );

  const openSlots = db.appointments.filter((a) => a.status === "open_slot");
  const awaiting = db.smsThreads.filter((t) => t.status === "awaiting_reply");

  const recovered = db.recovered.filter((r) =>
    inSameWeek(new Date(r.occurredAt), today),
  );

  const cancFamily = thisWeek.filter((a) => a.status === "cancelled_family").length;
  // Only real therapist cancellations — intentional open availability is NOT a cancellation
  const cancTher = thisWeek.filter((a) => a.status === "cancelled_therapist").length;

  // Utilization: completed + scheduled + filled_makeup hours vs target (28h * #therapists)
  const sumHours = (statuses: string[]) =>
    thisWeek
      .filter((a) => statuses.includes(a.status))
      .reduce(
        (sum, a) =>
          sum + (new Date(a.end).getTime() - new Date(a.start).getTime()) / 3_600_000,
        0,
      );

  const billableHours = sumHours(["scheduled", "completed", "filled_makeup"]);
  const targetHours = db.therapists.reduce((s, t) => s + t.weeklyTargetHours, 0);
  const utilizationPct = Math.round((billableHours / targetHours) * 100);

  // Hours at risk = remaining bucket capacity that will reset at month end.
  // Surfaces children whose monthly auth hasn't been used and is about to
  // be wiped — those hours can still be delivered if we act now.
  const expiringKids = db.children.filter((c) => totalRemainingThisMonth(c, today) > 0);
  const hoursAtRisk = expiringKids.reduce((s, c) => s + totalRemainingThisMonth(c, today), 0);

  const upcoming = thisWeek.filter(
    (a) => a.status === "scheduled" && new Date(a.start).getTime() >= today.getTime(),
  ).length;
  const completed = thisWeek.filter(
    (a) => a.status === "completed" || a.status === "filled_makeup",
  ).length;

  return {
    todayDate: db.generatedAt,
    openSlotsCount: openSlots.length,
    awaitingReplyCount: awaiting.length,
    recoveredThisWeek: {
      count: recovered.length,
      revenue: recovered.reduce((s, r) => s + r.amount, 0),
    },
    utilizationPct,
    cancellationsThisWeek: { family: cancFamily, therapist: cancTher },
    expiringHoursAlertCount: expiringKids.length,
    hoursAtRisk,
    upcomingThisWeek: upcoming,
    completedThisWeek: completed,
  };
}

export interface TherapistUtilization {
  therapistId: string;
  scheduledHours: number;
  completedHours: number;
  targetHours: number;
  pct: number;
}

export function computeTherapistUtilization(): TherapistUtilization[] {
  const db = getDb();
  const today = new Date(db.generatedAt + "T12:00:00");
  return db.therapists.map((t) => {
    const week = db.appointments.filter(
      (a) =>
        a.therapistId === t.id &&
        inSameWeek(new Date(a.start), today) &&
        (a.status === "scheduled" || a.status === "completed" || a.status === "filled_makeup"),
    );
    const hours = (filterFn: (s: string) => boolean) =>
      week
        .filter((a) => filterFn(a.status))
        .reduce(
          (s, a) =>
            s + (new Date(a.end).getTime() - new Date(a.start).getTime()) / 3_600_000,
          0,
        );
    const scheduled = +hours((s) => s === "scheduled").toFixed(1);
    const completed = +hours((s) => s === "completed" || s === "filled_makeup").toFixed(1);
    const total = scheduled + completed;
    return {
      therapistId: t.id,
      scheduledHours: scheduled,
      completedHours: completed,
      targetHours: t.weeklyTargetHours,
      pct: Math.round((total / t.weeklyTargetHours) * 100),
    };
  });
}
