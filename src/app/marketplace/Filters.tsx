"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useTransition } from "react";

const OPTIONS: { value: "all" | "OT" | "SLP" | "PT" | "MT"; label: string; tooltip?: string }[] = [
  { value: "all", label: "All services" },
  { value: "OT", label: "OT", tooltip: "Occupational Therapy" },
  { value: "SLP", label: "Speech", tooltip: "Speech-Language Pathology" },
  { value: "PT", label: "PT", tooltip: "Physical Therapy" },
  { value: "MT", label: "Music Therapy", tooltip: "Music Therapy" },
];

export function Filters({ active }: { active: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();

  function pick(value: string) {
    const next = new URLSearchParams(params.toString());
    if (value === "all") next.delete("d");
    else next.set("d", value);
    const qs = next.toString();
    start(() => router.push(qs ? `${pathname}?${qs}` : pathname));
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {OPTIONS.map((o) => {
        const isActive = active === o.value;
        return (
          <button
            key={o.value}
            onClick={() => pick(o.value)}
            disabled={pending}
            title={o.tooltip}
            className={`rounded-full px-3 py-1.5 text-[16.5px] font-medium transition disabled:opacity-50 ${
              isActive
                ? "bg-seed-900 text-white"
                : "bg-white text-seed-600 ring-1 ring-seed-200 hover:bg-seed-50"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
