import Link from "next/link";
import { computeRevenue } from "@/lib/revenue";
import { daysUntilMonthEnd } from "@/lib/auth";
import { fmtCurrency } from "@/lib/format";
import { getDb } from "@/lib/db";

// Display hours as clean whole or half-hour labels: 0 → "0", 0.5 → "½", 1 → "1", 1.5 → "1½", 2 → "2"
function fmtHrs(h: number): string {
  const rounded = Math.round(h * 2) / 2; // snap to nearest 0.5
  if (rounded === 0) return "0 hrs";
  const whole = Math.floor(rounded);
  const half = rounded % 1 !== 0;
  const unit = rounded === 1 ? "hr" : "hrs";
  if (!half) return `${whole} ${unit}`;
  if (whole === 0) return `½ hr`;
  return `${whole}½ ${unit}`;
}

// The "operational revenue engine" band — designed to be the most
// visually loud thing on the page so the dollar story lands first.
//
// Hierarchy (Option B):
//   1. Recoverable Opportunity  — all unrecovered missed hours this auth period
//   2. Open Slots Ready to Fill — immediately bookable subset
//   3. At Risk This Week        — recoverable but auth expires <10d
//   4. Permanently Lost (30d)   — prior periods, gone
export function RevenueBand({ compact = false }: { compact?: boolean }) {
  const r = computeRevenue();
  const db = getDb();
  const dEnd = daysUntilMonthEnd(new Date(db.generatedAt + "T12:00:00"));

  return (
    <section
      aria-label="Revenue opportunity"
      className="bg-revenue-band relative overflow-hidden rounded-3xl border border-melon-100 p-5 shadow-card md:p-6"
    >
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[15.5px] font-semibold uppercase tracking-wider text-melon-700 shadow-sm ring-1 ring-melon-100">
            <span className="live-dot h-1.5 w-1.5 rounded-full bg-melon-500" />
            Service & revenue recovery · month-end in {dEnd}d
          </div>
          <h2 className="mt-2 font-display text-[26px] font-medium leading-tight tracking-tight text-seed-900 md:text-[30px]">
            {r.recoverableHours.toFixed(1)} authorized service hours still recoverable this month
          </h2>
          <p className="mt-0.5 text-[17px] text-seed-600 md:text-[18px]">
            {r.recoverableSessionCount} visits owed across {r.recoverableChildCount} families · ≈ {fmtCurrency(r.recoverableOpportunity)} in recoverable revenue · expires when monthly capacity resets
          </p>
        </div>
        <Link
          href="/settings"
          className="self-start rounded-lg bg-white/70 px-2.5 py-1 text-[15.5px] font-medium text-seed-600 backdrop-blur transition hover:bg-white hover:text-seed-800"
        >
          Adjust rates →
        </Link>
      </div>

      <div className={`grid gap-3 ${compact ? "grid-cols-2 md:grid-cols-4" : "grid-cols-2 md:grid-cols-4"}`}>
        <RevCell
          tier="primary"
          label="Recoverable hours"
          value={fmtHrs(r.recoverableHours)}
          sub={`${r.recoverableSessionCount} missed visits · ${fmtCurrency(r.recoverableOpportunity)}`}
          tone="melon"
        />
        <RevCell
          tier="primary"
          label="Open to schedule now"
          value={fmtHrs(r.openSlotsHours)}
          sub={`${r.openSlotsCount} provider openings · ${fmtCurrency(r.openSlotsValue)}`}
          tone="rind"
        />
        <RevCell
          tier="primary"
          label="Expiring this month"
          value={fmtHrs(r.atRiskHours)}
          sub={`${r.atRiskSessionCount} visits · ${fmtCurrency(r.atRiskValue)} · ${dEnd}d left`}
          tone="amber"
        />
        <RevCell
          tier="primary"
          label="Lost last month"
          value={fmtHrs(r.permanentlyLostHours)}
          sub={`capacity already reset · ${fmtCurrency(r.permanentlyLostValue)}`}
          tone="seed"
        />
      </div>

      {/* Tiny secondary line so the recovered metric is still visible without competing */}
      <div className="mt-3 flex items-center justify-between rounded-xl bg-white/60 px-3 py-2 text-[16.5px] backdrop-blur">
        <span className="inline-flex items-center gap-1.5 font-semibold text-rind-700">
          <span className="h-1.5 w-1.5 rounded-full bg-rind-500" />
          Recovered this week
        </span>
        <span className="text-seed-600">
          <span className="font-semibold text-rind-700">{r.recoveredThisWeekCount} visits</span>
          {" · "}
          {fmtCurrency(r.recoveredThisWeekValue)}
          {" · "}
          all-time recovered: <span className="font-semibold text-seed-800">{fmtCurrency(r.recoveredAllTimeValue)}</span>
        </span>
      </div>
    </section>
  );
}

function RevCell({
  label,
  value,
  sub,
  tone,
}: {
  tier?: "primary" | "secondary";
  label: string;
  value: string;
  sub: string;
  tone: "melon" | "rind" | "amber" | "seed";
}) {
  const accent = {
    melon: "text-melon-700",
    rind: "text-rind-700",
    amber: "text-amber-700",
    seed: "text-seed-700",
  }[tone];
  const dot = {
    melon: "bg-melon-500",
    rind: "bg-rind-500",
    amber: "bg-amber-500",
    seed: "bg-seed-400",
  }[tone];

  return (
    <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-white/60">
      <div className="flex items-center gap-1.5">
        <span className={`h-1.5 w-1.5 rounded-full ${dot}`} aria-hidden />
        <span className="text-[15px] font-semibold uppercase tracking-wider text-seed-500">
          {label}
        </span>
      </div>
      <div className={`mt-1.5 text-[32px] font-semibold tabular-nums leading-none md:text-[36px] ${accent}`}>
        {value}
      </div>
      <div className="mt-1.5 text-[16px] text-seed-500">{sub}</div>
    </div>
  );
}
