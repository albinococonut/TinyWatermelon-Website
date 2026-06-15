import { NextResponse } from "next/server";
import {
  addRecovered,
  addSmsThread,
  getDb,
  updateAppointment,
} from "@/lib/db";
import { slotValue } from "@/lib/revenue";
import { relativeDayLabel } from "@/lib/smartBlasts";
import type { SmsThread } from "@/lib/models";

let counter = 1000;
const id = (prefix: string) => `${prefix}_live_${(counter++).toString(36)}`;

export async function POST(
  req: Request,
  { params }: { params: { slotId: string; action: string } },
) {
  const { slotId, action } = params;
  const body = (await req.json().catch(() => ({}))) as { childId?: string };
  if (!body.childId) {
    return NextResponse.json({ error: "childId required" }, { status: 400 });
  }

  const db = getDb();
  const slot = db.appointments.find((a) => a.id === slotId);
  if (!slot || slot.status !== "open_slot") {
    return NextResponse.json({ error: "slot not open" }, { status: 409 });
  }
  const child = db.children.find((c) => c.id === body.childId);
  const therapist = db.therapists.find((t) => t.id === slot.therapistId);
  if (!child || !therapist) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }

  if (action === "dispatch") {
    const now = new Date().toISOString();
    const when = new Date(slot.start);
    const day = relativeDayLabel(when);
    const time = when.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
    const link = `wmln.app/o/${slot.id.replace(/^ap_/, "")}`;
    const thread: SmsThread = {
      id: id("sms"),
      childId: child.id,
      // Topic is internal-only (visible to coordinators in the Messages
      // view) so it can include identifying detail. The SMS body itself
      // is PHI-free.
      topic: `Visit offer — ${when.toLocaleString("en-US", { weekday: "short", hour: "numeric", minute: "2-digit" })}`,
      status: "awaiting_reply",
      lastUpdatedAt: now,
      messages: [
        {
          id: id("msg"),
          threadId: "_",
          direction: "outbound",
          body: `Includ(Ed): A make-up appointment is available ${day} at ${time}.\nTap to view and claim: ${link}`,
          sentAt: now,
          relatedAppointmentId: slot.id,
        },
      ],
    };
    thread.messages.forEach((m) => (m.threadId = thread.id));
    addSmsThread(thread);
    return NextResponse.json({ ok: true, threadId: thread.id });
  }

  if (action === "fill") {
    // Fill the slot — assign the child, mark as filled_makeup, log revenue.
    // Mark the original missed session as recovered so it leaves Pool A.
    let replaces: string | undefined;
    if (slot.replacesAppointmentId) {
      const original = db.appointments.find((a) => a.id === slot.replacesAppointmentId);
      if (original) {
        original.filledByAppointmentId = slot.id;
        replaces = original.id;
      }
    }
    updateAppointment(slotId, {
      childId: child.id,
      status: "filled_makeup",
      notes: `Filled from marketplace`,
      replacesAppointmentId: replaces ?? slot.replacesAppointmentId,
    });

    // Snapshot revenue at time of recovery using the live rates.
    const filled = db.appointments.find((a) => a.id === slot.id)!;
    addRecovered({
      id: id("rev"),
      appointmentId: slot.id,
      childId: child.id,
      therapistId: therapist.id,
      amount: Math.round(slotValue(filled)),
      occurredAt: new Date().toISOString(),
    });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "unknown action" }, { status: 400 });
}
