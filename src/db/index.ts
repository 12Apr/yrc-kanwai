import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

export const hasDb = Boolean(process.env.DATABASE_URL);

let db: ReturnType<typeof drizzle<typeof schema>> | null = null;

/** เชื่อม Postgres ฝั่งเซิร์ฟเวอร์เท่านั้น (ใช้ DATABASE_URL ห้ามขึ้นต้นด้วย NEXT_PUBLIC) */
export function getDb() {
  if (!db) {
    // prepare:false ต้องใช้กับ Supabase connection pooler (โหมด transaction)
    const client = postgres(process.env.DATABASE_URL!, { prepare: false, max: 5 });
    db = drizzle(client, { schema });
  }
  return db;
}