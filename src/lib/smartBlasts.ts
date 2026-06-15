// Smart Blasts — mass-text eligible families when a therapy slot opens.
// First family to reply YES (or a numbered option) claims the slot;
// everyone else gets an automatic "filled" follow-up.

import { addBlast, addSmsThread, getDb, updateAppointment } from "./db";
import { rankCandidates } from "./matching";
import { slotValue } from "./revenue";
import type { Appointment, SmartBlast, SmsThread } from "./models";

let counter = 5000;
const newId = (prefix: string) => `${prefix}_${(counter++).toString(36)}`;

// Build the eligible recipient list for a slot — uses the same matching
// engine the marketplace uses, then trims to the configured max.
export function buildBlastRecipients(slot: Appointment, lastMinute: boolean) {
  const db = getDb();
  const therapist = db.therapists.find((t) => t.id === slot.therapistId);
  if (!therapist) return [];
  const day = db.appointments.filter(
    (a) =>
      a.therapistId === therapist.id &&
      a.start.slice(0, 10) === slot.start.slice(0, 10),
  );
  const today = new Date(db.generatedAt + "T12:00:00");
  const candidates = rankCandidates(
    { slot, therapist, therapistDay: day },
    db.children,
    today,
  );

  let pool = candidates;
  // In Last-Minute mode, broaden by including candidates with "Needs confirmation"
  // (outside parent's stated window). They still get the offer, just with a warning.
  if (!lastMinute) {
    pool = pool.filter((c) => c.warnings.length <= 1);
  }
  const max = db.smartBlastSettings.maxRecipientsPerBlast;
  return pool.slice(0, max);
}

// Detect Last-Minute mode based on settings + slot start time
export function isLastMinute(slot: Appointment): boolean {
  const db = getDb();
  const hoursBefore = db.smartBlastSettings.lastMinuteFillTriggerHoursBefore;
  const ms = new Date(slot.start).getTime() - Date.now();
  return ms > 0 && ms <= hoursBefore * 3_600_000;
}

// PHI-free SMS templates.
//
// HHS / OCR guidance: SMS to families about therapy appointments should
// NOT reveal the child's name, the discipline received, the provider's
// name, or anything else that establishes a treatment relationship in
// plain text. Anyone glancing at the parent's lock screen would otherwise
// learn protected health information.
//
// Our pattern: a generic invitation with the practice name (so the family
// knows what the text is about), a time, and a magic link that opens an
// authenticated portal where the actual visit details are revealed.

// Relative day label — "today" / "tomorrow" / "Friday" / "Mon Jun 3"
export function relativeDayLabel(when: Date, now: Date = new Date()): string {
  const startOfDay = (d: Date) => {
    const x = new Date(d);
    x.setHours(0, 0, 0, 0);
    return x.getTime();
  };
  const diffDays = Math.round((startOfDay(when) - startOfDay(now)) / 86_400_000);
  if (diffDays === 0) return "today";
  if (diffDays === 1) return "tomorrow";
  if (diffDays > 1 && diffDays <= 6) {
    return when.toLocaleDateString("en-US", { weekday: "long" });
  }
  if (diffDays < 0 && diffDays >= -1) return "yesterday";
  return when.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}

// Short opaque token derived from the slot id — non-PHI, looks like
// a typical magic-link URL slug in the demo.
function offerLinkFor(slot: Appointment): string {
  // In production this would be a signed, single-use token tied to the
  // family's account. For the demo, a short slug is fine.
  const short = slot.id.replace(/^ap_/, "");
  return `wmln.app/o/${short}`;
}

// Build the SMS body for the offer. PHI-free by design.
// All visit details (child, discipline, provider, address) are revealed
// only after the family taps the link and authenticates.
export function buildBlastMessage(slot: Appointment, lastMinute: boolean): string {
  const when = new Date(slot.start);
  const time = when.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  const day = relativeDayLabel(when);
  const link = offerLinkFor(slot);

  if (lastMinute) {
    return [
      `Includ(Ed): A LAST-MINUTE make-up appointment is available ${day} at ${time}.`,
      `Tap to claim: ${link}`,
    ].join("\n");
  }

  return [
    `Includ(Ed): A make-up appointment is available ${day} at ${time}.`,
    `Tap to view and claim: ${link}`,
  ].join("\n");
}

// Send a Smart Blast — creates SMS threads for each eligible recipient
// and a SmartBlast record tying them together.
export function sendBlast(slot: Appointment, options?: { lastMinute?: boolean }): SmartBlast | null {
  const db = getDb();
  if (!db.smartBlastSettings.enabled) return null;
  if (slot.status !== "open_slot") return null;

  const lastMinute = options?.lastMinute ?? isLastMinute(slot);
  const therapist = db.therapists.find((t) => t.id === slot.therapistId);
  if (!therapist) return null;

  const recipients = buildBlastRecipients(slot, lastMinute);
  if (recipients.length === 0) return null;

  const sentAt = new Date().toISOString();
  const body = buildBlastMessage(slot, lastMinute);

  const blast: SmartBlast = {
    id: newId("blast"),
    slotId: slot.id,
    therapistId: slot.therapistId,
    discipline: slot.discipline,
    sentAt,
    mode: lastMinute ? "last_minute" : "standard",
    recipients: [],
    status: "live",
  };

  for (const cand of recipients) {
    const child = db.children.find((c) => c.id === cand.childId);
    if (!child) continue;
    const thread: SmsThread = {
      id: newId("sms"),
      childId: child.id,
      topic: `Smart Family Offer: ${slot.discipline} · ${new Date(slot.start).toLocaleString("en-US", { weekday: "short", hour: "numeric", minute: "2-digit" })}`,
      status: "awaiting_reply",
      lastUpdatedAt: sentAt,
      messages: [
        {
          id: newId("msg"),
          threadId: "_",
          direction: "outbound",
          body,
          sentAt,
          relatedAppointmentId: slot.id,
        },
      ],
    };
    thread.messages.forEach((m) => (m.threadId = thread.id));
    addSmsThread(thread);

    blast.recipients.push({
      childId: child.id,
      parentPhone: child.parentPhone,
      threadId: thread.id,
      status: "sent",
    });
  }

  addBlast(blast);
  return blast;
}

// Claim a blast — first family to respond gets the slot. Idempotent: if
// the slot is already filled, returns the claim that won.
export function claimBlast(blastId: string, childId: string): {
  ok: boolean;
  reason?: string;
  blast?: SmartBlast;
} {
  const db = getDb();
  const blast = db.blasts.find((b) => b.id === blastId);
  if (!blast) return { ok: false, reason: "blast not found" };

  if (blast.status === "claimed") {
    return { ok: false, reason: "already claimed", blast };
  }

  const recipient = blast.recipients.find((r) => r.childId === childId);
  if (!recipient) return { ok: false, reason: "not on recipient list" };

  const slot = db.appointments.find((a) => a.id === blast.slotId);
  if (!slot || slot.status !== "open_slot") return { ok: false, reason: "slot no longer open" };

  // Claim it.
  const claimedAt = new Date().toISOString();
  blast.status = "claimed";
  blast.claimedByChildId = childId;
  blast.claimedAt = claimedAt;
  recipient.status = "claimed";

  // If the slot was a backfill for an original cancellation, mark the
  // original as recovered too so it leaves the makeup-needs pool.
  if (slot.replacesAppointmentId) {
    const original = db.appointments.find((a) => a.id === slot.replacesAppointmentId);
    if (original) original.filledByAppointmentId = slot.id;
  }

  updateAppointment(slot.id, {
    childId,
    status: "filled_makeup",
    notes: "Filled via Smart Blast",
  });

  // Append confirmation to the winner's thread + "filled" notification to all others.
  const winnerThread = db.smsThreads.find((t) => t.id === recipient.threadId);
  const claimingChild = db.children.find((c) => c.id === childId);
  if (winnerThread && claimingChild) {
    winnerThread.messages.push({
      id: newId("msg"),
      threadId: winnerThread.id,
      direction: "inbound",
      body: "YES",
      sentAt: claimedAt,
    });
    // No child name or discipline in the outbound — PHI-free.
    void claimingChild;
    winnerThread.messages.push({
      id: newId("msg"),
      threadId: winnerThread.id,
      direction: "outbound",
      body: `Includ(Ed): Confirmed! We'll send a reminder 1 hour before the visit.`,
      sentAt: claimedAt,
    });
    winnerThread.status = "accepted";
    winnerThread.lastUpdatedAt = claimedAt;
  }

  for (const r of blast.recipients) {
    if (r.childId === childId) continue;
    r.status = "missed_out";
    const t = db.smsThreads.find((x) => x.id === r.threadId);
    if (t) {
      t.messages.push({
        id: newId("msg"),
        threadId: t.id,
        direction: "outbound",
        body: "Includ(Ed): Thanks! This opening was just claimed. We'll send the next one as soon as it opens up.",
        sentAt: claimedAt,
      });
      t.status = "resolved";
      t.lastUpdatedAt = claimedAt;
    }
  }

  // Track recovered revenue (snapshot in case rates change later).
  const filled = db.appointments.find((a) => a.id === slot.id)!;
  db.recovered.push({
    id: newId("rev"),
    appointmentId: slot.id,
    childId,
    therapistId: slot.therapistId,
    amount: Math.round(slotValue(filled)),
    occurredAt: claimedAt,
  });

  return { ok: true, blast };
}

export interface BlastStats {
  sentToday: number;
  recoveredToday: number;
  recoveredAllTime: number;
  successRatePct: number;
  revenueRecoveredAllTime: number;
}

export function blastStats(): BlastStats {
  const db = getDb();
  const today = new Date(db.generatedAt + "T00:00:00").toISOString().slice(0, 10);
  const sentToday = db.blasts.filter((b) => b.sentAt.slice(0, 10) === today).length;
  const recoveredToday = db.blasts.filter(
    (b) => b.status === "claimed" && (b.claimedAt ?? b.sentAt).slice(0, 10) === today,
  ).length;
  const claimed = db.blasts.filter((b) => b.status === "claimed");
  const recoveredAllTime = claimed.length;
  const successRatePct = db.blasts.length === 0
    ? 0
    : Math.round((recoveredAllTime / db.blasts.length) * 100);
  const revenueRecoveredAllTime = claimed.reduce((s, b) => {
    const appt = db.appointments.find((a) => a.id === b.slotId);
    return s + (appt ? slotValue(appt) : 0);
  }, 0);
  return {
    sentToday,
    recoveredToday,
    recoveredAllTime,
    successRatePct,
    revenueRecoveredAllTime,
  };
}

