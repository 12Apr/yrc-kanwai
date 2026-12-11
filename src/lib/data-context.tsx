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
  reload: () => Promise<Profile | null>;
  saving: boolean;
  blocking: string | null;
  redirecting: boolean;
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
  const [pending, setPending] = useState(0);
  const [blocking, setBlocking] = useState<string | null>(null);
  const [redirecting, setRedirecting] = useState(false);

  const load = useCallback(async (): Promise<Profile | null> => {
    const s = (storeRef.current ??= createStore());
    const { data } = hasSupabase ? await getSupabase().auth.getSession() : { data: { session: null } };
    if (!data.session) {
      setReady(true);
      if (path !== "/login") router.replace("/login");
      return null;
    }
    let t: Tx[];
    let p: Profile;
    try {
      [t, p] = await Promise.all([s.list(), s.getProfile()]);
    } catch (e) {
      if (e instanceof Error && e.message === "not signed in") {
        setReady(true);
        if (path !== "/login") router.replace("/login");
        return null;
      }
      throw e;
    }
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
    if (path === "/login") setRedirecting(true);
    setReady(true);
    if (path === "/login") router.replace(p.onboarded ? "/" : "/onboarding");
    else if (!p.onboarded && path !== "/onboarding") router.replace("/onboarding");
    return p;
  }, [path, router]);
  const loadRef = useRef(load);
  loadRef.current = load;

  useEffect(() => {
    if (path !== "/login") setRedirecting(false);
  }, [path]);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const store = () => (storeRef.current ??= createStore());
  const guard = async (fn: () => Promise<void>) => {
    setPending((n) => n + 1);
    try {
      await fn();
    } catch (e) {
      if (e instanceof Error && e.message === "not signed in") {
        setTxs([]);
        router.replace("/login");
        return;
      }
      throw e;
    } finally {
      setPending((n) => n - 1);
    }
  };
  const blockWith = async (label: string, fn: () => Promise<void>) => {
    setBlocking(label);
    try {
      await fn();
    } finally {
      setBlocking(null);
    }
  };
  const sortDesc = (a: Tx[]) => a.sort((x, y) => (x.date < y.date ? 1 : -1));

  const value = useMemo<Ctx>(
    () => ({
      ready,
      txs,
      profile,
      addTx: (t) =>
        guard(async () => {
          const x = await store().add(t);
          setTxs((p) => sortDesc([x, ...p]));
        }),
      updateTx: (id, patch) =>
        guard(async () => {
          await store().update(id, patch);
          setTxs((p) => p.map((x) => (x.id === id ? { ...x, ...patch } : x)));
        }),
      removeTx: (id) =>
        guard(async () => {
          await store().remove(id);
          setTxs((p) => p.filter((x) => x.id !== id));
        }),
      saveProfile: (p) =>
        guard(async () => {
          await store().saveProfile(p);
          setProfile(p);
        }),
      loadDemo: () =>
        blockWith("กำลังโหลดข้อมูลตัวอย่าง", async () => {
          const { profile: sp, txs: st } = seedData();
          await store().clear();
          await store().addMany(st);
          await store().saveProfile(sp);
          setTxs(sortDesc(await store().list()));
          setProfile(sp);
        }),
      resetAll: () =>
        blockWith("กำลังลบข้อมูลทั้งหมด", async () => {
          await store().clear();
          setTxs([]);
          setProfile(DEFAULT_PROFILE);
          router.replace("/onboarding");
        }),
      signOut: () =>
        blockWith("กำลังออกจากระบบ", async () => {
          if (hasSupabase) await getSupabase().auth.signOut();
          setTxs([]);
          setProfile(DEFAULT_PROFILE);
          router.replace("/login");
        }),
      reload: () => loadRef.current(),
      saving: pending > 0,
      blocking,
      redirecting,
    }),
    [ready, txs, profile, pending, blocking, redirecting],
  );

  return <DataCtx.Provider value={value}>{children}</DataCtx.Provider>;
}