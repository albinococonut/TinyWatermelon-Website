import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { Stat } from "@/components/Stat";
import { Avatar } from "@/components/Avatar";
import { RevenueBand } from "@/components/RevenueBand";
import { SmartBlastTile } from "@/components/SmartBlastTile";
import { getDb } from "@/lib/db";
import { computeDashboardMetrics, computeTherapistUtilization } from "@/lib/metrics";
import { computeRevenue } from "@/lib/revenue";
import { daysUntilMonthEnd, totalAllottedThisMonth, totalRemainingThisMonth } from "@/lib/auth";
import { fmtCurrency, fmtMonthDay } from "@/lib/format";

export default function DashboardPage() {
  const db = getDb();
  const metrics = computeDashboardMetrics();
  const util = computeTherapistUtilization();
  const rev = computeRevenue();

  const today = new Date(db.generatedAt + "T00:00:00");
  const todayLabel = today.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  // Hours at risk this month — children with unused monthly bucket capacity
  // that will reset to zero at month end.
  const expiringSoon = db.children
    .map((c) => ({
      child: c,
      remaining: totalRemainingThisMonth(c, today),
      allotted: totalAllottedThisMonth(c),
    }))
    .filter((x) => x.remaining > 0)
    .sort((a, b) => b.remaining - a.remaining)
    .slice(0, 5);
  const daysToMonthEnd = daysUntilMonthEnd(today);


  return (
    <div>
      <PageHeader
        eyebrow="Today's Overview"
        title="Visit Recovery Dashboard"
        subtitle={`Includ(Ed) · ${todayLabel}`}
        right={
          <Link
            href="/marketplace"
            data-tour="open-marketplace-cta"
            className="bg-melon-button inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-lift transition"
          >
            <span className="live-dot h-1.5 w-1.5 rounded-full bg-white" />
            Open Visit Recovery Queue
          </Link>
        }
      />

      <div className="space-y-6 px-5 py-6 md:px-10 md:py-8">
        {/* Revenue band — the operational dollar story */}
        <div data-tour="headline-kpis">
          <RevenueBand />
        </div>

        {/* Secondary operational counters */}
        <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat
            label="Openings in recovery queue"
            value={String(metrics.openSlotsCount)}
            hint="Provider time available now"
            accent="melon"
          />
          <Stat
            label="Provider utilization"
            value={`${metrics.utilizationPct}%`}
            hint={`${metrics.completedThisWeek + metrics.upcomingThisWeek} visits this week`}
          />
          <Stat
            label="Awaiting family reply"
            value={String(metrics.awaitingReplyCount)}
            hint="Sent in last 24h"
          />
          <Stat
            label="All-time recovered"
            value={fmtCurrency(rev.recoveredAllTimeValue)}
            hint="Since Watermelon turned on"
            accent="rind"
          />
        </section>

        {/* Smart Blast operational tile */}
        <SmartBlastTile />

        {/* Alerts & cancellations row */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div data-tour="hours-at-risk" className="rounded-2xl border border-melon-100 bg-melon-50/60 p-5 shadow-card">
              <div className="flex items-center justify-between">
                <div className="text-[15.5px] font-semibold uppercase tracking-wider text-melon-700">
                  Service hours at risk
                </div>
                <span className="rounded-md bg-white px-1.5 py-0.5 text-[15.5px] font-semibold text-melon-700">
                  Month end in {daysToMonthEnd}d
                </span>
              </div>
              <div className="mt-2 text-3xl font-semibold text-melon-700">
                {metrics.hoursAtRisk.toFixed(1)}h
              </div>
              <div className="mt-1 text-[17.5px] text-melon-700/80">
                Monthly service capacity not yet delivered or scheduled — resets at month end across {metrics.expiringHoursAlertCount} families
              </div>
              <ul className="mt-4 space-y-2">
                {expiringSoon.map(({ child, remaining, allotted }) => (
                  <li key={child.id} className="flex items-center justify-between rounded-xl bg-white px-3 py-2 text-[17.5px]">
                    <span className="font-medium text-seed-800">
                      {child.firstName} {child.lastName[0]}.
                    </span>
                    <span className="text-melon-600 tabular-nums">
                      {remaining.toFixed(1)}h available · of {allotted}h/mo
                    </span>
                  </li>
                ))}
              </ul>
              <Link
                href="/children"
                className="mt-4 inline-flex text-[17.5px] font-medium text-melon-700 hover:text-melon-800"
              >
                Prioritize these families →
              </Link>
            </div>

            <div className="rounded-2xl border border-seed-200 bg-white p-5 shadow-card">
              <div className="mb-3 text-[15px] font-semibold uppercase tracking-wider text-seed-500">
                This week's cancellations
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-seed-50 p-4 text-center">
                  <div className="text-[13px] font-medium text-seed-500">Family</div>
                  <div className="mt-1 text-[36px] font-semibold tabular-nums text-seed-900">
                    {metrics.cancellationsThisWeek.family}
                  </div>
                </div>
                <div className="rounded-xl bg-seed-50 p-4 text-center">
                  <div className="text-[13px] font-medium text-seed-500">Provider</div>
                  <div className="mt-1 text-[36px] font-semibold tabular-nums text-seed-900">
                    {metrics.cancellationsThisWeek.therapist}
                  </div>
                </div>
              </div>
              <Link href="/marketplace"
                className="mt-4 block text-center text-[15px] font-medium text-melon-600 hover:text-melon-700">
                Open Visit Recovery Queue →
              </Link>
            </div>
        </section>

        {/* Provider utilization */}
        <section data-tour="utilization" className="rounded-2xl border border-seed-200 bg-white p-5 shadow-card">
          <div className="mb-4 flex items-center justify-between">
            <div className="text-[15px] font-semibold uppercase tracking-wider text-seed-500">
              Provider utilization — this week
            </div>
            <Link href="/therapists" className="text-[15px] font-medium text-melon-600 hover:text-melon-700">
              All providers →
            </Link>
          </div>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {util
              .map((u) => ({ ...u, therapist: db.therapists.find((t) => t.id === u.therapistId)! }))
              .sort((a, b) => b.pct - a.pct)
              .slice(0, 6)
              .map((u) => (
                <li key={u.therapistId} className="rounded-xl bg-seed-50 px-3 py-2.5">
                  <div className="mb-1.5 flex items-center justify-between text-[15px]">
                    <div className="flex items-center gap-2">
                      <Avatar name={u.therapist.name} hue={u.therapist.avatarHue} size={22} />
                      <span className="font-medium text-seed-800">
                        {u.therapist.name.split(" ")[0]} {u.therapist.name.split(" ")[1]?.[0]}.
                        <span className="ml-1 text-[13px] text-seed-500">{u.therapist.discipline}</span>
                      </span>
                    </div>
                    <span className="font-semibold tabular-nums text-seed-700">{u.pct}%</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white">
                    <div
                      className={`h-full rounded-full ${u.pct >= 85 ? "bg-rind-500" : u.pct >= 60 ? "bg-melon-300" : "bg-melon-500"}`}
                      style={{ width: `${Math.min(100, u.pct)}%` }}
                    />
                  </div>
                </li>
              ))}
          </ul>
        </section>
      </div>
    </div>
  );
}


