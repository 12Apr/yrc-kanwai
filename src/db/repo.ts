import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { MAX_FILINGS, type FilingSnapshot } from "@/lib/filing-snapshot";
import type { Profile, Tx } from "@/lib/types";
import { filings, profiles, transactions } from "./schema";

// ใช้ได้กับทุกไดรเวอร์ของ Drizzle (postgres-js ตอนรันจริง, PGlite ตอนเทสต์)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type DB = PgDatabase<PgQueryResultHKT, any>;
export type TxInput = Omit<Tx, "id">;

type Row = typeof transactions.$inferSelect;
const toTx = (r: Row): Tx => ({
  id: r.id,
  kind: r.kind as Tx["kind"],
  amount: Number(r.amount),
  category: r.category,
  date: r.date,
  incomeType: (r.incomeType as Tx["incomeType"]) ?? undefined,
  note: r.note ?? undefined,
  withheld: r.withheld && Number(r.withheld) ? Number(r.withheld) : undefined,
});
const toValues = (userId: string, t: TxInput) => ({
  userId,
  kind: t.kind,
  amount: String(t.amount),
  category: t.category,
  date: t.date,
  incomeType: t.incomeType ?? null,
  note: t.note ?? null,
  withheld: String(t.withheld ?? 0),
});

/** ทุกฟังก์ชันกรองด้วย userId เสมอ: ผู้ใช้แตะข้อมูลของคนอื่นไม่ได้ */
export async function listTx(db: DB, userId: string): Promise<Tx[]> {
  const rows = await db.select().from(transactions).where(eq(transactions.userId, userId)).orderBy(desc(transactions.date), desc(transactions.createdAt));
  return rows.map(toTx);
}

export async function addTxs(db: DB, userId: string, ts: TxInput[]): Promise<Tx[]> {
  if (!ts.length) return [];
  const rows = await db.insert(transactions).values(ts.map((t) => toValues(userId, t))).returning();
  return rows.map(toTx);
}

export async function updateTx(db: DB, userId: string, id: string, patch: Partial<TxInput>): Promise<Tx | null> {
  const set: Partial<typeof transactions.$inferInsert> = {};
  if (patch.kind !== undefined) set.kind = patch.kind;
  if (patch.amount !== undefined) set.amount = String(patch.amount);
  if (patch.category !== undefined) set.category = patch.category;
  if (patch.date !== undefined) set.date = patch.date;
  if (patch.incomeType !== undefined) set.incomeType = patch.incomeType;
  if (patch.note !== undefined) set.note = patch.note;
  if (patch.withheld !== undefined) set.withheld = String(patch.withheld);
  if (!Object.keys(set).length) return null;
  const rows = await db.update(transactions).set(set).where(and(eq(transactions.id, id), eq(transactions.userId, userId))).returning();
  return rows[0] ? toTx(rows[0]) : null;
}

export async function removeTx(db: DB, userId: string, id: string): Promise<boolean> {
  const rows = await db.delete(transactions).where(and(eq(transactions.id, id), eq(transactions.userId, userId))).returning({ id: transactions.id });
  return rows.length > 0;
}

export async function removeTxs(db: DB, userId: string, ids: string[]): Promise<void> {
  if (ids.length) await db.delete(transactions).where(and(eq(transactions.userId, userId), inArray(transactions.id, ids)));
}

export async function getProfileData(db: DB, userId: string): Promise<Partial<Profile> | null> {
  const rows = await db.select().from(profiles).where(eq(profiles.userId, userId)).limit(1);
  return (rows[0]?.data as Partial<Profile>) ?? null;
}

export async function saveProfileData(db: DB, userId: string, data: Partial<Profile>): Promise<void> {
  await db
    .insert(profiles)
    .values({ userId, data })
    .onConflictDoUpdate({ target: profiles.userId, set: { data, updatedAt: new Date() } });
}

export async function clearUserData(db: DB, userId: string): Promise<void> {
  await db.delete(filings).where(eq(filings.userId, userId));
  await db.delete(transactions).where(eq(transactions.userId, userId));
  await db.delete(profiles).where(eq(profiles.userId, userId));
}

/* ---------- แบบ (filings) ---------- */
export type FilingRow = { id: string; name: string; form: "90" | "91"; taxYear: number; createdAt: string; snapshot: FilingSnapshot };
const toFiling = (r: typeof filings.$inferSelect): FilingRow => ({
  id: r.id,
  name: r.name,
  form: r.form as "90" | "91",
  taxYear: r.taxYear,
  createdAt: r.createdAt.toISOString(),
  snapshot: r.snapshot as FilingSnapshot,
});

export async function listFilings(db: DB, userId: string): Promise<FilingRow[]> {
  const rows = await db.select().from(filings).where(eq(filings.userId, userId)).orderBy(asc(filings.createdAt));
  return rows.map(toFiling);
}

export async function getFiling(db: DB, userId: string, id: string): Promise<FilingRow | null> {
  const rows = await db.select().from(filings).where(and(eq(filings.id, id), eq(filings.userId, userId))).limit(1);
  return rows[0] ? toFiling(rows[0]) : null;
}

export type CreateFilingResult = { ok: true; filing: FilingRow } | { ok: false; error: "limit" | "name_taken" };

/** สร้างแบบ: ไม่เกิน MAX_FILINGS ต่อผู้ใช้ และชื่อไม่ซ้ำ (ล็อกต่อผู้ใช้กันกดซ้อนกัน) */
export async function createFiling(db: DB, userId: string, name: string, snapshot: FilingSnapshot): Promise<CreateFilingResult> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`);
    const mine = await tx.select().from(filings).where(eq(filings.userId, userId));
    if (mine.length >= MAX_FILINGS) return { ok: false, error: "limit" } as const;
    if (mine.some((f) => f.name.trim().toLowerCase() === name.trim().toLowerCase())) return { ok: false, error: "name_taken" } as const;
    const rows = await tx.insert(filings).values({ userId, name, form: snapshot.form, taxYear: snapshot.taxYear, snapshot }).returning();
    return { ok: true, filing: toFiling(rows[0]) } as const;
  });
}

export async function renameFiling(db: DB, userId: string, id: string, name: string): Promise<"ok" | "not_found" | "name_taken"> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`);
    const mine = await tx.select().from(filings).where(eq(filings.userId, userId));
    if (!mine.some((f) => f.id === id)) return "not_found" as const;
    if (mine.some((f) => f.id !== id && f.name.trim().toLowerCase() === name.trim().toLowerCase())) return "name_taken" as const;
    await tx.update(filings).set({ name }).where(and(eq(filings.id, id), eq(filings.userId, userId)));
    return "ok" as const;
  });
}

export async function deleteFiling(db: DB, userId: string, id: string): Promise<boolean> {
  const rows = await db.delete(filings).where(and(eq(filings.id, id), eq(filings.userId, userId))).returning({ id: filings.id });
  return rows.length > 0;
}