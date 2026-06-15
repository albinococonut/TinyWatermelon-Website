import { NextResponse } from "next/server";
import { getRates, updateRates } from "@/lib/db";
import type { Discipline, RateMap } from "@/lib/models";

const VALID: Discipline[] = ["OT", "PT", "SLP", "MT", "ABA"];

export async function GET() {
  return NextResponse.json(getRates());
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Partial<RateMap>;
  const patch: Partial<RateMap> = {};
  for (const k of VALID) {
    const v = body[k];
    if (typeof v === "number" && v >= 0 && v <= 5000 && Number.isFinite(v)) {
      patch[k] = Math.round(v);
    }
  }
  const next = updateRates(patch);
  return NextResponse.json(next);
}
