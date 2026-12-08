import { NextResponse } from "next/server";
import { deleteFiling, renameFiling } from "@/db/repo";
import { withUser } from "@/lib/api-auth";
import { cleanName } from "@/lib/validate";

export const runtime = "nodejs";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Ctx = { params: Promise<{ id: string }> };

/** เปลี่ยนชื่อแบบ */
export const PATCH = (req: Request, { params }: Ctx) =>
  withUser(req, async (db, uid) => {
    const { id } = await params;
    const body = (await req.json().catch(() => null)) as { name?: unknown } | null;
    const name = cleanName(body?.name);
    if (!UUID.test(id) || !name) return NextResponse.json({ error: "bad input" }, { status: 400 });
    const r = await renameFiling(db, uid, id, name);
    if (r === "not_found") return NextResponse.json({ error: "not found" }, { status: 404 });
    if (r === "name_taken") return NextResponse.json({ error: "name_taken" }, { status: 409 });
    return NextResponse.json({ ok: true });
  });

export const DELETE = (req: Request, { params }: Ctx) =>
  withUser(req, async (db, uid) => {
    const { id } = await params;
    if (!UUID.test(id)) return NextResponse.json({ error: "bad input" }, { status: 400 });
    return (await deleteFiling(db, uid, id)) ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "not found" }, { status: 404 });
  });