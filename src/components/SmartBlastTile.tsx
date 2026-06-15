import Link from "next/link";
import { blastStats } from "@/lib/smartBlasts";
import { fmtCurrency } from "@/lib/format";

export function SmartBlastTile() {
  const s = blastStats();
  return (
    <section className="overflow-hidden rounded-2xl border border-seed-200 bg-white p-5 shadow-card">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[15.5px] font-semibold uppercase tracking-wider text-melon-600">
            <BlastIcon />
            Smart Family Offers
          </div>
          <h2 className="mt-0.5 text-base font-semibold tracking-tight text-seed-900">
            Automatic family outreach for openings
          </h2>
        </div>
        <Link
          href="/marketplace"
          className="text-[17.5px] font-medium text-melon-600 hover:text-melon-700"
        >
          Open recovery queue →
        </Link>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Offers sent today" value={String(s.sentToday)} />
        <Stat label="Visits recovered today" value={String(s.recoveredToday)} accent="rind" />
        <Stat label="Offer success rate" value={`${s.successRatePct}%`} />
        <Stat
          label="$ recovered all-time"
          value={fmtCurrency(s.revenueRecoveredAllTime)}
          accent="rind"
        />
      </div>

      <p className="mt-3 text-[16.5px] text-seed-500">
        The first confirmed family books the opening. Others get an
        automatic "already filled" follow-up.
      </p>
    </section>
  );
}

function Stat({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: "rind" | "neutral";
}) {
  const valueCls = accent === "rind" ? "text-rind-700" : "text-seed-900";
  return (
    <div className="rounded-xl bg-seed-50 px-3 py-2.5">
      <div className="text-[15px] font-semibold uppercase tracking-wider text-seed-500">
        {label}
      </div>
      <div className={`mt-0.5 text-xl font-semibold tabular-nums ${valueCls}`}>
        {value}
      </div>
    </div>
  );
}

function BlastIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 11l18-8-7 18-3-8-8-2z" />
    </svg>
  );
}
