// Matching engine — given an open therapist slot, who could realistically
// fill it? Travel time gating, parent availability, expiring authorization
// urgency, and lower-travel preferences when multiple are eligible.

import type {
  Address,
  Appointment,
  Child,
  MakeupCandidate,
  Therapist,
} from "./models";
import { estimateDrive, fromSchool } from "./commute";
import { recoverableMissedSessions } from "./revenue";
import { bucketRoomThisMonth, daysUntilMonthEnd } from "./auth";

export interface SlotContext {
  slot: Appointment; // open_slot appointment
  therapist: Therapist;
  // appointments for this therapist sorted by start time, all statuses
  therapistDay: Appointment[];
}

// Returns the address the therapist will be at right before the slot
// starts — either the prior appointment's address or the school base.
export function priorLocationForSlot(ctx: SlotContext): {
  address: Address;
  source: "previous_appointment" | "school";
  previousEnd?: Date;
} {
  const slotStart = new Date(ctx.slot.start);
  const prior = ctx.therapistDay
    .filter(
      (a) =>
        a.id !== ctx.slot.id &&
        new Date(a.end) <= slotStart &&
        (a.status === "scheduled" ||
          a.status === "completed" ||
          a.status === "filled_makeup"),
    )
    .sort((a, b) => new Date(b.end).getTime() - new Date(a.end).getTime())[0];

  if (prior) {
    return {
      address: prior.address,
      source: "previous_appointment",
      previousEnd: new Date(prior.end),
    };
  }
  return { address: ctx.therapist.startAddress, source: "school" };
}

function childMatchesDiscipline(child: Child, ctx: SlotContext): boolean {
  return child.disciplinesAuthorized.includes(ctx.therapist.discipline);
}

function childAddressForSlot(child: Child): Address {
  if (child.preferredLocation === "home") return child.homeAddress;
  if (child.preferredLocation === "other" && child.otherAddress) return child.otherAddress;
  // "school" — we treat it as the school base, which is also the slot if at school
  return {
    label: "Includ(Ed) School",
    street: "4761 Cass Street",
    city: "San Diego",
    state: "CA",
    zip: "92109",
    lat: 32.8014,
    lng: -117.2575,
    neighborhood: "Pacific Beach",
  };
}

function childIsAvailable(child: Child, start: Date, end: Date): boolean {
  const day = start.getDay();
  const startMin = start.getHours() * 60 + start.getMinutes();
  const endMin = end.getHours() * 60 + end.getMinutes();
  return child.parentAvailability.some(
    (w) => w.dayOfWeek === day && w.startMinutes <= startMin && w.endMinutes >= endMin,
  );
}

export interface RankedCandidate extends MakeupCandidate {
  childAddress: Address;
  arrivalSlackMinutes: number; // negative means they can't make it
  missedSessionCount: number; // unrecovered cancellations this auth period
  missedSessionHours: number; // total hours of those missed sessions
}

export function rankCandidates(
  ctx: SlotContext,
  children: Child[],
  now: Date = new Date(),
): RankedCandidate[] {
  const slotStart = new Date(ctx.slot.start);
  const slotEnd = new Date(ctx.slot.end);
  const buffer = ctx.therapist.bufferMinutes;
  const prior = priorLocationForSlot(ctx);

  // Index of unrecovered missed sessions by childId for makeup-need boost.
  // Track both count and hours so we can label candidates with the actual
  // available time (e.g. "1.5h available") rather than just session count.
  const missedByChild = new Map<string, { count: number; hours: number }>();
  for (const a of recoverableMissedSessions()) {
    if (!a.childId) continue;
    if (a.discipline !== ctx.therapist.discipline) continue;
    const hrs = (new Date(a.end).getTime() - new Date(a.start).getTime()) / 3_600_000;
    const cur = missedByChild.get(a.childId) ?? { count: 0, hours: 0 };
    missedByChild.set(a.childId, { count: cur.count + 1, hours: cur.hours + hrs });
  }

  const candidates: RankedCandidate[] = [];

  for (const child of children) {
    const warnings: string[] = [];
    if (!childMatchesDiscipline(child, ctx)) continue;

    const childAddr = childAddressForSlot(child);
    const drive = estimateDrive(prior.address, childAddr, slotStart);

    // Travel feasibility: previous-end + buffer + drive must be <= slotStart
    const requiredReadyTime = new Date(slotStart.getTime() - buffer * 60_000);
    const departureLatest = new Date(requiredReadyTime.getTime() - drive.minutes * 60_000);
    const departureSource = prior.previousEnd ?? slotStart; // if from school, assume they can leave any time
    const slackMinutes = Math.round(
      (departureLatest.getTime() - departureSource.getTime()) / 60_000,
    );

    const reachable =
      prior.source === "school"
        ? true
        : slackMinutes >= 0;

    if (!reachable) {
      // Hard exclude — do not suggest if therapist literally can't make it.
      continue;
    }
    if (slackMinutes >= 0 && slackMinutes < 5 && prior.source === "previous_appointment") {
      warnings.push(`Tight: only ${slackMinutes} min slack after prior session`);
    }
    if (drive.minutes > 25) {
      warnings.push(`Long drive (${drive.minutes} min) — confirm with therapist`);
    }
    if (drive.trafficBand === "heavy") {
      warnings.push("Heavy traffic window — leave a buffer");
    }

    const withinAvailability = childIsAvailable(child, slotStart, slotEnd);
    if (!withinAvailability) {
      warnings.push("Outside parent's stated availability — needs confirmation");
    }

    const dEnd = daysUntilMonthEnd(now);
    const missed = missedByChild.get(child.id) ?? { count: 0, hours: 0 };
    const bucketRoom = bucketRoomThisMonth(child, ctx.therapist.discipline, now);
    const allotted = child.monthlyAuthHours[ctx.therapist.discipline] ?? 0;

    let reason: string;
    if (missed.hours > 0) {
      reason = `${missed.hours.toFixed(1)}h available from missed sessions · ${dEnd}d to month end`;
    } else if (bucketRoom > 0 && dEnd <= 10) {
      reason = `${bucketRoom.toFixed(1)}h of ${allotted}h bucket left · ${dEnd}d to month end`;
    } else if (bucketRoom > 0) {
      reason = `${bucketRoom.toFixed(1)}h of ${allotted}h bucket available`;
    } else {
      reason = "Monthly bucket already booked";
    }

    // Hard-skip if there's literally no room in this child's bucket
    // (unless they're owed a makeup — in which case the cancellation freed
    // a slot and there IS room, by construction in revenue.ts).
    if (bucketRoom <= 0 && missed.count === 0) continue;

    // Scoring (higher = better)
    //  - missed-session debt (the strongest signal — they're owed a makeup)
    //  - month-end urgency
    //  - lower travel
    //  - availability match
    let score = 0;
    if (missed.count > 0) score += 70 + missed.count * 10;
    if (dEnd <= 7 && bucketRoom > 0) score += 60;
    else if (dEnd <= 14 && bucketRoom > 0) score += 40;
    else if (bucketRoom > 0) score += 10;
    score += Math.max(0, 30 - drive.minutes); // closer = better
    if (withinAvailability) score += 25;
    if (prior.source === "previous_appointment" && slackMinutes >= 10) score += 10;

    candidates.push({
      childId: child.id,
      childAddress: childAddr,
      reason,
      score,
      driveMinutes: drive.minutes,
      driveMiles: drive.miles,
      withinAvailability,
      warnings,
      arrivalSlackMinutes: slackMinutes,
      missedSessionCount: missed.count,
      missedSessionHours: missed.hours,
    });
  }

  // Prefer lower-travel when scores tie.
  return candidates
    .sort((a, b) => b.score - a.score || a.driveMinutes - b.driveMinutes)
    .slice(0, 8);
}

export interface CommuteInsight {
  fromAddress: Address;
  fromSource: "previous_appointment" | "school";
  toAddress: Address;
  minutes: number;
  miles: number;
  band: "light" | "moderate" | "heavy";
  feasible: boolean;
  slackMinutes: number;
}

// Given a therapist's day and an appointment (existing or hypothetical),
// describe the commute leg leading into it.
export function commuteLegFor(
  appointment: Appointment,
  therapist: Therapist,
  therapistDay: Appointment[],
): CommuteInsight {
  const start = new Date(appointment.start);
  const prior = priorLocationForSlot({ slot: appointment, therapist, therapistDay });
  const drive = (() => {
    if (prior.source === "school") return fromSchool(appointment.address, start);
    return estimateDrive(prior.address, appointment.address, start);
  })();

  const buffer = therapist.bufferMinutes;
  const requiredReadyTime = new Date(start.getTime() - buffer * 60_000);
  const departureLatest = new Date(requiredReadyTime.getTime() - drive.minutes * 60_000);
  const departureSource = prior.previousEnd ?? start;
  const slack =
    prior.source === "school"
      ? 9999
      : Math.round((departureLatest.getTime() - departureSource.getTime()) / 60_000);

  return {
    fromAddress: prior.address,
    fromSource: prior.source,
    toAddress: appointment.address,
    minutes: drive.minutes,
    miles: drive.miles,
    band: drive.trafficBand,
    feasible: slack >= 0,
    slackMinutes: slack,
  };
}
