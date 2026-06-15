import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { sendBlast } from "@/lib/smartBlasts";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as {
    slotId?: string;
    lastMinute?: boolean;
  };
  if (!body.slotId) {
    return NextResponse.json({ error: "slotId required" }, { status: 400 });
  }
  const slot = getDb().appointments.find((a) => a.id === body.slotId);
  if (!slot) return NextResponse.json({ error: "slot not found" }, { status: 404 });

  const blast = sendBlast(slot, { lastMinute: body.lastMinute });
  if (!blast) {
    return NextResponse.json(
      { error: "no eligible recipients OR Smart Blasts disabled" },
      { status: 400 },
    );
  }
  return NextResponse.json({ ok: true, blast });
}
