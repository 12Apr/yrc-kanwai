import { NextResponse } from "next/server";
import { getProfileData, saveProfileData } from "@/db/repo";
import { withUser } from "@/lib/api-auth";
import { sanitizeProfile } from "@/lib/validate";

export const runtime = "nodejs";

export const GET = (req: Request) => withUser(req, async (db, uid) => NextResponse.json({ profile: await getProfileData(db, uid) }));

export const PUT = (req: Request) =>
  withUser(req, async (db, uid) => {
    const body = (await req.json().catch(() => null)) as { profile?: unknown } | null;
    const p = sanitizeProfile(body?.profile);
    if (!p) return NextResponse.json({ error: "bad input" }, { status: 400 });
    await saveProfileData(db, uid, p);
    return NextResponse.json({ ok: true });
  });