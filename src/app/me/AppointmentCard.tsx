"use client";

import { useState, useTransition, useEffect } from "react";
import { useRouter } from "next/navigation";
import { fmtTime, fmtCurrency } from "@/lib/format";

interface ApptView {
  id: string;
  start: string;
  end: string;
  status: string;
  discipline: string;
  addressLabel: string;
  addressNeighborhood: string;
  addressStreet: string;
  childName: string;
  childPhone?: string;
  notes?: string;
  value: number;
}

interface MatchCandidate {
  childId: string;
  childName: string;
  driveMinutes: number;
  driveMiles: number;
  displayHours: number;
  isOwedMakeup: boolean;
  reason: string;
  withinAvailability: boolean;
  arrivalSlackMinutes: number;
  commuteFrom: string;
  warnings: string[];
  score: number;
}

const PILL: Record<string, { label: string; cls: string }> = {
  scheduled:           { label: "Scheduled",    cls: "bg-seed-100 text-seed-700" },
  completed:           { label: "Complete ✓",   cls: "bg-rind-100 text-rind-800" },
  filled_makeup:       { label: "Recovered ✓",  cls: "bg-rind-100 text-rind-800" },
  cancelled_family:    { label: "Family cxl",   cls: "bg-amber-50 text-amber-800" },
  cancelled_therapist: { label: "Provider cxl", cls: "bg-amber-50 text-amber-800" },
  open_slot:           { label: "Open · queue",  cls: "bg-melon-50 text-melon-700" },
};

type CancelStep = "idle" | "who" | "loading" | "matches" | "done";

// ─── Animated text-sending overlay ──────────────────────────────────────────
function TextingAnimation({
  recipients,
  slotStart,
  onDone,
}: {
  recipients: MatchCandidate[];
  slotStart: string;
  onDone: () => void;
}) {
  const [visibleCount, setVisibleCount] = useState(0);
  const [finished, setFinished] = useState(false);

  const time = new Date(slotStart).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  const day = (() => {
    const d = new Date(slotStart);
    const now = new Date();
    const diff = Math.round((new Date(d.toDateString()).getTime() - new Date(now.toDateString()).getTime()) / 86_400_000);
    if (diff === 0) return "today";
    if (diff === 1) return "tomorrow";
    return d.toLocaleDateString("en-US", { weekday: "long" });
  })();
  const msgBody = `Includ(Ed): A make-up appointment is available ${day} at ${time}.\nTap to view and claim: wmln.app/o/…`;

  useEffect(() => {
    if (visibleCount < recipients.length) {
      const t = setTimeout(() => setVisibleCount((v) => v + 1), 520);
      return () => clearTimeout(t);
    } else {
      const t = setTimeout(() => setFinished(true), 600);
      return () => clearTimeout(t);
    }
  }, [visibleCount, recipients.length]);

  return (
    <div className="rounded-2xl border border-seed-200 bg-white p-4">
      <div className="mb-3 text-[15px] font-semibold uppercase tracking-wider text-seed-500">
        {finished ? `✓ All ${recipients.length} families texted` : "Sending…"}
      </div>
      <ul className="space-y-3">
        {recipients.slice(0, visibleCount).map((r, i) => (
          <li
            key={r.childId}
            className="animate-fade-in rounded-xl border border-seed-200 bg-seed-50 p-3"
            style={{ animationDelay: `${i * 60}ms` }}
          >
            <div className="mb-1.5 flex items-center gap-2 text-[13px] font-semibold text-seed-700">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-rind-500 text-[11px] text-white">✓</span>
              Text sent to {r.childName.split(" ")[0]}'s family
            </div>
            {/* Mini SMS bubble */}
            <div className="rounded-2xl rounded-bl-md bg-seed-900 px-3 py-2 text-[13px] leading-snug text-white whitespace-pre-line">
              {msgBody}
            </div>
            <div className="mt-1 text-[11px] text-seed-400">
              {new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })} · PHI-free
            </div>
          </li>
        ))}

        {/* Pending placeholders */}
        {recipients.slice(visibleCount).map((r) => (
          <li key={r.childId} className="rounded-xl border border-dashed border-seed-200 p-3 opacity-30">
            <div className="text-[13px] font-semibold text-seed-500">
              Sending to {r.childName.split(" ")[0]}'s family…
            </div>
          </li>
        ))}
      </ul>

      {finished && (
        <div className="mt-4 space-y-2">
          <div className="rounded-xl bg-rind-50 px-4 py-3 text-center text-[15px] font-semibold text-rind-700">
            First family to reply YES gets the slot. Others get an automatic "already filled" follow-up.
          </div>
          <button
            onClick={onDone}
            className="w-full rounded-xl bg-seed-100 px-4 py-2.5 text-[15px] font-medium text-seed-700 hover:bg-seed-200"
          >
            Done
          </button>
        </div>
      )}
    </div>
  );
}

// ─── Single-family text animation ────────────────────────────────────────────
function SingleTextAnimation({
  candidate,
  slotStart,
  onDone,
}: {
  candidate: MatchCandidate;
  slotStart: string;
  onDone: () => void;
}) {
  const [sent, setSent] = useState(false);
  const time = new Date(slotStart).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  const day = (() => {
    const d = new Date(slotStart);
    const diff = Math.round((new Date(d.toDateString()).getTime() - new Date(new Date().toDateString()).getTime()) / 86_400_000);
    return diff === 0 ? "today" : diff === 1 ? "tomorrow" : d.toLocaleDateString("en-US", { weekday: "long" });
  })();
  const msg = `Includ(Ed): A make-up appointment is available ${day} at ${time}.\nTap to view and claim: wmln.app/o/…`;

  useEffect(() => {
    const t = setTimeout(() => setSent(true), 400);
    return () => clearTimeout(t);
  }, []);

  return (
    <div className="rounded-2xl border border-seed-200 bg-white p-4 space-y-3">
      <div className="text-[15px] font-semibold text-seed-900">
        {sent ? `✓ Text sent to ${candidate.childName.split(" ")[0]}'s family` : "Sending…"}
      </div>
      {sent && (
        <>
          <div className="rounded-2xl rounded-bl-md bg-seed-900 px-3 py-2.5 text-[13.5px] leading-snug text-white whitespace-pre-line">
            {msg}
          </div>
          <div className="text-[11.5px] text-seed-400">PHI-free · first reply gets the slot</div>
          <button onClick={onDone} className="w-full rounded-xl bg-seed-100 px-4 py-2.5 text-[15px] font-medium text-seed-700 hover:bg-seed-200">
            Done
          </button>
        </>
      )}
    </div>
  );
}

// ─── Fill confirmation ────────────────────────────────────────────────────────
function FillConfirm({
  candidate,
  slotId,
  onConfirmed,
  onCancel,
}: {
  candidate: MatchCandidate;
  slotId: string;
  onConfirmed: (name: string) => void;
  onCancel: () => void;
}) {
  const [pending, start] = useTransition();

  function confirm() {
    start(async () => {
      const res = await fetch(`/api/marketplace/${slotId}/fill`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ childId: candidate.childId }),
      });
      if (res.ok) onConfirmed(candidate.childName);
    });
  }

  const hoursLabel = candidate.displayHours === 0.5 ? "½ hr"
    : candidate.displayHours === 1 ? "1 hr"
    : `${candidate.displayHours} hrs`;

  return (
    <div className="rounded-2xl border-2 border-melon-200 bg-melon-50/60 p-4 space-y-3">
      <div className="text-[16px] font-semibold text-seed-900">
        Confirm this slot goes to {candidate.childName}?
      </div>
      <div className="rounded-xl bg-white px-3 py-2.5 space-y-1 text-[14px]">
        <div className="flex justify-between">
          <span className="text-seed-600">Family</span>
          <span className="font-semibold text-seed-900">{candidate.childName}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-seed-600">Available this month</span>
          <span className="font-semibold text-seed-900">{hoursLabel}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-seed-600">Drive from {candidate.commuteFrom}</span>
          <span className="font-semibold text-seed-900">{candidate.driveMinutes} min</span>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={onCancel}
          className="rounded-xl bg-white px-3 py-3 text-[16px] font-medium text-seed-700 ring-1 ring-seed-200"
        >
          Cancel
        </button>
        <button
          onClick={confirm}
          disabled={pending}
          className="rounded-xl bg-melon-500 px-3 py-3 text-[16px] font-semibold text-white shadow-lift disabled:opacity-50"
        >
          {pending ? "Confirming…" : "Confirm"}
        </button>
      </div>
    </div>
  );
}

// ─── Main card ────────────────────────────────────────────────────────────────
export function AppointmentCard({
  therapistId,
  appointment: a,
}: {
  therapistId: string;
  appointment: ApptView;
}) {
  const [expanded, setExpanded] = useState(false);
  const [status, setStatus] = useState(a.status);
  const [flash, setFlash] = useState<string | null>(null);
  const [cancelStep, setCancelStep] = useState<CancelStep>("idle");
  const [who, setWho] = useState<"family" | "provider" | null>(null);
  const [matches, setMatches] = useState<MatchCandidate[]>([]);
  const [commuteFrom, setCommuteFrom] = useState("prior session");

  // Sub-state for the text/fill interactions
  const [textingAll, setTextingAll] = useState(false);
  const [textingSingle, setTextingSingle] = useState<MatchCandidate | null>(null);
  const [confirmingFill, setConfirmingFill] = useState<MatchCandidate | null>(null);

  const [pending, start] = useTransition();
  const router = useRouter();

  const pill = PILL[status] ?? PILL.scheduled;
  const isDone = status === "completed" || status === "filled_makeup";
  const isCancelled = status.startsWith("cancelled") || status === "open_slot";

  function send(kind: "complete" | "running_late") {
    start(async () => {
      const res = await fetch(`/api/me/${therapistId}/action`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ appointmentId: a.id, kind }),
      });
      if (res.ok) {
        if (kind === "complete") setStatus("completed");
        if (kind === "running_late") setFlash("Marked running late");
        router.refresh();
      }
    });
  }

  function startCancel() { setCancelStep("who"); }

  function confirmCancel(cancelledBy: "family" | "provider") {
    setWho(cancelledBy);
    setCancelStep("loading");
    start(async () => {
      const kind = cancelledBy === "family" ? "no_show" : "cancel";
      const res = await fetch(`/api/me/${therapistId}/action`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ appointmentId: a.id, kind }),
      });
      if (!res.ok) { setCancelStep("idle"); return; }
      setStatus(cancelledBy === "family" ? "cancelled_family" : "open_slot");

      const mRes = await fetch(`/api/me/${therapistId}/matches?appointmentId=${a.id}`);
      if (mRes.ok) {
        const data = await mRes.json() as { candidates: MatchCandidate[]; commuteFrom: string };
        setMatches(data.candidates ?? []);
        setCommuteFrom(data.commuteFrom ?? "prior session");
      }
      setCancelStep("matches");
      router.refresh();
    });
  }

  function onFillConfirmed(name: string) {
    setFlash(`✓ Slot confirmed for ${name}`);
    setStatus("filled_makeup");
    setCancelStep("done");
    setConfirmingFill(null);
    router.refresh();
  }

  return (
    <div className={`rounded-2xl border bg-white shadow-card transition ${
      isDone ? "border-rind-100 opacity-80" : isCancelled ? "border-amber-100" : "border-seed-200"
    }`}>
      {/* Summary row */}
      <button
        onClick={() => {
          setExpanded((v) => !v);
          if (cancelStep === "who") setCancelStep("idle");
        }}
        className="flex w-full items-start gap-3 p-4 text-left"
        aria-expanded={expanded}
      >
        <div className="w-14 shrink-0">
          <div className="text-[19px] font-semibold tabular-nums text-seed-900">{fmtTime(a.start)}</div>
          <div className="text-[15px] text-seed-500">{durationOf(a)}m</div>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <div className="truncate text-[19px] font-semibold text-seed-900">{a.childName}</div>
            <span className="rounded-md bg-seed-100 px-1.5 py-0.5 text-[14px] font-semibold uppercase tracking-wider text-seed-600">
              {a.discipline}
            </span>
          </div>
          <div className="mt-0.5 truncate text-[16px] text-seed-500">
            {a.addressNeighborhood} · {a.addressStreet}
          </div>
          {flash && <div className="mt-1 text-[15px] font-semibold text-rind-700">{flash}</div>}
        </div>
        <span className={`shrink-0 rounded-md px-2 py-0.5 text-[14px] font-semibold ${pill.cls}`}>
          {pill.label}
        </span>
      </button>

      {expanded && (
        <div className="border-t border-seed-100 px-4 pb-4 pt-3 space-y-3">

          {/* Contact + directions */}
          <div className="grid grid-cols-2 gap-2">
            {a.childPhone && (
              <a href={`tel:${a.childPhone.replace(/[^0-9+]/g, "")}`}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-seed-100 px-3 py-3 text-[17px] font-semibold text-seed-800 active:bg-seed-200">
                📞 Call family
              </a>
            )}
            <a href={`https://maps.apple.com/?address=${encodeURIComponent(a.addressStreet + ", " + a.addressNeighborhood)}`}
              target="_blank" rel="noreferrer"
              className="flex items-center justify-center gap-1.5 rounded-xl bg-seed-100 px-3 py-3 text-[17px] font-semibold text-seed-800 active:bg-seed-200">
              🗺️ Directions
            </a>
          </div>

          {/* Scheduled actions */}
          {status === "scheduled" && cancelStep === "idle" && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <button onClick={() => send("complete")} disabled={pending}
                  className="rounded-xl bg-rind-500 px-3 py-3 text-[18px] font-semibold text-white shadow-sm disabled:opacity-50">
                  ✓ Mark complete
                </button>
                <button onClick={() => send("running_late")} disabled={pending}
                  className="rounded-xl bg-amber-400 px-3 py-3 text-[18px] font-semibold text-white shadow-sm disabled:opacity-50">
                  ⏱ Running late
                </button>
              </div>
              <button onClick={startCancel} disabled={pending}
                className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-melon-200 bg-melon-50 px-3 py-3 text-[18px] font-semibold text-melon-700 transition hover:border-melon-400 hover:bg-melon-100 disabled:opacity-50">
                Log Cancellation
              </button>
            </>
          )}

          {/* Step 1 — Who cancelled? */}
          {status === "scheduled" && cancelStep === "who" && (
            <div className="rounded-2xl border border-melon-100 bg-melon-50/60 p-4">
              <div className="mb-3 text-[17px] font-semibold text-seed-900">Who cancelled?</div>
              <div className="grid grid-cols-2 gap-3">
                <button onClick={() => confirmCancel("family")} disabled={pending}
                  className="rounded-xl bg-amber-500 px-3 py-3.5 text-[17px] font-semibold text-white shadow-sm disabled:opacity-50">
                  Family cancelled
                </button>
                <button onClick={() => confirmCancel("provider")} disabled={pending}
                  className="rounded-xl bg-seed-700 px-3 py-3.5 text-[17px] font-semibold text-white shadow-sm disabled:opacity-50">
                  I need to cancel
                </button>
              </div>
              <button onClick={() => setCancelStep("idle")}
                className="mt-3 w-full text-center text-[15px] text-seed-500 hover:text-seed-700">
                ← Never mind
              </button>
            </div>
          )}

          {cancelStep === "loading" && (
            <div className="rounded-2xl bg-seed-50 p-4 text-center text-[16px] text-seed-600">
              Finding families with available hours nearby…
            </div>
          )}

          {/* Step 2 — Match results */}
          {cancelStep === "matches" && !textingAll && !textingSingle && !confirmingFill && (
            <div className="space-y-3">
              <div className="rounded-2xl border border-seed-200 bg-white p-4 space-y-3">
                <div className="text-[15px] font-semibold uppercase tracking-wider text-seed-500">
                  Cancellation logged · {who === "family" ? "Family cancelled" : "You cancelled"}
                </div>

                {matches.length === 0 ? (
                  <div className="py-3 text-center text-[16px] text-seed-500">
                    No reachable families with available hours right now.
                    <a href="/marketplace" className="mt-2 block text-melon-700 underline">
                      Open the Visit Recovery Queue →
                    </a>
                  </div>
                ) : (
                  <>
                    <div className="text-[16px] font-medium text-seed-800">
                      {matches.length} famil{matches.length === 1 ? "y" : "ies"} with available hours — driving from {commuteFrom}:
                    </div>

                    <ul className="space-y-2">
                      {matches.slice(0, 5).map((m, i) => {
                        const slack = m.arrivalSlackMinutes;
                        const slackLabel =
                          slack >= 9999 ? null
                          : slack >= 15  ? { text: `${slack} min to spare`, cls: "text-rind-700 bg-rind-50" }
                          : slack >= 5   ? { text: `tight — ${slack} min slack`, cls: "text-amber-700 bg-amber-50" }
                          : slack >= 0   ? { text: `very tight — ${slack} min`, cls: "text-orange-700 bg-orange-50" }
                          : { text: `might be late — ${-slack} min short`, cls: "text-melon-700 bg-melon-50" };

                        const hoursLabel = m.displayHours === 0.5 ? "½ hr"
                          : m.displayHours === 1 ? "1 hr"
                          : `${m.displayHours} hrs`;

                        return (
                          <li key={m.childId} className="rounded-xl border border-seed-200 bg-seed-50/40 p-3 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-seed-200 text-[12px] font-bold text-seed-700">{i + 1}</span>
                              <span className="text-[17px] font-semibold text-seed-900">{m.childName}</span>
                              {m.withinAvailability
                                ? <span className="rounded-full bg-rind-50 px-2 py-0.5 text-[12px] font-semibold text-rind-700">In parent window</span>
                                : <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[12px] font-semibold text-amber-700">Needs confirmation</span>}
                            </div>

                            <div className="text-[15px] font-semibold text-seed-800">
                              {hoursLabel} available{m.isOwedMakeup ? " (makeup owed)" : " this month"}
                            </div>

                            <div className="flex items-center gap-1.5 text-[14.5px] text-seed-600">
                              <span>🚗</span>
                              <span>
                                <span className="font-medium">{m.driveMinutes} min</span>
                                {" · "}{m.driveMiles.toFixed(1)} mi
                                {" · from "}<span className="italic">{m.commuteFrom}</span>
                              </span>
                            </div>

                            {slackLabel && (
                              <div className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[13px] font-semibold ${slackLabel.cls}`}>
                                {slack >= 15 ? "✓" : "⚠"} {slackLabel.text}
                              </div>
                            )}

                            {m.warnings.filter(w => !w.includes("slack")).map((w, j) => (
                              <div key={j} className="text-[13px] text-amber-700">⚠ {w}</div>
                            ))}

                            {/* Per-family actions */}
                            <div className="grid grid-cols-2 gap-2 pt-1">
                              <button
                                onClick={() => setTextingSingle(m)}
                                className="rounded-lg bg-seed-100 px-3 py-2.5 text-[15px] font-semibold text-seed-700 hover:bg-seed-200"
                              >
                                💬 Text this family
                              </button>
                              <button
                                onClick={() => setConfirmingFill(m)}
                                className="rounded-lg bg-melon-500 px-3 py-2.5 text-[15px] font-semibold text-white shadow-card hover:bg-melon-600"
                              >
                                Fill this slot
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>

                    {/* Text all button */}
                    <button
                      onClick={() => setTextingAll(true)}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-melon-500 px-4 py-3.5 text-[17px] font-semibold text-white shadow-lift transition hover:bg-melon-600"
                    >
                      <span>💬</span>
                      Text all {matches.slice(0, 5).length} potential families
                    </button>
                    <p className="text-center text-[13px] text-seed-500">
                      PHI-free · first to reply gets the slot · others get an automatic "filled" follow-up
                    </p>
                    <a href="/marketplace" className="block text-center text-[15px] font-medium text-melon-700 hover:text-melon-800">
                      Full Visit Recovery Queue →
                    </a>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Text-all animation */}
          {cancelStep === "matches" && textingAll && (
            <TextingAnimation
              recipients={matches.slice(0, 5)}
              slotStart={a.start}
              onDone={() => {
                setTextingAll(false);
                setCancelStep("done");
                setFlash("✓ All families texted — waiting for first reply");
              }}
            />
          )}

          {/* Single-family text animation */}
          {cancelStep === "matches" && textingSingle && (
            <SingleTextAnimation
              candidate={textingSingle}
              slotStart={a.start}
              onDone={() => setTextingSingle(null)}
            />
          )}

          {/* Fill confirmation */}
          {cancelStep === "matches" && confirmingFill && (
            <FillConfirm
              candidate={confirmingFill}
              slotId={a.id}
              onConfirmed={onFillConfirmed}
              onCancel={() => setConfirmingFill(null)}
            />
          )}

          {/* Done state */}
          {cancelStep === "done" && (
            <div className="rounded-xl bg-rind-50 px-3 py-3 text-center text-[16px] font-semibold text-rind-700">
              {flash ?? "Done ✓"}
            </div>
          )}

          {a.notes && (
            <div className="rounded-xl bg-seed-50 px-3 py-2 text-[16px] text-seed-700">{a.notes}</div>
          )}
        </div>
      )}
    </div>
  );
}

function durationOf(a: ApptView): number {
  return Math.round((new Date(a.end).getTime() - new Date(a.start).getTime()) / 60_000);
}
