"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

const DISCIPLINES = [
  { value: "OT", label: "Occupational Therapy" },
  { value: "SLP", label: "Speech-Language" },
  { value: "PT", label: "Physical Therapy" },
  { value: "MT", label: "Music Therapy" },
  { value: "ABA", label: "ABA Therapy" },
] as const;

export function AddTherapistButton() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [credentials, setCredentials] = useState("");
  const [title, setTitle] = useState("");
  const [discipline, setDiscipline] = useState<(typeof DISCIPLINES)[number]["value"]>("OT");
  const [bilingual, setBilingual] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();

  function submit() {
    if (!name.trim()) return;
    start(async () => {
      const res = await fetch("/api/therapists", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, credentials, title, discipline, bilingual }),
      });
      if (res.ok) {
        setOpen(false);
        setName("");
        setCredentials("");
        setTitle("");
        setBilingual(false);
        router.refresh();
      }
    });
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-xl bg-melon-500 px-3.5 py-2 text-[17.5px] font-semibold text-white shadow-card transition hover:bg-melon-600"
      >
        <PlusIcon /> Add provider
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-seed-900/40 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-lift"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-start justify-between">
              <div>
                <div className="text-[15.5px] font-semibold uppercase tracking-wider text-melon-700">
                  New provider
                </div>
                <h2 className="mt-0.5 text-[22px] font-semibold tracking-tight text-seed-900">
                  Add a provider
                </h2>
              </div>
              <button onClick={() => setOpen(false)} aria-label="Close" className="rounded-lg p-1 text-seed-500 hover:bg-seed-100">
                <CloseIcon />
              </button>
            </div>

            <div className="space-y-3">
              <Field label="Full name">
                <input
                  className={inputCls}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Jordan Patel"
                  autoFocus
                />
              </Field>
              <Field label="Credentials">
                <input
                  className={inputCls}
                  value={credentials}
                  onChange={(e) => setCredentials(e.target.value)}
                  placeholder="e.g. MS, OTR/L"
                />
              </Field>
              <Field label="Job title">
                <input
                  className={inputCls}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Occupational Therapist"
                />
              </Field>
              <Field label="Discipline">
                <div className="grid grid-cols-3 gap-1.5">
                  {DISCIPLINES.map((d) => (
                    <button
                      key={d.value}
                      type="button"
                      onClick={() => setDiscipline(d.value)}
                      className={`rounded-lg px-2 py-2 text-[16.5px] font-semibold transition ${
                        discipline === d.value
                          ? "bg-seed-900 text-white"
                          : "bg-seed-100 text-seed-700 hover:bg-seed-200"
                      }`}
                    >
                      {d.value}
                    </button>
                  ))}
                </div>
                <div className="mt-1 text-[16px] text-seed-500">
                  {DISCIPLINES.find((d) => d.value === discipline)?.label}
                </div>
              </Field>
              <label className="flex items-center gap-2 text-[17.5px] text-seed-700">
                <input
                  type="checkbox"
                  checked={bilingual}
                  onChange={(e) => setBilingual(e.target.checked)}
                  className="h-4 w-4 rounded border-seed-300 text-melon-600 focus:ring-melon-500"
                />
                Bilingual (English / Spanish)
              </label>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => setOpen(false)}
                className="rounded-xl px-3 py-2 text-[17.5px] font-medium text-seed-700 hover:bg-seed-100"
              >
                Cancel
              </button>
              <button
                onClick={submit}
                disabled={!name.trim() || pending}
                className="rounded-xl bg-melon-500 px-4 py-2 text-[17.5px] font-semibold text-white hover:bg-melon-600 disabled:opacity-50"
              >
                {pending ? "Saving…" : "Add provider"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

const inputCls =
  "w-full rounded-lg border border-seed-200 bg-white px-3 py-2 text-[18px] text-seed-900 outline-none ring-melon-200 transition focus:border-melon-400 focus:ring-2";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <div className="mb-1 text-[15.5px] font-semibold uppercase tracking-wider text-seed-500">
        {label}
      </div>
      {children}
    </label>
  );
}

function PlusIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}
function CloseIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M6 6l12 12M6 18L18 6" />
    </svg>
  );
}
