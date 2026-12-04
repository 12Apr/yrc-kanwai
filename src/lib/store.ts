import { getSupabase, hasSupabase } from "./supabase";
import { DEFAULT_PROFILE, type Profile, type Tx } from "./types";

/** ชั้นเก็บข้อมูล: Supabase (มี env) หรือ localStorage (โหมดเดโม) */
export interface DataStore {
  mode: "local" | "supabase";
  list(): Promise<Tx[]>;
  add(t: Omit<Tx, "id">): Promise<Tx>;
  addMany(ts: Omit<Tx, "id">[]): Promise<void>;
  update(id: string, patch: Partial<Tx>): Promise<void>;
  remove(id: string): Promise<void>;
  getProfile(): Promise<Profile>;
  saveProfile(p: Profile): Promise<void>;
  clear(): Promise<void>;
}

const TX_KEY = "ruko.txs.v1";
const PROFILE_KEY = "ruko.profile.v1";
const uid = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Math.random()).slice(2));

function localStore(): DataStore {
  const read = (): Tx[] => {
    try {
      return JSON.parse(localStorage.getItem(TX_KEY) || "[]");
    } catch {
      return [];
    }
  };
  const write = (t: Tx[]) => localStorage.setItem(TX_KEY, JSON.stringify(t));
  return {
    mode: "local",
    async list() {
      return read();
    },
    async add(t) {
      const x = { ...t, id: uid() };
      write([x, ...read()]);
      return x;
    },
    async addMany(ts) {
      write([...ts.map((t) => ({ ...t, id: uid() })), ...read()]);
    },
    async update(id, patch) {
      write(read().map((x) => (x.id === id ? { ...x, ...patch } : x)));
    },
    async remove(id) {
      write(read().filter((x) => x.id !== id));
    },
    async getProfile() {
      try {
        const raw = localStorage.getItem(PROFILE_KEY);
        return raw ? { ...DEFAULT_PROFILE, ...JSON.parse(raw) } : { ...DEFAULT_PROFILE };
      } catch {
        return { ...DEFAULT_PROFILE };
      }
    },
    async saveProfile(p) {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(p));
    },
    async clear() {
      localStorage.removeItem(TX_KEY);
      localStorage.removeItem(PROFILE_KEY);
    },
  };
}

type Row = {
  id: string;
  kind: "income" | "expense";
  amount: number;
  category: string;
  date: string;
  income_type: Tx["incomeType"] | null;
  note: string | null;
  withheld: number | null;
};
const fromRow = (r: Row): Tx => ({
  id: r.id,
  kind: r.kind,
  amount: Number(r.amount),
  category: r.category,
  date: r.date,
  incomeType: r.income_type ?? undefined,
  note: r.note ?? undefined,
  withheld: r.withheld ? Number(r.withheld) : undefined,
});
const toRow = (t: Partial<Tx>) => ({
  ...(t.kind !== undefined && { kind: t.kind }),
  ...(t.amount !== undefined && { amount: t.amount }),
  ...(t.category !== undefined && { category: t.category }),
  ...(t.date !== undefined && { date: t.date }),
  ...(t.incomeType !== undefined && { income_type: t.incomeType }),
  ...(t.note !== undefined && { note: t.note }),
  ...(t.withheld !== undefined && { withheld: t.withheld }),
});

function supabaseStore(): DataStore {
  const sb = getSupabase();
  return {
    mode: "supabase",
    async list() {
      const { data, error } = await sb.from("transactions").select("*").order("date", { ascending: false });
      if (error) throw error;
      return (data as Row[]).map(fromRow);
    },
    async add(t) {
      const { data, error } = await sb.from("transactions").insert(toRow(t)).select().single();
      if (error) throw error;
      return fromRow(data as Row);
    },
    async addMany(ts) {
      const { error } = await sb.from("transactions").insert(ts.map(toRow));
      if (error) throw error;
    },
    async update(id, patch) {
      const { error } = await sb.from("transactions").update(toRow(patch)).eq("id", id);
      if (error) throw error;
    },
    async remove(id) {
      const { error } = await sb.from("transactions").delete().eq("id", id);
      if (error) throw error;
    },
    async getProfile() {
      const { data } = await sb.from("profiles").select("data").maybeSingle();
      return { ...DEFAULT_PROFILE, ...((data?.data as Partial<Profile>) ?? {}) };
    },
    async saveProfile(p) {
      const { data: u } = await sb.auth.getUser();
      const { error } = await sb.from("profiles").upsert({ user_id: u.user!.id, data: p });
      if (error) throw error;
    },
    async clear() {
      await sb.from("transactions").delete().neq("id", "00000000-0000-0000-0000-000000000000");
      await sb.from("profiles").delete().neq("user_id", "00000000-0000-0000-0000-000000000000");
    },
  };
}

export function createStore(): DataStore {
  return hasSupabase ? supabaseStore() : localStore();
}
