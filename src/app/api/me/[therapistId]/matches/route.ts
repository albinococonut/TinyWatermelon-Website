// GET /api/me/:therapistId/matches?appointmentId=...
// Returns ranked candidates for a cancelled/open-slot appointment.
// Filtered by: same discipline, available hours this month, reachable by drive.
// Includes slack-time and commute context so the provider can see at a glance
// whether they can actually make it.

import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { rankCandidates } from "@/lib/matching";

export async function GET(
  req: Request,
  { params }: { params: { therapistId: string } },
) {
  const { searchParams } = new URL(req.url);
  const appointmentId = searchParams.get("appointmentId");
  if (!appointmentId) {
    return NextResponse.json({ error: "appointmentId required" }, { status: 400 });
  }

  const db = getDb();
  const slot = db.appointments.find((a) => a.id === appointmentId);
  const therapist = db.therapists.find((t) => t.id === params.therapistId);

  if (!slot || !therapist) {
    return NextResponse.json({ candidates: [] });
  }

  const today = new Date(db.generatedAt + "T12:00:00");
  const dayAppts = db.appointments.filter(
    (a) => a.therapistId === therapist.id &&
      a.start.slice(0, 10) === slot.start.slice(0, 10),
  );

  // Find the prior appointment so we can tell the provider where the drive is from
  const slotStart = new Date(slot.start);
  const priorAppt = dayAppts
    .filter(
      (a) =>
        a.id !== slot.id &&
        new Date(a.end) <= slotStart &&
        (a.status === "scheduled" || a.status === "completed" || a.status === "filled_makeup"),
    )
    .sort((a, b) => new Date(b.end).getTime() - new Date(a.end).getTime())[0];

  const commuteFrom = priorAppt
    ? priorAppt.address.neighborhood ?? priorAppt.address.city ?? "prior session"
    : "school base";

  const candidates = rankCandidates(
    { slot, therapist, therapistDay: dayAppts },
    db.children,
    today,
  );

  return NextResponse.json({
    commuteFrom,
    candidates: candidates.map((c) => {
      const child = db.children.find((x) => x.id === c.childId)!;
      // Round hours to nearest 0.5 for clean display
      const hoursRounded = Math.round(c.missedSessionHours * 2) / 2;
      const bucketHours = Object.values(child.monthlyAuthHours)
        .reduce((s: number, h: number | undefined) => s + (h ?? 0), 0);
      const availableHours = child.disciplinesAuthorized.includes(therapist.discipline as never)
        ? (child.monthlyAuthHours[therapist.discipline as keyof typeof child.monthlyAuthHours] ?? 0)
        : 0;

      return {
        childId: c.childId,
        childName: `${child.firstName} ${child.lastName}`,
        driveMinutes: c.driveMinutes,
        driveMiles: c.driveMiles,
        // missedSessionHours — what they're owed. availableHours — total bucket.
        // Show whichever is most useful; prefer owed-makeup framing.
        displayHours: hoursRounded > 0 ? hoursRounded : Math.min(availableHours, 5),
        isOwedMakeup: c.missedSessionHours > 0,
        reason: c.reason,
        withinAvailability: c.withinAvailability,
        arrivalSlackMinutes: c.arrivalSlackMinutes,
        commuteFrom,
        warnings: c.warnings,
        score: c.score,
      };
    }),
  });
}
