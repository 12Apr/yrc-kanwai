import { getSupabase } from "./supabase";
import { DEFAULT_PROFILE, type Profile, type Tx } from "./types";

/** ชั้นเก็บข้อมูล: เรียก /api/* (Drizzle + Postgres) พร้อม access token ของผู้ใช้ที่ล็อกอินด้วย Google */
export interface DataStore {
  list(): Promise<Tx[]>;
  add(t: Omit<Tx, "id">): Promise<Tx>;
  addMany(ts: Omit<Tx, "id">[]): Promise<void>;
  update(id: string, patch: Partial<Tx>): Promise<void>;
  remove(id: string): Promise<void>;
  getProfile(): Promise<Profile>;
  saveProfile(p: Profile): Promise<void>;
  clear(): Promise<void>;
}

export async function api<T>(path: string, method = "GET", body?: unknown, retried = false): Promise<T> {
  const sb = getSupabase();
  const { data } = await sb.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("not signed in");
  const res = await fetch(path, {
    method,
    headers: { authorization: `Bearer ${token}`, ...(body !== undefined ? { "content-type": "application/json" } : {}) },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  // token หมดอายุ → ขอ token ใหม่แล้วลองอีกครั้งเดียว
  if (res.status === 401 && !retried) {
    const r = await sb.auth.refreshSession();
    if (r.data.session) return api<T>(path, method, body, true);
  }
  if (!res.ok) throw new Error(`${method} ${path} → ${res.status}`);
  return res.json() as Promise<T>;
}

export function createStore(): DataStore {
  return {
    async list() {
      return (await api<{ txs: Tx[] }>("/api/tx")).txs;
    },
    async add(t) {
      return (await api<{ txs: Tx[] }>("/api/tx", "POST", { tx: t })).txs[0];
    },
    async addMany(ts) {
      for (let i = 0; i < ts.length; i += 500) await api("/api/tx", "POST", { txs: ts.slice(i, i + 500) });
    },
    async update(id, patch) {
      const { id: _id, ...rest } = patch;
      void _id;
      await api(`/api/tx/${id}`, "PATCH", rest);
    },
    async remove(id) {
      await api(`/api/tx/${id}`, "DELETE");
    },
    async getProfile() {
      const { profile } = await api<{ profile: Partial<Profile> | null }>("/api/profile");
      return { ...DEFAULT_PROFILE, ...(profile ?? {}) };
    },
    async saveProfile(p) {
      await api("/api/profile", "PUT", { profile: p });
    },
    async clear() {
      await api("/api/me", "DELETE");
    },
  };
}

/** ข้อมูลเก่าที่เคยเก็บใน localStorage (ก่อนย้ายมาใช้ฐานข้อมูล) */
const LEGACY_TX = "ruko.txs.v1";
const LEGACY_PROFILE = "ruko.profile.v1";
export function readLegacy(): { txs: Omit<Tx, "id">[]; profile: Profile | null } | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const t = localStorage.getItem(LEGACY_TX);
    const p = localStorage.getItem(LEGACY_PROFILE);
    if (!t && !p) return null;
    const txs = (t ? JSON.parse(t) : []) as Tx[];
    return { txs: txs.map(({ id: _id, ...x }) => (void _id, x)), profile: p ? { ...DEFAULT_PROFILE, ...JSON.parse(p) } : null };
  } catch {
    return null;
  }
}
export function clearLegacy() {
  try {
    localStorage.removeItem(LEGACY_TX);
    localStorage.removeItem(LEGACY_PROFILE);
  } catch {}
}