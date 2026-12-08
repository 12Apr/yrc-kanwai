import { NextResponse } from "next/server";
import { createFiling, listFilings } from "@/db/repo";
import { withUser } from "@/lib/api-auth";
import { sanitizeSnapshot } from "@/lib/filing-snapshot";
import { cleanName } from "@/lib/validate";

export const runtime = "nodejs";

export const GET = (req: Request) => withUser(req, async (db, uid) => NextResponse.json({ filings: await listFilings(db, uid) }));

/** สร้างแบบใหม่ (ไม่เกิน 3 แบบ ชื่อไม่ซ้ำ) */
export const POST = (req: Request) =>
  withUser(req, async (db, uid) => {
    const body = (await req.json().catch(() => null)) as { name?: unknown; snapshot?: unknown } | null;
    const name = cleanName(body?.name);
    const snapshot = sanitizeSnapshot(body?.snapshot);
    if (!name || !snapshot) return NextResponse.json({ error: "bad input" }, { status: 400 });
    const r = await createFiling(db, uid, name, snapshot);
    if (!r.ok) return NextResponse.json({ error: r.error }, { status: 409 });
    return NextResponse.json({ filing: r.filing }, { status: 201 });
  });