import { PageHeader } from "@/components/PageHeader";
import { Avatar } from "@/components/Avatar";
import { RevenueBand } from "@/components/RevenueBand";
import { getDb } from "@/lib/db";
import { commuteLegFor, rankCandidates } from "@/lib/matching";
import { CancellationReasonLabel } from "@/lib/models";
import { fmtCurrency, fmtTime, fmtWeekdayLong, fmtMonthDay } from "@/lib/format";
import { childrenNeedingMakeup, slotValue } from "@/lib/revenue";
import { buildBlastRecipients, isLastMinute } from "@/lib/smartBlasts";
import { DispatchButtons } from "./DispatchButtons";
import { Filters } from "./Filters";
import { SmartBlastButton } from "./SmartBlastButton";
import type { Discipline } from "@/lib/models";

export const dynamic = "force-dynamic";

const VALID_FILTER: Discipline[] = ["OT", "PT", "SLP", "MT"];

export default function MarketplacePage({
  searchParams,
}: {
  searchParams?: { d?: string };
}) {
  const db = getDb();
  const today = new Date(db.generatedAt + "T12:00:00");

  const filter = VALID_FILTER.includes(searchParams?.d as Discipline)
    ? (searchParams!.d as Discipline)
    : "all";

  const openSlots = db.appointments
    .filter((a) => a.status === "open_slot")
    .filter((a) => filter === "all" || a.discipline === filter)
    .sort((a, b) => a.start.localeCompare(b.start));

  const makeupNeeds = childrenNeedingMakeup();
  const totalMakeupHours = makeupNeeds.reduce((s, m) => s + m.totalHours, 0);
  const totalMakeupValue = makeupNeeds.reduce((s, m) => s + m.totalValue, 0);

  return (
    <div>
      <PageHeader
        eyebrow={
          <span className="inline-flex items-center gap-1.5">
            <span className="live-dot h-1.5 w-1.5 rounded-full bg-melon-500" /> Live ops
          </span>
        }
        title="Visit Recovery Queue"
        subtitle="Bookable provider openings matched to families who need a visit completed before this month's service capacity resets."
        right={<Filters active={filter} />}
      />

      <div className="px-5 py-6 md:px-10 md:py-8">
        <div className="mb-6">
          <RevenueBand compact />
        </div>

        {/* Families needing a visit — the recovery pool */}
        {makeupNeeds.length > 0 && (
          <section className="mb-6 rounded-2xl border border-amber-100 bg-amber-50/40 p-4 md:p-5">
            <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
              <div>
                <div className="text-[15.5px] font-semibold uppercase tracking-wider text-amber-700">
                  Families with visits owed this month
                </div>
                <div className="mt-0.5 text-[19px] font-semibold text-seed-900">
                  {makeupNeeds.length} families · {totalMakeupHours.toFixed(1)}h of service still recoverable · ≈ {fmtCurrency(totalMakeupValue)}
                </div>
              </div>
              <span className="text-[16px] text-seed-500">
                {makeupNeeds[0]?.daysUntilMonthEnd ?? 0} days until monthly service capacity resets
              </span>
            </div>
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {makeupNeeds.slice(0, 6).map((m) => {
                const child = db.children.find((c) => c.id === m.childId)!;
                return (
                  <li key={m.childId} className="rounded-xl bg-white p-2.5 ring-1 ring-amber-100">
                    <div className="flex items-center justify-between">
                      <span className="text-[17.5px] font-semibold text-seed-900">
                        {child.firstName} {child.lastName[0]}.
                      </span>
                      <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[15px] font-semibold text-amber-800">
                        {m.totalHours.toFixed(1)} hr available
                      </span>
                    </div>
                    <div className="mt-0.5 text-[16px] text-seed-500">
                      {m.missedAppointments.length} missed visit{m.missedAppointments.length > 1 ? "s" : ""} · ≈ {fmtCurrency(m.totalValue)}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <div className="mb-4 flex flex-wrap items-baseline gap-3">
          <h2 className="text-[22px] font-semibold tracking-tight text-seed-900">
            Openings ready to confirm
          </h2>
          <span className="rounded-md bg-rind-50 px-2 py-0.5 text-[15.5px] font-semibold text-rind-700">
            {openSlots.length} bookable
          </span>
          <span className="text-[17.5px] text-seed-500">
            · {(openSlots.reduce((s, a) => s + duration(a), 0) / 60).toFixed(1)}h of provider time · ≈ {fmtCurrency(openSlots.reduce((s, a) => s + slotValue(a), 0))} recoverable
          </span>
        </div>

        {openSlots.length === 0 && (
          <div className="rounded-2xl border border-dashed border-seed-200 bg-white p-10 text-center text-seed-500">
            No openings. Every provider hour this week is booked.
          </div>
        )}

        <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-2">
          {openSlots.map((slot, slotIndex) => {
            const therapist = db.therapists.find((t) => t.id === slot.therapistId)!;
            const day = db.appointments.filter(
              (a) =>
                a.therapistId === therapist.id &&
                a.start.slice(0, 10) === slot.start.slice(0, 10),
            );
            const leg = commuteLegFor(slot, therapist, day);
            const candidates = rankCandidates(
              { slot, therapist, therapistDay: day },
              db.children,
              today,
            );

            return (
              <article
                key={slot.id}
                data-tour={slotIndex === 0 ? "mp-first-slot" : undefined}
                className="overflow-hidden rounded-2xl border border-seed-200 bg-white shadow-card"
              >
                <header className="border-b border-seed-100 bg-white p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <Avatar name={therapist.name} hue={therapist.avatarHue} />
                      <div>
                        <div className="text-sm font-semibold text-seed-900">
                          {therapist.name}{" "}
                          <span className="font-normal text-seed-500">
                            · {therapist.credentials}
                          </span>
                        </div>
                        <div className="text-[17px] text-seed-500">
                          {fmtWeekdayLong(slot.start)}, {fmtMonthDay(slot.start)} · {fmtTime(slot.start)}–{fmtTime(slot.end)} · {duration(slot)} min
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <span
                        className="rounded-lg bg-melon-500 px-2.5 py-1 text-[16.5px] font-bold tabular-nums text-white shadow-sm"
                        title="Gross profit recoverable if this opening is confirmed"
                      >
                        ≈ {fmtCurrency(slotValue(slot))} recoverable
                      </span>
                      <span className="rounded-md bg-melon-50 px-2 py-0.5 text-[15px] font-semibold text-melon-700">
                        {availabilityLabel(slot.notes)}
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <InfoCell label="Service type" value={therapist.title.replace("Bilingual ", "")} />
                    <InfoCell
                      label="Visit location"
                      value={`${slot.address.label} · ${slot.address.neighborhood ?? slot.address.city}`}
                    />
                    <InfoCell
                      label="Provider starts from"
                      value={
                        leg.fromSource === "school"
                          ? "School base · 4761 Cass St"
                          : `Prior session · ${leg.fromAddress.neighborhood ?? leg.fromAddress.city}`
                      }
                    />
                    <div data-tour={slotIndex === 0 ? "mp-commute" : undefined}>
                      {leg.minutes === 0 ? (
                        <InfoCell
                          label="Drive"
                          value="Same location — no travel"
                        />
                      ) : (
                        <InfoCell
                          label="Drive to slot"
                          value={`${leg.minutes} min · ${leg.miles.toFixed(1)} mi · ${leg.band} traffic`}
                          accent={leg.band === "heavy" ? "warning" : "neutral"}
                        />
                      )}
                    </div>
                  </div>
                </header>

                <section className="bg-seed-50/60 p-5">
                  {(() => {
                    const blast = db.blasts.find((b) => b.slotId === slot.id && b.status === "live");
                    const lm = isLastMinute(slot);
                    const eligible = buildBlastRecipients(slot, lm).length;
                    return (
                      <div data-tour={slotIndex === 0 ? "mp-dispatch" : undefined} className="mb-4">
                        <SmartBlastButton
                          slotId={slot.id}
                          eligibleCount={eligible}
                          isLive={!!blast}
                          isLastMinute={lm}
                        />
                        <p className="mt-1.5 text-[16px] text-seed-500">
                          Smart Family Offer texts all eligible families in one go. The first confirmed family books the opening — everyone else gets an automatic "already filled" follow-up.
                        </p>
                      </div>
                    );
                  })()}

                  <div className="mb-3 flex items-center justify-between">
                    <div className="text-[15.5px] font-semibold uppercase tracking-wider text-seed-500">
                      Or confirm for a specific family · ranked
                    </div>
                    <span className="text-[15.5px] text-seed-500">
                      Urgency × proximity × availability
                    </span>
                  </div>
                  <ul className="space-y-2.5">
                    {candidates.length === 0 && (
                      <li className="rounded-xl border border-dashed border-seed-200 bg-white p-4 text-center text-[17.5px] text-seed-500">
                        No reachable families — try reassigning the provider or opening to the broader waitlist.
                      </li>
                    )}
                    {candidates.map((c, i) => {
                      const child = db.children.find((x) => x.id === c.childId)!;
                      return (
                        <li
                          key={c.childId}
                          className="rounded-xl border border-seed-200 bg-white p-3.5 sm:p-4"
                        >
                          <div className="flex flex-wrap items-start gap-3">
                            <div className="flex items-center gap-2 text-[15.5px] font-semibold text-seed-400">
                              <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-seed-100 text-seed-600">
                                {i + 1}
                              </span>
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-semibold text-seed-900">
                                  {child.firstName} {child.lastName}
                                </span>
                                <span className="text-[16.5px] text-seed-500">
                                  · age {child.ageYears}
                                </span>
                                {c.missedSessionHours > 0 && (
                                  <span className="rounded-md bg-melon-100 px-1.5 py-0.5 text-[15px] font-semibold text-melon-800">
                                    {c.missedSessionHours.toFixed(1)} hr available
                                  </span>
                                )}
                                {c.withinAvailability ? (
                                  <span className="rounded-md bg-rind-50 px-1.5 py-0.5 text-[15px] font-semibold text-rind-700">
                                    In parent window
                                  </span>
                                ) : (
                                  <span className="rounded-md bg-amber-50 px-1.5 py-0.5 text-[15px] font-semibold text-amber-700">
                                    Needs confirmation
                                  </span>
                                )}
                              </div>
                              <div className="mt-1 text-[17px] text-seed-500">
                                {c.reason} · {c.childAddress.neighborhood ?? c.childAddress.city}
                              </div>
                              <div className="mt-2 flex flex-wrap items-center gap-3 text-[16.5px]">
                                <Pill icon="🚗">
                                  {c.driveMinutes} min · {c.driveMiles.toFixed(1)} mi
                                </Pill>
                                {leg.fromSource === "previous_appointment" && (
                                  <Pill
                                    tone={c.arrivalSlackMinutes >= 10 ? "good" : c.arrivalSlackMinutes >= 5 ? "warn" : "warn"}
                                  >
                                    {c.arrivalSlackMinutes >= 0
                                      ? `${c.arrivalSlackMinutes}m slack`
                                      : `Late by ${-c.arrivalSlackMinutes}m`}
                                  </Pill>
                                )}
                                <Pill tone="score">Score {c.score}</Pill>
                              </div>
                              {c.warnings.length > 0 && (
                                <ul className="mt-2 space-y-0.5 text-[16px] text-amber-700">
                                  {c.warnings.map((w, j) => (
                                    <li key={j}>⚠ {w}</li>
                                  ))}
                                </ul>
                              )}
                            </div>
                            <DispatchButtons
                              slotId={slot.id}
                              childId={c.childId}
                              childName={`${child.firstName} ${child.lastName[0]}.`}
                            />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function duration(a: { start: string; end: string }) {
  return Math.round((new Date(a.end).getTime() - new Date(a.start).getTime()) / 60_000);
}

function availabilityLabel(notes?: string): string {
  if (!notes) return "Open availability";
  if (notes.includes("Intentionally open")) return "Intentionally open";
  if (notes.includes("family cancelled")) return "Cancellation backfill";
  if (notes.includes("freed time") || notes.includes("Backfill")) return "Freed provider time";
  return "Open availability";
}

function InfoCell({
  label,
  value,
  accent = "neutral",
}: {
  label: string;
  value: string;
  accent?: "neutral" | "warning";
}) {
  return (
    <div
      className={`rounded-xl px-3 py-2 ${
        accent === "warning" ? "bg-amber-50" : "bg-seed-50"
      }`}
    >
      <div className="text-[15px] font-semibold uppercase tracking-wider text-seed-500">
        {label}
      </div>
      <div
        className={`mt-0.5 text-[17.5px] ${
          accent === "warning" ? "text-amber-800" : "text-seed-800"
        }`}
      >
        {value}
      </div>
    </div>
  );
}

function Pill({
  children,
  icon,
  tone = "neutral",
}: {
  children: React.ReactNode;
  icon?: string;
  tone?: "neutral" | "good" | "warn" | "score";
}) {
  const tones = {
    neutral: "bg-seed-100 text-seed-700",
    good: "bg-rind-50 text-rind-700",
    warn: "bg-amber-50 text-amber-700",
    score: "bg-melon-50 text-melon-700",
  } as const;
  return (
    <span className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[16px] font-medium ${tones[tone]}`}>
      {icon && <span aria-hidden>{icon}</span>}
      {children}
    </span>
  );
}
