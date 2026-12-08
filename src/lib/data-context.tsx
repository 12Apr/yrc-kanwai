"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { clearLegacy, createStore, readLegacy, type DataStore } from "./store";
import { getSupabase, hasSupabase } from "./supabase";
import { seedData } from "./seed";
import { DEFAULT_PROFILE, type Profile, type Tx } from "./types";

type Ctx = {
  ready: boolean;
  txs: Tx[];
  profile: Profile;
  addTx: (t: Omit<Tx, "id">) => Promise<void>;
  updateTx: (id: string, patch: Partial<Tx>) => Promise<void>;
  removeTx: (id: string) => Promise<void>;
  saveProfile: (p: Profile) => Promise<void>;
  loadDemo: () => Promise<void>;
  resetAll: () => Promise<void>;
  signOut: () => Promise<void>;
  /** โหลดข้อมูลใหม่ (เช่น หลังล็อกอิน) คืนโปรไฟล์ หรือ null ถ้ายังไม่ได้ล็อกอิน */
  reload: () => Promise<Profile | null>;
};

const DataCtx = createContext<Ctx | null>(null);
export const useData = () => {
  const c = useContext(DataCtx);
  if (!c) throw new Error("useData outside provider");
  return c;
};

export function DataProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const storeRef = useRef<DataStore | null>(null);
  const [ready, setReady] = useState(false);
  const [txs, setTxs] = useState<Tx[]>([]);
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);

  const load = useCallback(async (): Promise<Profile | null> => {
    const s = (storeRef.current ??= createStore());
    const { data } = hasSupabase ? await getSupabase().auth.getSession() : { data: { session: null } };
    if (!data.session) {
      setReady(true);
      if (path !== "/login") router.replace("/login");
      return null;
    }
    let [t, p] = await Promise.all([s.list(), s.getProfile()]);
    // ย้ายข้อมูลเก่าจาก localStorage เข้าฐานข้อมูลครั้งเดียว (เฉพาะบัญชีที่ยังว่าง) แล้วลบของเก่าทิ้ง
    const legacy = readLegacy();
    if (legacy) {
      if (!t.length && !p.onboarded) {
        if (legacy.txs.length) await s.addMany(legacy.txs);
        if (legacy.profile) await s.saveProfile(legacy.profile);
        [t, p] = await Promise.all([s.list(), s.getProfile()]);
      }
      clearLegacy();
    }
    setTxs(t.sort((a, b) => (a.date < b.date ? 1 : -1)));
    setProfile(p);
    setReady(true);
    if (path === "/login") router.replace(p.onboarded ? "/" : "/onboarding");
    else if (!p.onboarded && path !== "/onboarding") router.replace("/onboarding");
    return p;
  }, [path, router]);
  const loadRef = useRef(load);
  loadRef.current = load;

  useEffect(() => {
    load();
    // โหลดครั้งเดียวตอนเปิดแอป และโหลดใหม่เมื่อเปลี่ยนเส้นทางที่ต้องตรวจ onboarding
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const store = () => (storeRef.current ??= createStore());
  const sortDesc = (a: Tx[]) => a.sort((x, y) => (x.date < y.date ? 1 : -1));

  const value = useMemo<Ctx>(
    () => ({
      ready,
      txs,
      profile,
      async addTx(t) {
        const x = await store().add(t);
        setTxs((p) => sortDesc([x, ...p]));
      },
      async updateTx(id, patch) {
        await store().update(id, patch);
        setTxs((p) => p.map((x) => (x.id === id ? { ...x, ...patch } : x)));
      },
      async removeTx(id) {
        await store().remove(id);
        setTxs((p) => p.filter((x) => x.id !== id));
      },
      async saveProfile(p) {
        await store().saveProfile(p);
        setProfile(p);
      },
      async loadDemo() {
        const { profile: sp, txs: st } = seedData();
        await store().clear();
        await store().addMany(st);
        await store().saveProfile(sp);
        setTxs(sortDesc(await store().list()));
        setProfile(sp);
      },
      async resetAll() {
        await store().clear();
        setTxs([]);
        setProfile(DEFAULT_PROFILE);
        router.replace("/onboarding");
      },
      async signOut() {
        if (hasSupabase) await getSupabase().auth.signOut();
        setTxs([]);
        setProfile(DEFAULT_PROFILE);
        router.replace("/login");
      },
      reload: () => loadRef.current(),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, txs, profile],
  );

  return <DataCtx.Provider value={value}>{children}</DataCtx.Provider>;
}