import { NextResponse } from "next/server";
import { claimBlast } from "@/lib/smartBlasts";

export async function POST(
  req: Request,
  { params }: { params: { id: string } },
) {
  const body = (await req.json().catch(() => ({}))) as { childId?: string };
  if (!body.childId) {
    return NextResponse.json({ error: "childId required" }, { status: 400 });
  }
  const result = claimBlast(params.id, body.childId);
  if (!result.ok) {
    return NextResponse.json(
      { error: result.reason, blast: result.blast },
      { status: 409 },
    );
  }
  return NextResponse.json({ ok: true, blast: result.blast });
}
