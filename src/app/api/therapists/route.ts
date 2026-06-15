import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { SCHOOL_ADDRESS } from "@/lib/commute";
import type { Discipline, Therapist } from "@/lib/models";

const VALID: Discipline[] = ["OT", "PT", "SLP", "MT", "ABA"];

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Partial<{
    name: string;
    credentials: string;
    title: string;
    discipline: Discipline;
    bilingual: boolean;
    weeklyTargetHours: number;
  }>;

  if (!body.name?.trim() || !body.discipline || !VALID.includes(body.discipline)) {
    return NextResponse.json({ error: "name and valid discipline required" }, { status: 400 });
  }

  const db = getDb();
  const nextNum = db.therapists.length + 1;
  const therapist: Therapist = {
    id: `th_${nextNum}_${Date.now().toString(36)}`,
    name: body.name.trim(),
    credentials: body.credentials?.trim() ?? "",
    title: body.title?.trim() ?? body.discipline,
    discipline: body.discipline,
    bilingual: !!body.bilingual,
    startAddress: SCHOOL_ADDRESS,
    bufferMinutes: 15,
    weeklyTargetHours: typeof body.weeklyTargetHours === "number" ? body.weeklyTargetHours : 28,
    avatarHue: (nextNum * 53) % 360,
  };
  db.therapists.push(therapist);
  return NextResponse.json({ ok: true, therapist });
}
