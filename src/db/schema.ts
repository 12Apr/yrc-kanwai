import { sql } from "drizzle-orm";
import { check, date, index, integer, jsonb, numeric, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

/** ตารางหลักของแอป (Drizzle ORM → Postgres/Supabase) ทุกแถวผูกกับ user_id ของผู้ใช้ที่ล็อกอินด้วย Google */
export const transactions = pgTable(
  "transactions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull(),
    kind: text("kind").notNull(),
    amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
    category: text("category").notNull(),
    date: date("date", { mode: "string" }).notNull(),
    incomeType: text("income_type"),
    note: text("note"),
    withheld: numeric("withheld", { precision: 14, scale: 2 }).default("0"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("transactions_user_date").on(t.userId, t.date),
    check("transactions_kind_chk", sql`${t.kind} in ('income','expense')`),
    check("transactions_amount_chk", sql`${t.amount} >= 0`),
  ],
);

export const profiles = pgTable("profiles", {
  userId: uuid("user_id").primaryKey(),
  data: jsonb("data").notNull().default({}),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** "แบบ" ที่ผู้ใช้สร้างจากตัวช่วย ภ.ง.ด.90/91 (ภาพนิ่งของตัวเลข + ผลคำนวณ) สร้างได้ไม่เกิน 3 แบบต่อผู้ใช้ */
export const filings = pgTable(
  "filings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull(),
    name: text("name").notNull(),
    form: text("form").notNull(),
    taxYear: integer("tax_year").notNull(),
    snapshot: jsonb("snapshot").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("filings_user").on(t.userId, t.createdAt), check("filings_form_chk", sql`${t.form} in ('90','91')`)],
);