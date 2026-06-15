"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { AppointmentCard } from "./AppointmentCard";

interface CalendarAppt {
  id: string; start: string; end: string; status: string; discipline: string;
  addressLabel: string; addressNeighborhood: string; addressStreet: string;
  childName: string; childPhone?: string; notes?: string; value: number;
}
interface WeekDay {
  dateStr: string; label: string; fullLabel: string; dayNum: number; isToday: boolean;
}

const GRID_START_HOUR = 6;
const GRID_END_HOUR = 21;
const HOUR_HEIGHT_PX = 64;
const TOTAL_HOURS = GRID_END_HOUR - GRID_START_HOUR;
const GRID_HEIGHT = TOTAL_HOURS * HOUR_HEIGHT_PX;
const SCROLL_PAD_PX = 72;

const HOUR_LABELS = Array.from({ length: TOTAL_HOURS + 1 }, (_, i) => {
  const h = GRID_START_HOUR + i;
  return h === 12 ? "12p" : h < 12 ? `${h}a` : `${h - 12}p`;
});

const STATUS_COLOR: Record<string, string> = {
  scheduled: "bg-sky-100 border-sky-300 text-sky-900",
  completed: "bg-rind-100 border-rind-300 text-rind-900",
  filled_makeup: "bg-rind-100 border-rind-300 text-rind-900",
  cancelled_family: "bg-amber-100 border-amber-300 text-amber-900",
  cancelled_therapist: "bg-amber-100 border-amber-300 text-amber-900",
  open_slot: "bg-melon-50 border-melon-300 text-melon-800",
};
const DISC_DOT: Record<string, string> = {
  OT: "bg-amber-500", SLP: "bg-sky-500", PT: "bg-violet-500", MT: "bg-emerald-500", ABA: "bg-orange-500",
};

function timeToMinutes(iso: string) {
  const d = new Date(iso);
  return d.getHours() * 60 + d.getMinutes();
}
function minutesToTop(m: number) {
  return ((m - GRID_START_HOUR * 60) / 60) * HOUR_HEIGHT_PX;
}
function minutesToHeight(m: number) {
  return (m / 60) * HOUR_HEIGHT_PX;
}
function apptDuration(a: CalendarAppt) {
  return Math.round((new Date(a.end).getTime() - new Date(a.start).getTime()) / 60_000);
}
function fmtTimeShort(iso: string) {
  const d = new Date(iso);
  const h = d.getHours(), m = d.getMinutes(), p = h >= 12 ? "p" : "a";
  const h12 = ((h + 11) % 12) + 1;
  return m === 0 ? `${h12}${p}` : `${h12}:${m.toString().padStart(2, "0")}${p}`;
}

function layoutAppts(appts: CalendarAppt[]) {
  const cols: number[] = new Array(appts.length).fill(0);
  const colEnd: number[] = [];
  appts.forEach((a, i) => {
    const startMin = timeToMinutes(a.start);
    let col = 0;
    while (colEnd[col] !== undefined && colEnd[col] > startMin) col++;
    cols[i] = col;
    colEnd[col] = startMin + apptDuration(a);
  });
  return { cols, numCols: Math.max(1, ...cols) + 1 };
}

function DayColumn({ appts, therapistId, activeApptId, setActiveApptId }: {
  appts: CalendarAppt[]; therapistId: string;
  activeApptId: string | null; setActiveApptId: (id: string | null) => void;
}) {
  const sorted = [...appts].sort((a, b) => a.start.localeCompare(b.start));
  const { cols, numCols } = layoutAppts(sorted);
  return (
    <div className="relative flex-1 bg-white" style={{ height: GRID_HEIGHT }}>
      {Array.from({ length: TOTAL_HOURS }).map((_, i) => (
        <div key={i} className="absolute left-0 right-0 border-t border-seed-100" style={{ top: i * HOUR_HEIGHT_PX }} />
      ))}
      {Array.from({ length: TOTAL_HOURS }).map((_, i) => (
        <div key={`h${i}`} className="absolute left-0 right-0 border-t border-seed-50"
          style={{ top: i * HOUR_HEIGHT_PX + HOUR_HEIGHT_PX / 2 }} />
      ))}
      {sorted.map((a, i) => {
        const startMin = timeToMinutes(a.start);
        const dur = apptDuration(a);
        const top = minutesToTop(startMin);
        const height = Math.max(minutesToHeight(dur), 26);
        const colors = STATUS_COLOR[a.status] ?? STATUS_COLOR.scheduled;
        const dot = DISC_DOT[a.discipline] ?? "bg-seed-400";
        const isActive = activeApptId === a.id;
        const col = cols[i];
        const pct = 100 / numCols;
        return (
          <div key={a.id} className="absolute"
            style={{ top, height, left: `${col * pct + 0.4}%`, width: `${pct - 0.8}%` }}>
            <button
              onClick={() => setActiveApptId(isActive ? null : a.id)}
              className={`flex w-full flex-col overflow-hidden rounded-lg border px-1.5 py-1 text-left transition hover:shadow-md ${colors} ${isActive ? "ring-2 ring-melon-400" : ""}`}
              style={{ height: "100%" }}
            >
              <div className="flex items-center gap-1 min-w-0">
                <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} />
                <span className="truncate text-[11px] font-semibold">{a.childName}</span>
              </div>
              {height > 34 && (
                <span className="truncate text-[10px] opacity-70">{fmtTimeShort(a.start)} · {a.discipline}</span>
              )}
            </button>
            {isActive && (
              <div className="absolute left-0 z-30 min-w-[300px] shadow-lift" style={{ top: height + 4 }}>
                <AppointmentCard therapistId={therapistId} appointment={a} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function WeekCalendar({ weekDays, appointmentsByDate, therapistId, weekLabel, prevHref, nextHref, isCurrentWeek }: {
  weekDays: WeekDay[];
  appointmentsByDate: Record<string, CalendarAppt[]>;
  therapistId: string;
  weekLabel: string;
  prevHref: string;
  nextHref: string;
  isCurrentWeek: boolean;
}) {
  const todayDay = weekDays.find((d) => d.isToday) ?? weekDays[0];
  const [selectedDate, setSelectedDate] = useState(todayDay.dateStr);
  const [viewMode, setViewMode] = useState<"day" | "week">("day");
  const [activeApptId, setActiveApptId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!scrollRef.current) return;
    const allAppts = viewMode === "week"
      ? Object.values(appointmentsByDate).flat()
      : (appointmentsByDate[selectedDate] ?? []);
    const earliest = allAppts.reduce((min, a) => {
      const m = timeToMinutes(a.start);
      return m < min ? m : min;
    }, Infinity);
    const target = earliest === Infinity ? minutesToTop(8 * 60) : minutesToTop(earliest);
    scrollRef.current.scrollTop = Math.max(0, target - SCROLL_PAD_PX);
  }, [selectedDate, viewMode]); // eslint-disable-line react-hooks/exhaustive-deps

  const selectedAppts = (appointmentsByDate[selectedDate] ?? []).sort((a, b) => a.start.localeCompare(b.start));

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Nav header */}
      <div className="flex shrink-0 items-center justify-between border-b border-seed-200 bg-white px-4 py-2.5">
        <Link href={prevHref}
          className="flex h-9 w-9 items-center justify-center rounded-xl bg-seed-100 text-[20px] text-seed-700 hover:bg-seed-200">‹</Link>
        <div className="text-center">
          <div className="font-display text-[16px] font-medium text-seed-900">{weekLabel}</div>
          {!isCurrentWeek && (
            <Link href="/me" className="text-[11px] font-medium text-melon-600">← Today</Link>
          )}
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-lg bg-seed-100 p-0.5 text-[12px] font-semibold">
            {(["day", "week"] as const).map((m) => (
              <button key={m} onClick={() => setViewMode(m)}
                className={`rounded-md px-3 py-1.5 capitalize transition ${viewMode === m ? "bg-white text-seed-900 shadow-sm" : "text-seed-500"}`}>
                {m}
              </button>
            ))}
          </div>
          <Link href={nextHref}
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-seed-100 text-[20px] text-seed-700 hover:bg-seed-200">›</Link>
        </div>
      </div>

      {/* Day pills */}
      <div className="flex shrink-0 border-b border-seed-200 bg-white">
        {weekDays.map((d) => {
          const cnt = (appointmentsByDate[d.dateStr] ?? []).length;
          const active = selectedDate === d.dateStr;
          return (
            <button key={d.dateStr}
              onClick={() => { setSelectedDate(d.dateStr); if (viewMode === "week") setViewMode("day"); }}
              className={`flex flex-1 flex-col items-center py-2 transition ${active && viewMode === "day" ? "border-b-2 border-melon-500" : ""}`}>
              <span className={`text-[11px] font-semibold uppercase tracking-wider ${active && viewMode === "day" ? "text-melon-600" : "text-seed-400"}`}>
                {d.label}
              </span>
              <span className={`mt-0.5 flex h-7 w-7 items-center justify-center rounded-full text-[14px] font-semibold ${
                d.isToday ? "bg-melon-500 text-white" : active && viewMode === "day" ? "bg-seed-100 text-seed-900" : "text-seed-600"}`}>
                {d.dayNum}
              </span>
              {cnt > 0 && (
                <span className={`mt-0.5 text-[10px] font-semibold ${active && viewMode === "day" ? "text-melon-500" : "text-seed-400"}`}>
                  {cnt}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Scrollable grid */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto overflow-x-auto">

        {/* DAY VIEW */}
        {viewMode === "day" && (
          <div className="flex min-w-[300px]">
            <div className="w-10 shrink-0 border-r border-seed-200 bg-white">
              <div className="relative" style={{ height: GRID_HEIGHT }}>
                {HOUR_LABELS.map((label, i) => (
                  <div key={i} className="absolute right-1 text-[10px] text-seed-400"
                    style={{ top: i * HOUR_HEIGHT_PX - 6 }}>{label}</div>
                ))}
              </div>
            </div>
            <div className="flex-1">
              {selectedAppts.length === 0 ? (
                <div className="flex h-40 items-center justify-center text-[15px] text-seed-400">
                  No visits on {weekDays.find(d => d.dateStr === selectedDate)?.fullLabel ?? "this day"}.
                </div>
              ) : (
                <DayColumn appts={selectedAppts} therapistId={therapistId}
                  activeApptId={activeApptId} setActiveApptId={setActiveApptId} />
              )}
            </div>
          </div>
        )}

        {/* WEEK VIEW */}
        {viewMode === "week" && (
          <div className="flex min-w-[560px]">
            <div className="w-10 shrink-0 border-r border-seed-200 bg-white" style={{ paddingTop: 40 }}>
              <div className="relative" style={{ height: GRID_HEIGHT }}>
                {HOUR_LABELS.map((label, i) => (
                  <div key={i} className="absolute right-1 text-[10px] text-seed-400"
                    style={{ top: i * HOUR_HEIGHT_PX - 6 }}>{label}</div>
                ))}
              </div>
            </div>
            <div className="flex flex-1">
              {weekDays.map((d) => {
                const dayAppts = (appointmentsByDate[d.dateStr] ?? []).sort((a, b) => a.start.localeCompare(b.start));
                return (
                  <div key={d.dateStr} className="flex flex-1 flex-col border-r border-seed-100 last:border-r-0">
                    <div className={`sticky top-0 z-10 border-b py-2 text-center ${d.isToday ? "border-melon-200 bg-melon-50" : "border-seed-200 bg-white"}`}>
                      <div className={`text-[10px] font-semibold uppercase ${d.isToday ? "text-melon-600" : "text-seed-500"}`}>{d.label}</div>
                      <div className={`mx-auto mt-0.5 flex h-6 w-6 items-center justify-center rounded-full text-[13px] font-semibold ${d.isToday ? "bg-melon-500 text-white" : "text-seed-700"}`}>
                        {d.dayNum}
                      </div>
                      {dayAppts.length > 0 && (
                        <div className="text-[10px] text-seed-400">{dayAppts.length}</div>
                      )}
                    </div>
                    <DayColumn appts={dayAppts} therapistId={therapistId}
                      activeApptId={activeApptId} setActiveApptId={setActiveApptId} />
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Footer summary (day view) */}
      {viewMode === "day" && selectedAppts.length > 0 && (
        <div className="shrink-0 border-t border-seed-200 bg-white px-4 py-2 text-[13px] text-seed-600">
          <span className="font-semibold text-seed-900">{selectedAppts.length}</span> visits ·{" "}
          {weekDays.find(d => d.dateStr === selectedDate)?.fullLabel} ·{" "}
          {fmtTimeShort(selectedAppts[0].start)} – {fmtTimeShort(selectedAppts[selectedAppts.length - 1].end)}
        </div>
      )}
    </div>
  );
}
