import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { SCHOOL_ADDRESS } from "@/lib/commute";
import type { Child, Discipline } from "@/lib/models";

const VALID: Discipline[] = ["OT", "PT", "SLP", "MT", "ABA"];

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Partial<{
    firstName: string;
    lastName: string;
    ageYears: number;
    parentName: string;
    parentPhone: string;
    preferredLocation: "school" | "home" | "other";
    homeAddress: { street: string; city: string; zip: string; neighborhood?: string; lat?: number; lng?: number };
    travelNotes: string;
    parentAvailability: Array<{ dayOfWeek: number; startMinutes: number; endMinutes: number }>;
    monthlyAuthHours: Partial<Record<Discipline, number>>;
    billingTypeId: string;
    customRatePerHour: number;
  }>;

  if (!body.firstName?.trim() || !body.lastName?.trim()) {
    return NextResponse.json({ error: "firstName + lastName required" }, { status: 400 });
  }

  const auth: Partial<Record<Discipline, number>> = {};
  for (const k of VALID) {
    const v = body.monthlyAuthHours?.[k];
    if (typeof v === "number" && v > 0 && v <= 100) auth[k] = Math.round(v);
  }
  if (Object.keys(auth).length === 0) {
    return NextResponse.json({ error: "at least one discipline allocation required" }, { status: 400 });
  }

  const db = getDb();
  const nextNum = db.children.length + 1;

  const homeAddr = body.homeAddress?.street
    ? {
        label: body.homeAddress.street,
        street: body.homeAddress.street,
        city: body.homeAddress.city ?? "San Diego",
        state: "CA",
        zip: body.homeAddress.zip ?? "",
        lat: body.homeAddress.lat ?? 32.8014,
        lng: body.homeAddress.lng ?? -117.2575,
        neighborhood: body.homeAddress.neighborhood,
      }
    : SCHOOL_ADDRESS;

  const child: Child = {
    id: `ch_${nextNum}_${Date.now().toString(36)}`,
    firstName: body.firstName.trim(),
    lastName: body.lastName.trim(),
    ageYears: typeof body.ageYears === "number" ? body.ageYears : 5,
    parentName: body.parentName?.trim() || "—",
    parentPhone: body.parentPhone?.trim() || "—",
    homeAddress: homeAddr,
    preferredLocation: body.preferredLocation ?? "school",
    travelNotes: body.travelNotes || undefined,
    parentAvailability: body.parentAvailability ?? [
      { dayOfWeek: 1, startMinutes: 14 * 60, endMinutes: 18 * 60 },
      { dayOfWeek: 2, startMinutes: 14 * 60, endMinutes: 18 * 60 },
      { dayOfWeek: 3, startMinutes: 14 * 60, endMinutes: 18 * 60 },
      { dayOfWeek: 4, startMinutes: 14 * 60, endMinutes: 18 * 60 },
    ],
    monthlyAuthHours: auth,
    disciplinesAuthorized: Object.keys(auth) as Discipline[],
  };

  db.children.push(child);

  if (body.billingTypeId) {
    db.familyBilling[child.id] = {
      billingTypeId: body.billingTypeId,
      ...(body.customRatePerHour ? { customRatePerHour: body.customRatePerHour } : {}),
    };
  }

  return NextResponse.json({ ok: true, child });
}
