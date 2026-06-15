import { PageHeader } from "@/components/PageHeader";
import { getDb, getRates } from "@/lib/db";
import { RatesEditor } from "./RatesEditor";
import { SmartBlastSettingsEditor } from "./SmartBlastSettingsEditor";
import { computeRevenue } from "@/lib/revenue";
import { fmtCurrency } from "@/lib/format";

export const dynamic = "force-dynamic";

export default function SettingsPage() {
  const rates = getRates();
  const rev = computeRevenue();
  const smartBlastSettings = getDb().smartBlastSettings;

  return (
    <div>
      <PageHeader
        eyebrow="Settings"
        title="Settings"
        subtitle="Set gross-profit per hour by service type. Used to calculate recoverable, recovered, at-risk, and lost revenue across the app."
      />

      <div className="space-y-6 px-5 py-6 md:px-10 md:py-8">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <MiniStat label="Recoverable opportunity" value={fmtCurrency(rev.recoverableOpportunity)} tone="melon" />
          <MiniStat label="Recovered this week" value={fmtCurrency(rev.recoveredThisWeekValue)} tone="rind" />
          <MiniStat label="Permanently lost last month" value={fmtCurrency(rev.permanentlyLostValue)} tone="seed" />
        </div>

        <RatesEditor initial={rates} />

        <SmartBlastSettingsEditor initial={smartBlastSettings} />

        <div className="rounded-2xl border border-seed-200 bg-white p-5 text-[17.5px] text-seed-600 shadow-card">
          <div className="text-[15.5px] font-semibold uppercase tracking-wider text-seed-500">
            How these are used
          </div>
          <ul className="mt-2 space-y-1.5">
            <li>
              <strong className="text-seed-800">Recoverable service hours</strong> — unrecovered missed visits this month × the service's GP$/hr.
            </li>
            <li>
              <strong className="text-seed-800">At risk this week</strong> — unrecovered visits whose monthly capacity resets within 14 days.
            </li>
            <li>
              <strong className="text-seed-800">Visits recovered</strong> — completed makeup visits × GP$/hr at time of recovery.
            </li>
            <li>
              <strong className="text-seed-800">Lost last month</strong> — service hours whose monthly capacity already reset before they could be delivered.
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}

function MiniStat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: "melon" | "rind" | "seed";
}) {
  const cls = {
    melon: "border-melon-100 bg-melon-50/60 text-melon-700",
    rind: "border-rind-100 bg-rind-50/60 text-rind-700",
    seed: "border-seed-200 bg-white text-seed-700",
  }[tone];
  return (
    <div className={`rounded-2xl border p-4 ${cls}`}>
      <div className="text-[15.5px] font-semibold uppercase tracking-wider opacity-80">
        {label}
      </div>
      <div className="mt-1 text-2xl font-semibold tabular-nums">{value}</div>
    </div>
  );
}
