import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

export const hasDb = Boolean(process.env.DATABASE_URL);

let db: ReturnType<typeof drizzle<typeof schema>> | null = null;

export function getDb() {
  if (!db) {
    const client = postgres(process.env.DATABASE_URL!, { prepare: false, max: 5 });
    db = drizzle(client, { schema });
  }
  return db;
}