"use client";

import { BouncingDots, PageLoading } from "@/components/ui/bouncing-dots";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getSupabase, hasSupabase } from "@/lib/supabase";

export default function LoginPage() {
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function google() {
    setBusy(true);
    setMsg("");
    const { error } = await getSupabase().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/login` },
    });
    // สำเร็จ = เบราว์เซอร์ถูกพาไปหน้า Google แล้วกลับมาที่ /login (DataProvider จะพาไปหน้าต่อไปเอง)
    if (error) {
      setBusy(false);
      setMsg(error.message);
    }
  }

  if (!hasSupabase) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>ยังไม่ได้ตั้งค่าการเข้าสู่ระบบ</CardTitle>
          <CardDescription>ไม่พบ NEXT_PUBLIC_SUPABASE_URL หรือ NEXT_PUBLIC_SUPABASE_ANON_KEY ใน .env.local (ต้องขึ้นต้นด้วย NEXT_PUBLIC_ และอยู่ในโฟลเดอร์รากของโปรเจกต์) แล้วปิดและรัน npm run dev ใหม่</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>เข้าสู่ระบบ</CardTitle>
        <CardDescription>ใช้บัญชี Google ข้อมูลรายรับ-รายจ่ายของคุณเก็บในฐานข้อมูลและเห็นได้เฉพาะคุณ ใช้ต่อได้ทุกอุปกรณ์</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <Button className="w-full" onClick={google} disabled={busy} data-testid="google-login">
          <svg viewBox="0 0 48 48" className="h-4 w-4" aria-hidden>
            <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z" />
            <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
            <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
            <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z" />
          </svg>
          {busy ? <><BouncingDots className="text-primary-foreground" label="กำลังพาไปหน้า Google" /> กำลังพาไปหน้า Google</> : "เข้าสู่ระบบด้วย Google"}
        </Button>
        {msg && <p className="text-sm text-destructive">{msg}</p>}
        <p className="text-xs text-muted-foreground">เราไม่ขอเลขบัตรประชาชนหรือเลขบัญชีธนาคาร ได้เฉพาะอีเมลและชื่อจากบัญชี Google เพื่อแยกข้อมูลของแต่ละคน</p>
      </CardContent>
    </Card>
  );
}