"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

export function AvailabilityToggle({ therapistId }: { therapistId: string }) {
  const [confirming, setConfirming] = useState(false);
  const [done, setDone] = useState<number | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();

  function flip() {
    start(async () => {
      const res = await fetch(`/api/me/${therapistId}/action`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind: "availability_off" }),
      });
      const j = (await res.json().catch(() => ({}))) as { openedSlots?: number };
      setDone(j.openedSlots ?? 0);
      setConfirming(false);
      router.refresh();
    });
  }

  if (done !== null) {
    return (
      <div className="rounded-2xl border border-rind-100 bg-rind-50 px-4 py-4 text-[18px] text-rind-800">
        ✓ Marked out today. {done} visit{done === 1 ? "" : "s"} sent to the Visit Recovery Queue.
      </div>
    );
  }

  if (confirming) {
    return (
      <div className="rounded-2xl border border-amber-100 bg-amber-50 p-4">
        <div className="text-[18px] font-semibold text-amber-900">
          Mark yourself out today?
        </div>
        <p className="mt-1 text-[17px] text-amber-800">
          Your remaining visits today will be cancelled and opened to the Visit Recovery Queue so the team can re-cover them.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            onClick={() => setConfirming(false)}
            disabled={pending}
            className="rounded-xl bg-white px-3 py-2.5 text-[17.5px] font-semibold text-seed-700 ring-1 ring-seed-200 active:bg-seed-50"
          >
            Cancel
          </button>
          <button
            onClick={flip}
            disabled={pending}
            className="rounded-xl bg-melon-500 px-3 py-2.5 text-[17.5px] font-semibold text-white shadow-sm active:bg-melon-600"
          >
            {pending ? "Working…" : "Yes, mark out"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <button
      onClick={() => setConfirming(true)}
      className="block w-full rounded-2xl border border-dashed border-seed-300 bg-white px-4 py-4 text-left text-[18px] font-medium text-seed-700 transition active:bg-seed-50"
    >
      🚫 Mark unavailable today
      <div className="mt-0.5 text-[16px] font-normal text-seed-500">
        Sends your remaining visits to the Visit Recovery Queue.
      </div>
    </button>
  );
}
