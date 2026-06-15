import { PageHeader } from "@/components/PageHeader";
import { AddChildButton } from "@/components/AddChildButton";
import { getDb } from "@/lib/db";
import { DEFAULT_BILLING_TYPES } from "@/lib/models";
import {
  bucketBreakdown,
  daysUntilMonthEnd,
  totalAllottedThisMonth,
  totalRemainingThisMonth,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function fmtMin(m: number) {
  const h = Math.floor(m / 60);
  const mm = m % 60;
  const period = h >= 12 ? "p" : "a";
  const h12 = ((h + 11) % 12) + 1;
  return mm === 0 ? `${h12}${period}` : `${h12}:${mm.toString().padStart(2, "0")}${period}`;
}

export default function ChildrenPage() {
  const db = getDb();
  const today = new Date(db.generatedAt + "T12:00:00");
  const dMonthEnd = daysUntilMonthEnd(today);

  const rows = db.children
    .map((c) => {
      const remaining = totalRemainingThisMonth(c, today);
      const allotted = totalAllottedThisMonth(c);
      const usedPct = allotted > 0 ? Math.round(((allotted - remaining) / allotted) * 100) : 0;
      // Urgency = a lot of unused bucket + month end is near
      const urgency =
        remaining >= 2 && dMonthEnd <= 7
          ? "high"
          : remaining >= 1 && dMonthEnd <= 14
            ? "med"
            : "low";
      return { ...c, remaining, allotted, usedPct, urgency };
    })
    .sort((a, b) => b.remaining - a.remaining);

  return (
    <div>
      <PageHeader
        eyebrow="Families & Children"
        title="Families & Children"
        subtitle={`${db.children.length} active · monthly service capacity resets in ${dMonthEnd} days. Sorted by hours still available for makeup.`}
        right={<AddChildButton />}
      />

      <div className="px-5 py-6 md:px-10 md:py-8">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {rows.map((c) => {
            const buckets = bucketBreakdown(c, today);
            return (
              <article
                key={c.id}
                className={`rounded-2xl border bg-white p-5 shadow-card ${
                  c.urgency === "high" ? "border-melon-200 ring-1 ring-melon-100" : "border-seed-200"
                }`}
              >
                <header className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-semibold text-seed-900">
                        {c.firstName} {c.lastName}
                      </h3>
                      <span className="text-[16.5px] text-seed-500">· age {c.ageYears}</span>
                    </div>
                    <div className="mt-0.5 text-[17px] text-seed-500">
                      {c.parentName} · {c.parentPhone}
                    </div>
                  </div>
                  <div
                    className={`rounded-lg px-2.5 py-1.5 text-right text-[15.5px] font-semibold ${
                      c.urgency === "high"
                        ? "bg-melon-50 text-melon-700"
                        : c.urgency === "med"
                          ? "bg-amber-50 text-amber-700"
                          : "bg-rind-50 text-rind-700"
                    }`}
                  >
                    {c.remaining.toFixed(1)}h left
                    <div className="text-[14.5px] font-medium opacity-80">
                      of {c.allotted}h this month
                    </div>
                  </div>
                </header>

                {/* Bucket breakdown — per-discipline.
                    "Available" = allotted − delivered − scheduled.
                    A kid who has every Monday booked has 0h available even if
                    nothing has been delivered yet. */}
                <div className="mt-4 space-y-2">
                  {buckets.map((b) => {
                    const pctDelivered = b.allotted > 0 ? (b.delivered / b.allotted) * 100 : 0;
                    const pctScheduled = b.allotted > 0 ? (b.scheduled / b.allotted) * 100 : 0;
                    return (
                      <div key={b.discipline} className="rounded-xl bg-seed-50 p-3">
                        <div className="mb-1.5 flex items-center justify-between text-[17px]">
                          <span className="font-semibold text-seed-800">
                            {b.discipline} monthly service capacity
                          </span>
                          <span className="tabular-nums text-seed-700">
                            <span className="font-semibold">{(b.delivered + b.scheduled).toFixed(1)}h</span>
                            <span className="text-seed-400"> / {b.allotted}h used</span>
                          </span>
                        </div>
                        <div className="relative h-2 w-full overflow-hidden rounded-full bg-white">
                          <div
                            className="absolute inset-y-0 left-0 bg-rind-500"
                            style={{ width: `${Math.min(100, pctDelivered)}%` }}
                          />
                          <div
                            className="absolute inset-y-0 bg-rind-200"
                            style={{
                              left: `${Math.min(100, pctDelivered)}%`,
                              width: `${Math.min(100 - pctDelivered, pctScheduled)}%`,
                            }}
                          />
                        </div>
                        <div className="mt-1.5 grid grid-cols-3 gap-1 text-[15px]">
                          <BucketLeg
                            color="bg-rind-500"
                            label="Delivered"
                            value={`${b.delivered.toFixed(1)}h`}
                          />
                          <BucketLeg
                            color="bg-rind-200"
                            label="Scheduled"
                            value={`${b.scheduled.toFixed(1)}h`}
                          />
                          <BucketLeg
                            color={b.remaining > 0 ? "bg-melon-400" : "bg-seed-300"}
                            label="Available"
                            value={
                              b.remaining > 0
                                ? `${b.remaining.toFixed(1)}h`
                                : "0h ✓"
                            }
                            emphasis={b.remaining > 0}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3">
                  <Field label="Preferred location">
                    <span className="capitalize">{c.preferredLocation}</span>
                    {c.preferredLocation === "other" && c.otherAddress && (
                      <span className="text-seed-500"> · {c.otherAddress.neighborhood}</span>
                    )}
                  </Field>
                  <Field label="Home address">
                    <div>{c.homeAddress.street}</div>
                    <div className="text-seed-500">
                      {c.homeAddress.neighborhood ?? c.homeAddress.city}, CA {c.homeAddress.zip}
                    </div>
                  </Field>
                  <Field label="Parent availability">
                    <ul className="space-y-0.5 text-[16.5px]">
                      {c.parentAvailability.slice(0, 4).map((w, i) => (
                        <li key={i}>
                          {DAYS[w.dayOfWeek]} {fmtMin(w.startMinutes)}–{fmtMin(w.endMinutes)}
                        </li>
                      ))}
                      {c.parentAvailability.length > 4 && (
                        <li className="text-seed-400">+ {c.parentAvailability.length - 4} more</li>
                      )}
                    </ul>
                  </Field>
                  <Field label="Authorized services">
                    {c.disciplinesAuthorized.map((d) => (
                      <span
                        key={d}
                        className="mr-1 inline-block rounded-md bg-seed-100 px-1.5 py-0.5 text-[15px] font-semibold uppercase tracking-wider text-seed-700"
                      >
                        {d} · {c.monthlyAuthHours[d]}h/mo
                      </span>
                    ))}
                  </Field>
                  {(() => {
                    const billing = db.familyBilling[c.id];
                    const bt = billing ? DEFAULT_BILLING_TYPES.find((b) => b.id === billing.billingTypeId) : null;
                    return (
                      <Field label="Billing">
                        <div className="text-[15px] font-semibold text-seed-900">{bt?.label ?? "—"}</div>
                        {billing?.customRatePerHour && (
                          <div className="text-[13px] text-seed-500">${billing.customRatePerHour}/hr custom rate</div>
                        )}
                      </Field>
                    );
                  })()}
                </div>

                {c.travelNotes && (
                  <div className="mt-4 rounded-xl bg-amber-50/60 px-3 py-2 text-[17px] text-amber-800">
                    <span className="font-semibold">Travel note:</span> {c.travelNotes}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl bg-seed-50 px-3 py-2.5">
      <div className="text-[15px] font-semibold uppercase tracking-wider text-seed-500">
        {label}
      </div>
      <div className="mt-0.5 text-[17.5px] text-seed-800">{children}</div>
    </div>
  );
}

function BucketLeg({
  color,
  label,
  value,
  emphasis = false,
}: {
  color: string;
  label: string;
  value: string;
  emphasis?: boolean;
}) {
  return (
    <div className="flex flex-col rounded-md bg-white px-2 py-1">
      <span className="flex items-center gap-1 text-seed-500">
        <span className={`h-1.5 w-1.5 rounded-full ${color}`} aria-hidden />
        {label}
      </span>
      <span
        className={`mt-0.5 tabular-nums ${
          emphasis ? "font-semibold text-melon-700" : "text-seed-800"
        }`}
      >
        {value}
      </span>
    </div>
  );
}
