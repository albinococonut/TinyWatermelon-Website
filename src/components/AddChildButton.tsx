"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { DEFAULT_BILLING_TYPES } from "@/lib/models";

const DISCIPLINES = ["OT", "SLP", "PT", "MT", "ABA"] as const;
type D = (typeof DISCIPLINES)[number];

const DAYS = [
  { id: 1, label: "Mon" },
  { id: 2, label: "Tue" },
  { id: 3, label: "Wed" },
  { id: 4, label: "Thu" },
  { id: 5, label: "Fri" },
  { id: 6, label: "Sat" },
] as const;

const TIME_OPTIONS = [
  { value: 8 * 60,    label: "8:00 AM" },
  { value: 9 * 60,    label: "9:00 AM" },
  { value: 10 * 60,   label: "10:00 AM" },
  { value: 11 * 60,   label: "11:00 AM" },
  { value: 12 * 60,   label: "12:00 PM" },
  { value: 13 * 60,   label: "1:00 PM" },
  { value: 14 * 60,   label: "2:00 PM" },
  { value: 15 * 60,   label: "3:00 PM" },
  { value: 16 * 60,   label: "4:00 PM" },
  { value: 17 * 60,   label: "5:00 PM" },
  { value: 18 * 60,   label: "6:00 PM" },
];

interface AvailWindow {
  dayOfWeek: number;
  startMinutes: number;
  endMinutes: number;
}

export function AddChildButton() {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1 — Basic info
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [ageYears, setAgeYears] = useState(5);
  const [parentName, setParentName] = useState("");
  const [parentPhone, setParentPhone] = useState("");

  // Step 2 — Home address + preferred location
  const [homeStreet, setHomeStreet] = useState("");
  const [homeCity, setHomeCity] = useState("San Diego");
  const [homeZip, setHomeZip] = useState("");
  const [homeNeighborhood, setHomeNeighborhood] = useState("");
  const [preferredLocation, setPreferredLocation] = useState<"school" | "home" | "other">("school");
  const [travelNotes, setTravelNotes] = useState("");

  // Step 2 — Availability windows
  const [availability, setAvailability] = useState<AvailWindow[]>([
    { dayOfWeek: 1, startMinutes: 14 * 60, endMinutes: 18 * 60 },
    { dayOfWeek: 2, startMinutes: 14 * 60, endMinutes: 18 * 60 },
    { dayOfWeek: 3, startMinutes: 14 * 60, endMinutes: 18 * 60 },
    { dayOfWeek: 4, startMinutes: 14 * 60, endMinutes: 18 * 60 },
  ]);

  // Step 3 — Services + billing
  const [auth, setAuth] = useState<Partial<Record<D, number>>>({ OT: 5 });
  const [billingTypeId, setBillingTypeId] = useState<string>(DEFAULT_BILLING_TYPES[0].id);
  const [customRate, setCustomRate] = useState<string>("");

  const [pending, start] = useTransition();
  const router = useRouter();

  const hasBasic = firstName.trim() && lastName.trim();
  const hasServices = Object.values(auth).some((v) => typeof v === "number" && v > 0);

  function toggleDay(dayId: number) {
    if (availability.some((w) => w.dayOfWeek === dayId)) {
      setAvailability((prev) => prev.filter((w) => w.dayOfWeek !== dayId));
    } else {
      setAvailability((prev) => [...prev, { dayOfWeek: dayId, startMinutes: 14 * 60, endMinutes: 18 * 60 }].sort((a, b) => a.dayOfWeek - b.dayOfWeek));
    }
  }
  function updateWindow(dayId: number, field: "startMinutes" | "endMinutes", val: number) {
    setAvailability((prev) => prev.map((w) => w.dayOfWeek === dayId ? { ...w, [field]: val } : w));
  }
  function toggleD(d: D) {
    setAuth((prev) => { const n = { ...prev }; if (n[d]) delete n[d]; else n[d] = 5; return n; });
  }
  function setHours(d: D, raw: string) {
    const n = parseInt(raw, 10);
    setAuth((prev) => ({ ...prev, [d]: Number.isFinite(n) ? n : 0 }));
  }

  function submit() {
    if (!hasBasic || !hasServices) return;
    start(async () => {
      const res = await fetch("/api/children", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          firstName, lastName, ageYears,
          parentName, parentPhone,
          preferredLocation,
          homeAddress: homeStreet ? {
            street: homeStreet, city: homeCity, zip: homeZip,
            neighborhood: homeNeighborhood,
            lat: 32.8014, lng: -117.2575, // default coords; real app would geocode
          } : undefined,
          travelNotes: travelNotes || undefined,
          parentAvailability: availability,
          monthlyAuthHours: auth,
          billingTypeId,
          customRatePerHour: customRate ? parseFloat(customRate) : undefined,
        }),
      });
      if (res.ok) {
        setOpen(false);
        reset();
        router.refresh();
      }
    });
  }

  function reset() {
    setStep(1);
    setFirstName(""); setLastName(""); setAgeYears(5);
    setParentName(""); setParentPhone("");
    setHomeStreet(""); setHomeCity("San Diego"); setHomeZip("");
    setHomeNeighborhood(""); setPreferredLocation("school"); setTravelNotes("");
    setAvailability([
      { dayOfWeek: 1, startMinutes: 14 * 60, endMinutes: 18 * 60 },
      { dayOfWeek: 2, startMinutes: 14 * 60, endMinutes: 18 * 60 },
      { dayOfWeek: 3, startMinutes: 14 * 60, endMinutes: 18 * 60 },
      { dayOfWeek: 4, startMinutes: 14 * 60, endMinutes: 18 * 60 },
    ]);
    setAuth({ OT: 5 });
    setBillingTypeId(DEFAULT_BILLING_TYPES[0].id);
    setCustomRate("");
  }

  return (
    <>
      <button onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-xl bg-melon-500 px-3.5 py-2 text-[15px] font-semibold text-white shadow-card transition hover:bg-melon-600">
        <PlusIcon /> Add family
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-seed-900/40 p-4"
          role="dialog" aria-modal="true" onClick={() => { setOpen(false); reset(); }}>
          <div className="w-full max-w-lg rounded-2xl bg-white p-0 shadow-lift overflow-hidden"
            onClick={(e) => e.stopPropagation()}>

            {/* Header + progress */}
            <div className="flex items-center justify-between border-b border-seed-100 px-6 py-4">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-melon-700">
                  New family · Step {step} of 3
                </div>
                <h2 className="mt-0.5 text-[18px] font-semibold tracking-tight text-seed-900">
                  {step === 1 ? "Family info" : step === 2 ? "Location & availability" : "Services & billing"}
                </h2>
              </div>
              <button onClick={() => { setOpen(false); reset(); }} className="rounded-lg p-1 text-seed-500 hover:bg-seed-100">
                <CloseIcon />
              </button>
            </div>

            {/* Progress bar */}
            <div className="flex h-1 bg-seed-100">
              {[1, 2, 3].map((s) => (
                <div key={s} className={`flex-1 transition-colors ${s <= step ? "bg-melon-500" : ""}`} />
              ))}
            </div>

            <div className="max-h-[calc(100vh-200px)] overflow-y-auto px-6 py-5 space-y-4">

              {/* ── Step 1: Family info ─────────────────────────────────── */}
              {step === 1 && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Child's first name">
                      <input className={inputCls} value={firstName} onChange={(e) => setFirstName(e.target.value)} autoFocus />
                    </Field>
                    <Field label="Child's last name">
                      <input className={inputCls} value={lastName} onChange={(e) => setLastName(e.target.value)} />
                    </Field>
                  </div>
                  <Field label="Age">
                    <input type="number" min={1} max={18} className={inputCls} value={ageYears}
                      onChange={(e) => setAgeYears(Number(e.target.value) || 0)} />
                  </Field>
                  <Field label="Parent / guardian name">
                    <input className={inputCls} value={parentName} onChange={(e) => setParentName(e.target.value)} />
                  </Field>
                  <Field label="Parent / guardian phone">
                    <input className={inputCls} value={parentPhone} onChange={(e) => setParentPhone(e.target.value)} placeholder="(619) 555-0000" />
                  </Field>
                </>
              )}

              {/* ── Step 2: Location + availability ────────────────────── */}
              {step === 2 && (
                <>
                  <Field label="Preferred visit location">
                    <div className="grid grid-cols-3 gap-2">
                      {(["school", "home", "other"] as const).map((loc) => (
                        <button key={loc} type="button" onClick={() => setPreferredLocation(loc)}
                          className={`rounded-lg py-2 text-[14px] font-semibold capitalize transition ${preferredLocation === loc ? "bg-seed-900 text-white" : "bg-seed-100 text-seed-700 hover:bg-seed-200"}`}>
                          {loc}
                        </button>
                      ))}
                    </div>
                  </Field>

                  {(preferredLocation === "home" || preferredLocation === "other") && (
                    <>
                      <Field label="Street address">
                        <input className={inputCls} value={homeStreet} onChange={(e) => setHomeStreet(e.target.value)} placeholder="1234 Ocean Blvd" />
                      </Field>
                      <div className="grid grid-cols-3 gap-2">
                        <div className="col-span-2">
                          <Field label="City">
                            <input className={inputCls} value={homeCity} onChange={(e) => setHomeCity(e.target.value)} />
                          </Field>
                        </div>
                        <Field label="ZIP">
                          <input className={inputCls} value={homeZip} onChange={(e) => setHomeZip(e.target.value)} placeholder="92109" />
                        </Field>
                      </div>
                      <Field label="Neighborhood (optional)">
                        <input className={inputCls} value={homeNeighborhood} onChange={(e) => setHomeNeighborhood(e.target.value)} placeholder="Pacific Beach" />
                      </Field>
                    </>
                  )}

                  <Field label="Travel notes (optional)">
                    <input className={inputCls} value={travelNotes} onChange={(e) => setTravelNotes(e.target.value)} placeholder="Gate code, parking spot, dog in yard…" />
                  </Field>

                  <Field label="Parent availability — check days + set times">
                    <div className="space-y-2">
                      {DAYS.map((day) => {
                        const win = availability.find((w) => w.dayOfWeek === day.id);
                        return (
                          <div key={day.id} className={`rounded-xl border px-3 py-2.5 transition ${win ? "border-melon-200 bg-melon-50/40" : "border-seed-200 bg-seed-50"}`}>
                            <div className="flex items-center justify-between gap-3">
                              <label className="flex items-center gap-2 text-[14px]">
                                <input type="checkbox" checked={!!win} onChange={() => toggleDay(day.id)}
                                  className="h-4 w-4 rounded border-seed-300 text-melon-600 focus:ring-melon-500" />
                                <span className="font-semibold text-seed-800">{day.label}</span>
                              </label>
                              {win && (
                                <div className="flex items-center gap-2 text-[13px]">
                                  <select value={win.startMinutes} onChange={(e) => updateWindow(day.id, "startMinutes", Number(e.target.value))}
                                    className="rounded-lg border border-seed-200 bg-white px-2 py-1 text-[13px] focus:border-melon-400 focus:outline-none">
                                    {TIME_OPTIONS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                                  </select>
                                  <span className="text-seed-400">–</span>
                                  <select value={win.endMinutes} onChange={(e) => updateWindow(day.id, "endMinutes", Number(e.target.value))}
                                    className="rounded-lg border border-seed-200 bg-white px-2 py-1 text-[13px] focus:border-melon-400 focus:outline-none">
                                    {TIME_OPTIONS.filter((t) => t.value > win.startMinutes).map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                                  </select>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </Field>
                </>
              )}

              {/* ── Step 3: Services + billing ──────────────────────────── */}
              {step === 3 && (
                <>
                  <Field label="Monthly service capacity per service type">
                    <div className="space-y-2">
                      {DISCIPLINES.map((d) => {
                        const on = auth[d] !== undefined;
                        return (
                          <div key={d} className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 ${on ? "border-melon-200 bg-melon-50/40" : "border-seed-200 bg-seed-50"}`}>
                            <label className="flex flex-1 items-center gap-2 text-[14px]">
                              <input type="checkbox" checked={on} onChange={() => toggleD(d)}
                                className="h-4 w-4 rounded border-seed-300 text-melon-600 focus:ring-melon-500" />
                              <span className="font-semibold text-seed-800">{d}</span>
                            </label>
                            {on && (
                              <div className="flex items-center gap-1.5 text-[14px]">
                                <input type="number" min={1} max={40} value={auth[d] ?? 0}
                                  onChange={(e) => setHours(d, e.target.value)}
                                  className="w-14 rounded-md border border-seed-200 px-2 py-1 text-right tabular-nums focus:border-melon-400 focus:outline-none" />
                                <span className="text-seed-500">hrs/mo</span>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </Field>

                  <Field label="Billing type">
                    <div className="space-y-1.5">
                      {DEFAULT_BILLING_TYPES.map((bt) => (
                        <label key={bt.id} className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 transition ${billingTypeId === bt.id ? "border-melon-300 bg-melon-50" : "border-seed-200 bg-seed-50 hover:bg-white"}`}>
                          <input type="radio" name="billingType" value={bt.id} checked={billingTypeId === bt.id} onChange={() => setBillingTypeId(bt.id)}
                            className="h-4 w-4 text-melon-600 focus:ring-melon-500" />
                          <span className="text-[14.5px] font-medium text-seed-900">{bt.label}</span>
                        </label>
                      ))}
                    </div>
                  </Field>

                  <Field label="Custom rate per hour (optional)">
                    <div className="flex items-center gap-2">
                      <span className="text-[16px] font-semibold text-seed-600">$</span>
                      <input
                        type="number"
                        min={0}
                        step={5}
                        value={customRate}
                        onChange={(e) => setCustomRate(e.target.value)}
                        placeholder="Leave blank to use default rate"
                        className={inputCls}
                      />
                      <span className="shrink-0 text-[13px] text-seed-500">/hr</span>
                    </div>
                    <p className="mt-1 text-[12px] text-seed-500">
                      Only enter if this family has a negotiated rate. Otherwise the service type's default applies.
                    </p>
                  </Field>
                </>
              )}
            </div>

            {/* Footer nav */}
            <div className="flex items-center justify-between gap-2 border-t border-seed-100 bg-seed-50 px-6 py-4">
              {step > 1 ? (
                <button onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3)}
                  className="rounded-xl px-3 py-2 text-[14px] font-medium text-seed-700 hover:bg-seed-100">
                  ← Back
                </button>
              ) : (
                <button onClick={() => { setOpen(false); reset(); }}
                  className="rounded-xl px-3 py-2 text-[14px] font-medium text-seed-600 hover:bg-white">
                  Cancel
                </button>
              )}

              {step < 3 ? (
                <button
                  onClick={() => setStep((s) => (s + 1) as 2 | 3)}
                  disabled={step === 1 && !hasBasic}
                  className="rounded-xl bg-melon-500 px-4 py-2 text-[14px] font-semibold text-white hover:bg-melon-600 disabled:opacity-50"
                >
                  Next →
                </button>
              ) : (
                <button
                  onClick={submit}
                  disabled={!hasBasic || !hasServices || pending}
                  className="rounded-xl bg-melon-500 px-4 py-2 text-[14px] font-semibold text-white hover:bg-melon-600 disabled:opacity-50"
                >
                  {pending ? "Saving…" : "Add family"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

const inputCls = "w-full rounded-lg border border-seed-200 bg-white px-3 py-2 text-[15px] text-seed-900 outline-none ring-melon-200 transition focus:border-melon-400 focus:ring-2";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <div className="mb-1 text-[12px] font-semibold uppercase tracking-wider text-seed-500">{label}</div>
      {children}
    </label>
  );
}
function PlusIcon() {
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>;
}
function CloseIcon() {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M6 18L18 6" /></svg>;
}
