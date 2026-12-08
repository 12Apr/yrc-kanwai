import { NextResponse } from "next/server";
import { addTxs, listTx, type TxInput } from "@/db/repo";
import { withUser } from "@/lib/api-auth";
import { sanitizeTx } from "@/lib/validate";

export const runtime = "nodejs";

export const GET = (req: Request) => withUser(req, async (db, uid) => NextResponse.json({ txs: await listTx(db, uid) }));

/** เพิ่มรายการเดียว {tx} หรือหลายรายการ {txs:[…]} (สูงสุด 1,000) */
export const POST = (req: Request) =>
  withUser(req, async (db, uid) => {
    const body = (await req.json().catch(() => null)) as { tx?: unknown; txs?: unknown } | null;
    const raws = Array.isArray(body?.txs) ? (body!.txs as unknown[]) : body?.tx ? [body.tx] : [];
    if (!raws.length || raws.length > 1000) return NextResponse.json({ error: "bad input" }, { status: 400 });
    const clean = raws.map((r) => sanitizeTx(r));
    if (clean.some((c) => !c)) return NextResponse.json({ error: "bad input" }, { status: 400 });
    return NextResponse.json({ txs: await addTxs(db, uid, clean as TxInput[]) });
  });