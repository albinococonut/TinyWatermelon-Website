import { PageHeader } from "@/components/PageHeader";
import { Avatar } from "@/components/Avatar";
import { getDb } from "@/lib/db";
import { commuteLegFor } from "@/lib/matching";
import { fmtTime, fmtMonthDay, fmtWeekdayShort } from "@/lib/format";
import { CancellationReasonLabel } from "@/lib/models";

export const dynamic = "force-dynamic";

export default function SchedulePage() {
  const db = getDb();
  const today = new Date(db.generatedAt + "T12:00:00");
  // Monday-anchored week
  const monday = new Date(today);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const days = Array.from({ length: 5 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d;
  });

  const dayKey = (d: Date) => d.toISOString().slice(0, 10);

  // Group appointments by day
  const byDay = Object.fromEntries(
    days.map((d) => [dayKey(d), [] as typeof db.appointments]),
  ) as Record<string, typeof db.appointments>;

  for (const a of db.appointments) {
    const k = a.start.slice(0, 10);
    if (byDay[k]) byDay[k].push(a);
  }
  for (const k of Object.keys(byDay)) {
    byDay[k].sort((a, b) => a.start.localeCompare(b.start));
  }

  return (
    <div>
      <PageHeader
        eyebrow="Schedule"
        title="This week"
        subtitle={`${monday.toLocaleDateString("en-US", { month: "long", day: "numeric" })} – ${days[4].toLocaleDateString("en-US", { month: "long", day: "numeric" })} · ${db.appointments.length} visits planned`}
      />

      <div className="px-5 py-6 md:px-10 md:py-8">
        <div data-tour="today-schedule" className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5">
          {days.map((d) => {
            const k = dayKey(d);
            const items = byDay[k] ?? [];
            const isToday = k === db.generatedAt;
            return (
              <div
                key={k}
                className={`flex min-h-[200px] flex-col rounded-2xl border bg-white shadow-card ${
                  isToday ? "border-melon-300 ring-1 ring-melon-200" : "border-seed-200"
                }`}
              >
                <header className="flex items-baseline justify-between border-b border-seed-100 px-4 py-3">
                  <div>
                    <div className={`text-[15.5px] font-semibold uppercase tracking-wider ${isToday ? "text-melon-600" : "text-seed-500"}`}>
                      {fmtWeekdayShort(k + "T12:00:00")}
                    </div>
                    <div className="text-base font-semibold text-seed-900">
                      {fmtMonthDay(k + "T12:00:00")}
                    </div>
                  </div>
                  <span className="rounded-md bg-seed-100 px-1.5 py-0.5 text-[15.5px] font-semibold text-seed-600">
                    {items.length}
                  </span>
                </header>
                <ul className="flex-1 divide-y divide-seed-100">
                  {items.map((a) => {
                    const therapist = db.therapists.find((t) => t.id === a.therapistId)!;
                    const child = db.children.find((c) => c.id === a.childId);
                    const day = items;
                    const leg = commuteLegFor(a, therapist, day);
                    const isCancel = a.status === "cancelled_family" || a.status === "open_slot";
                    return (
                      <li key={a.id} className={`px-4 py-2.5 ${isCancel ? "opacity-75" : ""}`}>
                        <div className="flex items-center gap-2">
                          <div className="w-12 shrink-0 text-[16.5px] font-semibold tabular-nums text-seed-700">
                            {fmtTime(a.start)}
                          </div>
                          <Avatar name={therapist.name} hue={therapist.avatarHue} size={20} />
                          <div className="min-w-0 flex-1 truncate text-[17px] font-medium text-seed-800">
                            {child
                              ? `${child.firstName} ${child.lastName[0]}.`
                              : a.status === "open_slot"
                                ? "Open · recovery queue"
                                : "—"}
                          </div>
                          <span className="text-[15px] font-semibold uppercase tracking-wider text-seed-500">
                            {a.discipline}
                          </span>
                        </div>
                        <div className="mt-0.5 pl-14 text-[16px] text-seed-500">
                          {therapist.name.split(" ")[0]} · {a.address.neighborhood ?? a.address.city}
                        </div>
                        {!isCancel && leg.fromSource === "previous_appointment" && (
                          <div className="mt-0.5 pl-14 text-[15.5px] text-seed-500">
                            🚗 {leg.minutes}m drive ·
                            <span className={leg.slackMinutes < 5 ? " text-amber-700" : ""}>
                              {" "}{leg.slackMinutes >= 0 ? `${leg.slackMinutes}m slack` : `Late ${-leg.slackMinutes}m`}
                            </span>
                          </div>
                        )}
                        {isCancel && a.cancellationReason && (
                          <div className="mt-0.5 pl-14 text-[15.5px] font-medium text-amber-700">
                            ⚠ {CancellationReasonLabel[a.cancellationReason]}
                          </div>
                        )}
                      </li>
                    );
                  })}
                  {items.length === 0 && (
                    <li className="px-4 py-6 text-center text-[16.5px] text-seed-400">
                      No visits
                    </li>
                  )}
                </ul>
              </div>
            );
          })}
        </div>

        <p className="mt-6 text-[16.5px] text-seed-500">
          Travel times shown are mocked estimates from a deterministic San Diego model.
          Replaceable with Google Distance Matrix without changing the UI.
        </p>
      </div>
    </div>
  );
}
