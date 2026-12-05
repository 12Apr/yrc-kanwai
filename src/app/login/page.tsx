"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getSupabase, hasSupabase } from "@/lib/supabase";
import { useData } from "@/lib/data-context";

export default function LoginPage() {
  const router = useRouter();
  const { reload } = useData();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  if (!hasSupabase) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>โหมดเดโม</CardTitle>
          <CardDescription>ยังไม่ได้ตั้งค่า Supabase จึงไม่ต้องเข้าสู่ระบบ ข้อมูลเก็บในเบราว์เซอร์นี้เท่านั้น</CardDescription>
        </CardHeader>
        <CardContent>
          <Button onClick={() => router.replace("/")}>เข้าใช้งาน</Button>
        </CardContent>
      </Card>
    );
  }

  async function submit(kind: "in" | "up") {
    setBusy(true);
    setMsg("");
    const sb = getSupabase();
    const { error } =
      kind === "in"
        ? await sb.auth.signInWithPassword({ email, password })
        : await sb.auth.signUp({ email, password });
    setBusy(false);
    if (error) return setMsg(error.message);
    const { data } = await sb.auth.getSession();
    if (!data.session) {
      if (kind === "up") setMsg("สมัครแล้ว ถ้าเปิดยืนยันอีเมลไว้ ให้ตรวจกล่องจดหมายก่อนเข้าสู่ระบบ");
      return;
    }
    // โหลดข้อมูลของผู้ใช้ที่เพิ่งล็อกอิน แล้วไปหน้าที่เหมาะสม
    const p = await reload();
    router.replace(p && !p.onboarded ? "/onboarding" : "/");
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>เข้าสู่ระบบ</CardTitle>
        <CardDescription>ข้อมูลรายรับ-รายจ่ายของคุณเห็นได้เฉพาะคุณ (Row Level Security)</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="space-y-1.5">
          <Label htmlFor="em">อีเมล</Label>
          <Input id="em" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pw">รหัสผ่าน</Label>
          <Input id="pw" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <div className="flex gap-2">
          <Button onClick={() => submit("in")} disabled={busy || !email || !password}>เข้าสู่ระบบ</Button>
          <Button variant="outline" onClick={() => submit("up")} disabled={busy || !email || password.length < 6}>สมัครใหม่</Button>
        </div>
        {msg && <p className="text-sm text-warm">{msg}</p>}
      </CardContent>
    </Card>
  );
}