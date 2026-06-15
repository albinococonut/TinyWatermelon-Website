import Link from "next/link";
import { cookies } from "next/headers";
import { getDb } from "@/lib/db";
import { slotValue } from "@/lib/revenue";
import { WeekCalendar } from "./WeekCalendar";
import { TherapistPicker } from "./TherapistPicker";

export const dynamic = "force-dynamic";

// Helper: compute the Monday of a week offset from the demo "today"
function mondayOfWeek(baseDate: string, weekOffset: number): string {
  const [y, m, d] = baseDate.split("-").map(Number);
  const base = new Date(y, m - 1, d);
  const dow = base.getDay();
  const daysToMonday = dow === 0 ? -6 : 1 - dow;
  base.setDate(base.getDate() + daysToMonday + weekOffset * 7);
  return base.toISOString().slice(0, 10);
}

function addDays(dateStr: string, n: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + n);
  return dt.toISOString().slice(0, 10);
}

function formatWeekLabel(monday: string): string {
  const [y, m, d] = monday.split("-").map(Number);
  const start = new Date(y, m - 1, d);
  const end = new Date(y, m - 1, d + 4);
  const opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" };
  if (start.getMonth() === end.getMonth()) {
    return `${start.toLocaleDateString("en-US", { month: "long" })} ${start.getDate()}–${end.getDate()}, ${start.getFullYear()}`;
  }
  return `${start.toLocaleDateString("en-US", opts)} – ${end.toLocaleDateString("en-US", opts)}, ${start.getFullYear()}`;
}

export default function MyDayPage({
  searchParams,
}: {
  searchParams?: { week?: string };
}) {
  const db = getDb();
  const weekOffset = parseInt(searchParams?.week ?? "0", 10) || 0;

  // Resolve therapist from cookie
  const cookieId = cookies().get("wm-therapist-id")?.value;
  const therapist =
    db.therapists.find((t) => t.id === cookieId) ?? db.therapists[0];

  // Compute week dates
  const today = db.generatedAt;
  const monday = mondayOfWeek(today, weekOffset);
  const weekDays = Array.from({ length: 5 }, (_, i) => {
    const dateStr = addDays(monday, i);
    const [y, m, d] = dateStr.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    return {
      dateStr,
      label: dt.toLocaleDateString("en-US", { weekday: "short" }),
      fullLabel: dt.toLocaleDateString("en-US", { weekday: "long" }),
      dayNum: dt.getDate(),
      isToday: dateStr === today,
    };
  });

  const weekDateStrings = new Set(weekDays.map((d) => d.dateStr));

  // Local-date comparison — avoids UTC rollover for late-afternoon appointments
  // (e.g. 5pm Pacific = midnight UTC = next UTC day)
  function localDate(iso: string): string {
    const d = new Date(iso);
    return [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, "0"),
      String(d.getDate()).padStart(2, "0"),
    ].join("-");
  }

  const weekAppts = db.appointments.filter(
    (a) =>
      a.therapistId === therapist.id &&
      weekDateStrings.has(localDate(a.start)),
  );

  // Group by date
  const appointmentsByDate: Record<string, typeof weekAppts> = {};
  for (const d of weekDays) appointmentsByDate[d.dateStr] = [];
  for (const a of weekAppts) {
    const key = localDate(a.start);
    if (appointmentsByDate[key]) appointmentsByDate[key].push(a);
  }

  // Shape appointments for client component
  const shapedByDate: Record<string, Array<{
    id: string; start: string; end: string; status: string;
    discipline: string; addressLabel: string; addressNeighborhood: string;
    addressStreet: string; childName: string; childPhone?: string;
    notes?: string; value: number;
  }>> = {};

  for (const [dateStr, appts] of Object.entries(appointmentsByDate)) {
    shapedByDate[dateStr] = (appts as typeof weekAppts).map((a) => {
      const child = db.children.find((c) => c.id === a.childId);
      return {
        id: a.id,
        start: a.start,
        end: a.end,
        status: a.status,
        discipline: a.discipline,
        addressLabel: a.address.label,
        addressNeighborhood: a.address.neighborhood ?? a.address.city,
        addressStreet: a.address.street,
        childName: child ? `${child.firstName} ${child.lastName[0]}.` : "Open slot",
        childPhone: child?.parentPhone,
        notes: a.notes,
        value: slotValue(a),
      };
    });
  }

  const weekLabel = formatWeekLabel(monday);
  const isCurrentWeek = weekOffset === 0;

  // Prev/next week URLs
  const prevHref = `/me?week=${weekOffset - 1}`;
  const nextHref = `/me?week=${weekOffset + 1}`;

  return (
    <div className="flex flex-col bg-seed-50" style={{ height: "calc(100vh - 56px)" }}>
      {/* Provider header */}
      <header className="flex items-center justify-between border-b border-seed-200 bg-white px-4 py-3">
        <div className="min-w-0">
          <div className="text-[12px] font-semibold uppercase tracking-wider text-melon-600">
            Provider Day View
          </div>
          <div className="truncate text-[17px] font-semibold tracking-tight text-seed-900">
            {therapist.name}
            <span className="ml-2 text-[14px] font-normal text-seed-500">{therapist.discipline}</span>
          </div>
        </div>
        <TherapistPicker therapists={db.therapists} currentId={therapist.id} />
      </header>

      {/* Calendar — fills remaining height */}
      <div className="flex flex-1 flex-col overflow-hidden">
        <WeekCalendar
          weekDays={weekDays}
          appointmentsByDate={shapedByDate}
          therapistId={therapist.id}
          weekLabel={weekLabel}
          isCurrentWeek={isCurrentWeek}
          prevHref={prevHref}
          nextHref={nextHref}
        />
      </div>
    </div>
  );
}
