"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Therapist } from "@/lib/models";

export function TherapistPicker({
  therapists,
  currentId,
}: {
  therapists: Therapist[];
  currentId: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const current = therapists.find((t) => t.id === currentId);

  function pick(id: string) {
    // 1-week cookie. Persists across reloads in demo.
    document.cookie = `wm-therapist-id=${id}; path=/; max-age=604800; samesite=lax`;
    setOpen(false);
    router.refresh();
  }

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 rounded-full bg-seed-100 px-2.5 py-1.5 text-[16px] font-medium text-seed-700"
        aria-label="Switch provider"
      >
        <span>View as provider</span>
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full z-40 mt-1.5 max-h-[60vh] w-64 overflow-auto rounded-2xl border border-seed-200 bg-white p-2 shadow-lift">
            {therapists.map((t) => (
              <button
                key={t.id}
                onClick={() => pick(t.id)}
                className={`flex w-full items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-left text-[17.5px] transition ${
                  t.id === currentId ? "bg-melon-50 text-melon-700" : "hover:bg-seed-50"
                }`}
              >
                <span className="truncate">
                  <span className="font-medium">{t.name}</span>
                  <span className="ml-1 text-[15.5px] text-seed-500">{t.discipline}</span>
                </span>
                {t.id === currentId && <span className="text-[16.5px]">✓</span>}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
