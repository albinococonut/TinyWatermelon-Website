"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { DisciplineLabel, type Discipline, type RateMap } from "@/lib/models";

const ORDER: Discipline[] = ["OT", "PT", "SLP", "ABA", "MT"];

const SHORT: Record<Discipline, string> = {
  OT: "OT",
  PT: "PT",
  SLP: "Speech",
  ABA: "ABA",
  MT: "Music Therapy",
};

const NOTE: Record<Discipline, string> = {
  OT: "Occupational therapy",
  PT: "Physical therapy",
  SLP: "Speech-language pathology",
  ABA: "Applied behavior analysis",
  MT: "Music therapy",
};

export function RatesEditor({ initial }: { initial: RateMap }) {
  const [values, setValues] = useState<RateMap>(initial);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();

  const dirty = ORDER.some((k) => values[k] !== initial[k]);

  function setOne(k: Discipline, raw: string) {
    const n = Number(raw.replace(/[^0-9.]/g, ""));
    setValues((v) => ({ ...v, [k]: Number.isFinite(n) ? Math.round(n) : 0 }));
  }

  function save() {
    start(async () => {
      const res = await fetch("/api/rates", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(values),
      });
      if (res.ok) {
        setSavedAt(new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }));
        router.refresh();
      }
    });
  }

  function reset() {
    setValues(initial);
  }

  return (
    <div className="rounded-2xl border border-seed-200 bg-white p-5 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[19px] font-semibold tracking-tight text-seed-900">
            GP $/hour by service type
          </h2>
          <p className="mt-0.5 text-[17px] text-seed-500">
            Gross profit per service hour. Updated values immediately re-flow
            across the dashboard and Visit Recovery Queue.
          </p>
        </div>
        {savedAt && !dirty && (
          <span className="rounded-md bg-rind-50 px-2 py-1 text-[15.5px] font-semibold text-rind-700">
            ✓ Saved {savedAt}
          </span>
        )}
      </div>

      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {ORDER.map((k) => (
          <label key={k} className="group block rounded-xl border border-seed-200 bg-seed-50 px-4 py-3 transition focus-within:border-melon-300 focus-within:bg-white">
            <div className="flex items-center justify-between">
              <span className="text-[17.5px] font-semibold text-seed-900">{SHORT[k]}</span>
              <span className="rounded-md bg-white px-1.5 py-0.5 text-[15px] font-semibold uppercase tracking-wider text-seed-500">
                GP / hr
              </span>
            </div>
            <div className="mt-2 flex items-center gap-1">
              <span className="text-2xl font-semibold text-seed-900">$</span>
              <input
                inputMode="numeric"
                className="w-full bg-transparent text-2xl font-semibold tabular-nums text-seed-900 outline-none"
                value={values[k]}
                onChange={(e) => setOne(k, e.target.value)}
                aria-label={`${NOTE[k]} GP per hour`}
              />
            </div>
            <div className="mt-1 text-[16px] text-seed-500">{NOTE[k]}</div>
          </label>
        ))}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-seed-100 pt-4">
        <button
          onClick={reset}
          disabled={!dirty || pending}
          className="rounded-xl px-3 py-2 text-[17.5px] font-medium text-seed-700 hover:bg-seed-100 disabled:opacity-40"
        >
          Reset
        </button>
        <button
          onClick={save}
          disabled={!dirty || pending}
          className="rounded-xl bg-melon-500 px-4 py-2 text-[17.5px] font-semibold text-white shadow-card transition hover:bg-melon-600 disabled:opacity-50"
        >
          {pending ? "Saving…" : dirty ? "Save changes" : "Saved"}
        </button>
      </div>
    </div>
  );
}
