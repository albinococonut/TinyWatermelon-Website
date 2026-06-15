"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

export function SmartBlastButton({
  slotId,
  eligibleCount,
  isLive,
  isLastMinute,
}: {
  slotId: string;
  eligibleCount: number;
  isLive: boolean;
  isLastMinute: boolean;
}) {
  const [state, setState] = useState<"idle" | "sent" | "error">("idle");
  const [recipients, setRecipients] = useState<number | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();

  function send() {
    start(async () => {
      const res = await fetch("/api/blasts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ slotId, lastMinute: isLastMinute }),
      });
      const j = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        blast?: { recipients: unknown[] };
        error?: string;
      };
      if (j.ok && j.blast) {
        setRecipients(j.blast.recipients.length);
        setState("sent");
        router.refresh();
      } else {
        setState("error");
      }
    });
  }

  if (state === "sent" && recipients !== null) {
    return (
      <div className="flex items-center gap-2 rounded-xl bg-rind-50 px-3 py-2 text-[17.5px] font-semibold text-rind-700">
        <CheckIcon /> Offer sent to {recipients} families · awaiting first confirmation
      </div>
    );
  }

  if (isLive) {
    return (
      <div className="flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-[17.5px] font-semibold text-amber-800 ring-1 ring-amber-100">
        <span className="live-dot h-1.5 w-1.5 rounded-full bg-amber-500" />
        Offer live · awaiting first confirmation
      </div>
    );
  }

  return (
    <button
      onClick={send}
      disabled={pending || eligibleCount === 0}
      className={`flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-[18px] font-semibold text-white shadow-lift transition disabled:opacity-50 ${
        isLastMinute ? "bg-amber-500 hover:bg-amber-600" : "bg-melon-button"
      }`}
    >
      <BlastIcon />
      {pending
        ? "Sending offer…"
        : isLastMinute
          ? `Last-Minute offer · ${eligibleCount} eligible families`
          : `Send Smart Family Offer · ${eligibleCount} eligible`}
    </button>
  );
}

function BlastIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 11l18-8-7 18-3-8-8-2z" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}
