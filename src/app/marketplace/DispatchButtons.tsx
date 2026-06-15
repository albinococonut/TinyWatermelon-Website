"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

export function DispatchButtons({
  slotId,
  childId,
  childName,
}: {
  slotId: string;
  childId: string;
  childName: string;
}) {
  const [state, setState] = useState<"idle" | "sent" | "filled">("idle");
  const [pending, start] = useTransition();
  const router = useRouter();

  function call(action: "dispatch" | "fill") {
    start(async () => {
      const res = await fetch(`/api/marketplace/${slotId}/${action}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ childId }),
      });
      if (res.ok) {
        setState(action === "fill" ? "filled" : "sent");
        router.refresh();
      }
    });
  }

  if (state === "filled") {
    return (
      <div className="ml-auto inline-flex items-center gap-2 rounded-lg bg-rind-50 px-3 py-2 text-[16.5px] font-semibold text-rind-700">
        <CheckIcon /> Confirmed for {childName}
      </div>
    );
  }
  if (state === "sent") {
    return (
      <div className="ml-auto inline-flex items-center gap-2 rounded-lg bg-rind-50 px-3 py-2 text-[16.5px] font-semibold text-rind-700">
        <CheckIcon /> Message sent to {childName}
      </div>
    );
  }

  return (
    <div className="ml-auto flex shrink-0 gap-2">
      <button
        onClick={() => call("dispatch")}
        disabled={pending}
        className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-2 text-[16.5px] font-semibold text-seed-700 ring-1 ring-seed-200 transition hover:bg-seed-50 disabled:opacity-50"
      >
        {pending ? "…" : "Message family"}
      </button>
      <button
        onClick={() => call("fill")}
        disabled={pending}
        className="inline-flex items-center gap-1.5 rounded-lg bg-melon-500 px-3 py-2 text-[16.5px] font-semibold text-white shadow-sm transition hover:bg-melon-600 disabled:opacity-50"
      >
        {pending ? "Confirming…" : "Confirm opening"}
      </button>
    </div>
  );
}

function CheckIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}
