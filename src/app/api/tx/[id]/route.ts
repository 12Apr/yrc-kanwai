import { NextResponse } from "next/server";
import { removeTx, updateTx } from "@/db/repo";
import { withUser } from "@/lib/api-auth";
import { sanitizeTx } from "@/lib/validate";

export const runtime = "nodejs";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Ctx = { params: Promise<{ id: string }> };

export const PATCH = (req: Request, { params }: Ctx) =>
  withUser(req, async (db, uid) => {
    const { id } = await params;
    const patch = sanitizeTx(await req.json().catch(() => null), true);
    if (!UUID.test(id) || !patch || !Object.keys(patch).length) return NextResponse.json({ error: "bad input" }, { status: 400 });
    const tx = await updateTx(db, uid, id, patch);
    return tx ? NextResponse.json({ tx }) : NextResponse.json({ error: "not found" }, { status: 404 });
  });

export const DELETE = (req: Request, { params }: Ctx) =>
  withUser(req, async (db, uid) => {
    const { id } = await params;
    if (!UUID.test(id)) return NextResponse.json({ error: "bad input" }, { status: 400 });
    return (await removeTx(db, uid, id)) ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "not found" }, { status: 404 });
  });