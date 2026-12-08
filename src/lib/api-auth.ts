import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getDb, hasDb } from "@/db";
import { SUPABASE_KEY, SUPABASE_URL } from "./supabase";
import type { DB } from "@/db/repo";

/** ตรวจ access token ของ Supabase Auth (ล็อกอินด้วย Google) แล้วคืน user id */
export async function getUserId(req: Request): Promise<string | null> {
  const h = req.headers.get("authorization") ?? "";
  const token = h.startsWith("Bearer ") ? h.slice(7).trim() : "";
  const url = SUPABASE_URL;
  const anon = SUPABASE_KEY;
  if (!url || !anon) {
    console.error("[auth] ยังไม่ได้ตั้ง NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY ฝั่งเซิร์ฟเวอร์ (ต้องรัน npm run dev ใหม่หลังแก้ .env.local)");
    return null;
  }
  if (!token) return null;
  const sb = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await sb.auth.getUser(token);
  if (error || !data.user) {
    // ดูสาเหตุที่ terminal ของ npm run dev (เช่น key/URL ไม่ตรงโปรเจกต์ หรือ token หมดอายุ)
    console.error("[auth] getUser failed:", error?.status, error?.message ?? "no user");
    return null;
  }
  return data.user.id;
}

/** ห่อ handler: 503 ถ้ายังไม่ตั้ง DATABASE_URL, 401 ถ้ายังไม่ล็อกอิน, 500 ถ้าเกิดข้อผิดพลาด */
export async function withUser(req: Request, fn: (db: DB, userId: string) => Promise<Response>): Promise<Response> {
  if (!hasDb) return NextResponse.json({ error: "DATABASE_URL not set" }, { status: 503 });
  try {
    const uid = await getUserId(req);
    if (!uid) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    return await fn(getDb() as unknown as DB, uid);
  } catch (e) {
    console.error("[api]", req.method, new URL(req.url).pathname, e);
    return NextResponse.json({ error: "server error" }, { status: 500 });
  }
}