import { NextResponse } from "next/server";
import { getDb, updateAppointment } from "@/lib/db";
import type { Appointment } from "@/lib/models";

type ActionKind =
  | "complete"
  | "running_late"
  | "no_show"
  | "cancel"
  | "availability_off"
  | "availability_on";

export async function POST(
  req: Request,
  { params }: { params: { therapistId: string } },
) {
  const body = (await req.json().catch(() => ({}))) as {
    appointmentId?: string;
    kind?: ActionKind;
  };
  const db = getDb();
  const therapist = db.therapists.find((t) => t.id === params.therapistId);
  if (!therapist) {
    return NextResponse.json({ error: "therapist not found" }, { status: 404 });
  }

  // Availability toggle — flips the rest of today's scheduled sessions
  // into open_slot ("therapist out") so the marketplace picks them up.
  if (body.kind === "availability_off") {
    const today = db.generatedAt;
    let count = 0;
    for (const a of db.appointments) {
      if (
        a.therapistId === therapist.id &&
        a.start.slice(0, 10) === today &&
        a.status === "scheduled"
      ) {
        a.status = "open_slot";
        a.cancelledBy = "therapist";
        a.cancellationReason = "therapist_out";
        a.cancelledAt = new Date().toISOString();
        a.notes = "Marked unavailable from mobile";
        a.childId = null;
        count++;
      }
    }
    return NextResponse.json({ ok: true, openedSlots: count });
  }

  if (!body.appointmentId || !body.kind) {
    return NextResponse.json({ error: "appointmentId + kind required" }, { status: 400 });
  }

  const appt = db.appointments.find((a) => a.id === body.appointmentId);
  if (!appt || appt.therapistId !== therapist.id) {
    return NextResponse.json({ error: "appointment not found" }, { status: 404 });
  }

  const patch: Partial<Appointment> = {};
  switch (body.kind) {
    case "complete":
      patch.status = "completed";
      break;
    case "running_late":
      patch.notes = "Provider running late";
      break;
    case "no_show":
      patch.status = "cancelled_family";
      patch.cancellationReason = "parent_forgot";
      patch.cancelledBy = "family";
      patch.cancelledAt = new Date().toISOString();
      patch.notes = "No show — flagged from mobile";
      break;
    case "cancel":
      patch.status = "open_slot";
      patch.cancelledBy = "therapist";
      patch.cancellationReason = "therapist_out";
      patch.cancelledAt = new Date().toISOString();
      patch.childId = null;
      break;
  }
  updateAppointment(appt.id, patch);
  return NextResponse.json({ ok: true });
}
