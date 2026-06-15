"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { SmartBlastSettings } from "@/lib/models";

export function SmartBlastSettingsEditor({ initial }: { initial: SmartBlastSettings }) {
  const [v, setV] = useState<SmartBlastSettings>(initial);
  const [pending, start] = useTransition();
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const router = useRouter();

  const dirty =
    v.enabled !== initial.enabled ||
    v.delayAfterCancellationMin !== initial.delayAfterCancellationMin ||
    v.lastMinuteFillTriggerHoursBefore !== initial.lastMinuteFillTriggerHoursBefore ||
    v.maxRecipientsPerBlast !== initial.maxRecipientsPerBlast;

  function save() {
    start(async () => {
      const res = await fetch("/api/blasts/settings", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(v),
      });
      if (res.ok) {
        setSavedAt(new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }));
        router.refresh();
      }
    });
  }

  return (
    <div className="rounded-2xl border border-seed-200 bg-white p-5 shadow-card">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[19px] font-semibold tracking-tight text-seed-900">
            Smart Family Offers
          </h2>
          <p className="mt-0.5 max-w-xl text-[17px] text-seed-500">
            Automatically text eligible families when a service opening
            becomes available. The first confirmed family books the opening.
          </p>
          <p className="mt-1.5 inline-flex items-center gap-1.5 rounded-md bg-rind-50 px-2 py-1 text-[15.5px] font-semibold text-rind-700">
            🔒 HIPAA-safe: outbound texts contain no child name, discipline, provider name, or address — visit details revealed only behind the magic-link auth wall.
          </p>
        </div>
        {savedAt && !dirty && (
          <span className="rounded-md bg-rind-50 px-2 py-1 text-[15.5px] font-semibold text-rind-700">
            ✓ Saved {savedAt}
          </span>
        )}
      </div>

      <div className="mt-5 flex items-center justify-between rounded-xl bg-seed-50 px-4 py-3">
        <div>
          <div className="text-[18px] font-semibold text-seed-900">
            Smart Family Offers {v.enabled ? "on" : "off"}
          </div>
          <div className="text-[16px] text-seed-500">
            Master toggle for all automated family outreach.
          </div>
        </div>
        <button
          onClick={() => setV({ ...v, enabled: !v.enabled })}
          className={`relative h-7 w-12 rounded-full transition ${v.enabled ? "bg-rind-500" : "bg-seed-300"}`}
          role="switch"
          aria-checked={v.enabled}
        >
          <span
            className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform ${
              v.enabled ? "translate-x-5" : "translate-x-0.5"
            }`}
          />
        </button>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
        <NumberField
          label="Delay after cancellation"
          unit="min"
          value={v.delayAfterCancellationMin}
          min={0}
          max={120}
          step={1}
          onChange={(n) => setV({ ...v, delayAfterCancellationMin: n })}
          hint="Wait this long before sending offers — gives the original family a chance to reschedule themselves first."
        />
        <NumberField
          label="Last-Minute mode triggers"
          unit="h before"
          value={v.lastMinuteFillTriggerHoursBefore}
          min={0}
          max={24}
          step={1}
          onChange={(n) => setV({ ...v, lastMinuteFillTriggerHoursBefore: n })}
          hint="When the opening is this close, broaden matches and use an urgent message."
        />
        <NumberField
          label="Max families per offer"
          unit="families"
          value={v.maxRecipientsPerBlast}
          min={1}
          max={30}
          step={1}
          onChange={(n) => setV({ ...v, maxRecipientsPerBlast: n })}
          hint="Caps the number of families messaged at once."
        />
      </div>

      <div className="mt-5 flex justify-end gap-2 border-t border-seed-100 pt-4">
        <button
          onClick={() => setV(initial)}
          disabled={!dirty || pending}
          className="rounded-xl px-3 py-2 text-[17.5px] font-medium text-seed-700 hover:bg-seed-100 disabled:opacity-40"
        >
          Reset
        </button>
        <button
          onClick={save}
          disabled={!dirty || pending}
          className="rounded-xl bg-melon-500 px-4 py-2 text-[17.5px] font-semibold text-white hover:bg-melon-600 disabled:opacity-50"
        >
          {pending ? "Saving…" : dirty ? "Save changes" : "Saved"}
        </button>
      </div>
    </div>
  );
}

function NumberField({
  label,
  unit,
  value,
  min,
  max,
  step,
  onChange,
  hint,
}: {
  label: string;
  unit: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (n: number) => void;
  hint?: string;
}) {
  return (
    <label className="block rounded-xl border border-seed-200 bg-seed-50 px-4 py-3 transition focus-within:border-melon-300 focus-within:bg-white">
      <div className="text-[15.5px] font-semibold uppercase tracking-wider text-seed-500">
        {label}
      </div>
      <div className="mt-1 flex items-baseline gap-1.5">
        <input
          type="number"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="w-16 bg-transparent text-2xl font-semibold tabular-nums text-seed-900 outline-none"
        />
        <span className="text-[16.5px] text-seed-500">{unit}</span>
      </div>
      {hint && <div className="mt-1 text-[15.5px] text-seed-500">{hint}</div>}
    </label>
  );
}
