import { NextResponse } from "next/server";
import { clearUserData } from "@/db/repo";
import { withUser } from "@/lib/api-auth";

export const runtime = "nodejs";

/** ลบข้อมูลทั้งหมดของผู้ใช้ที่ล็อกอิน (รายการ + โปรไฟล์) */
export const DELETE = (req: Request) =>
  withUser(req, async (db, uid) => {
    await clearUserData(db, uid);
    return NextResponse.json({ ok: true });
  });