import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Next.js แทนค่า NEXT_PUBLIC_* ตอน build/เริ่ม dev server ต้องเขียนชื่อเต็มแบบนี้ (ห้าม process.env[name])
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY;

/** ใช้เฉพาะ "ล็อกอินด้วย Google" (Supabase Auth) ข้อมูลรายการ/โปรไฟล์ไปที่ /api/* + Drizzle */
export const hasSupabase = Boolean(SUPABASE_URL && SUPABASE_KEY);

let client: SupabaseClient | null = null;
export function getSupabase(): SupabaseClient {
  if (!hasSupabase) throw new Error("ยังไม่ได้ตั้ง NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY ใน .env.local");
  if (!client) client = createClient(SUPABASE_URL!, SUPABASE_KEY!);
  return client;
}