import { NextResponse } from "next/server";
import { getDb, updateSmartBlastSettings } from "@/lib/db";

export async function GET() {
  return NextResponse.json(getDb().smartBlastSettings);
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Partial<{
    enabled: boolean;
    delayAfterCancellationMin: number;
    lastMinuteFillTriggerHoursBefore: number;
    maxRecipientsPerBlast: number;
  }>;
  const patch: Parameters<typeof updateSmartBlastSettings>[0] = {};
  if (typeof body.enabled === "boolean") patch.enabled = body.enabled;
  if (typeof body.delayAfterCancellationMin === "number" && body.delayAfterCancellationMin >= 0 && body.delayAfterCancellationMin <= 120) {
    patch.delayAfterCancellationMin = Math.round(body.delayAfterCancellationMin);
  }
  if (typeof body.lastMinuteFillTriggerHoursBefore === "number" && body.lastMinuteFillTriggerHoursBefore >= 0 && body.lastMinuteFillTriggerHoursBefore <= 24) {
    patch.lastMinuteFillTriggerHoursBefore = body.lastMinuteFillTriggerHoursBefore;
  }
  if (typeof body.maxRecipientsPerBlast === "number" && body.maxRecipientsPerBlast >= 1 && body.maxRecipientsPerBlast <= 30) {
    patch.maxRecipientsPerBlast = Math.round(body.maxRecipientsPerBlast);
  }
  return NextResponse.json(updateSmartBlastSettings(patch));
}
