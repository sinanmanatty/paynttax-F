import { useCallback, useEffect, useRef, useState } from "react";
import { useAuthStore } from "../../../store/authStore";
import { getTenantId, isNetworkFailure, setTerminalId } from "../../../offline/offlineBilling";
import {
  addTillCash,
  closeTill,
  getTillCounters,
  getTillCurrent,
  openTill,
  type TillCounter,
  type TillShift,
} from "../../../services/billing/tillService";

/**
 * The POS side of billing counters (2026-12-25), like the registers and sessions of Zoho POS.
 *
 * A company that has added counters (Inventory, Counters) bills on them: the cashier opens a counter with the cash in
 * its drawer, every bill carries that shift, and the cashier closes the counter by counting the cash. A company with
 * no counters never sees any of this and the POS works as before.
 *
 * Without internet the POS keeps billing: the open shift is remembered on this computer and its bills sync later. A
 * counter cannot be opened or closed offline, and a sale is never blocked because the counter could not be checked.
 */
export const TILL_COUNTER_KEY = "paynttax.till.counter";

const shiftKey = (tenant: number | null, role: string | null, userId: number | null) =>
  tenant && role && userId ? `paynttax.till.shift.${tenant}.${role}:${userId}` : null;

function readJson<T>(key: string | null): T | null {
  if (!key) return null;
  try {
    return JSON.parse(localStorage.getItem(key) || "null") as T | null;
  } catch {
    return null;
  }
}

function writeJson(key: string | null, value: unknown) {
  if (!key) return;
  try {
    if (value == null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or blocked: the POS still works online */
  }
}

/** This computer's counter, remembered per company so the open dialog can preselect it. */
export function rememberedCounterId(): number | null {
  const saved = readJson<Record<string, number>>(TILL_COUNTER_KEY);
  const tenant = getTenantId();
  return tenant && saved ? Number(saved[String(tenant)]) || null : null;
}

function rememberCounter(counterId: number) {
  const tenant = getTenantId();
  if (!tenant) return;
  const saved = readJson<Record<string, number>>(TILL_COUNTER_KEY) || {};
  writeJson(TILL_COUNTER_KEY, { ...saved, [String(tenant)]: counterId });
}

type Options = {
  online: boolean;
  /** Bills saved offline and not yet on the server: closing waits for them, or the count would miss them. */
  pendingOffline: number;
  onTerminalChange?: (terminalId: string) => void;
};

export function useTill({ online, pendingOffline, onTerminalChange }: Options) {
  const role = useAuthStore((state) => state.role);
  const userId = useAuthStore((state) => state.userId);
  const key = shiftKey(getTenantId(), role, userId);
  const [counters, setCounters] = useState<TillCounter[] | null>(null);
  const [shift, setShiftState] = useState<TillShift | null>(() => readJson<TillShift>(key));
  const [loaded, setLoaded] = useState(false);
  const terminalRef = useRef(onTerminalChange);
  terminalRef.current = onTerminalChange;

  const setShift = useCallback((next: TillShift | null) => {
    setShiftState(next);
    writeJson(key, next && next.status === "open" ? next : null);
  }, [key]);

  const refresh = useCallback(async () => {
    try {
      const [list, current] = await Promise.all([getTillCounters(), getTillCurrent()]);
      setCounters(list);
      setShift(current);
    } catch (error) {
      if (!isNetworkFailure(error)) setCounters((prev) => prev ?? []);   // a server refusal: no counters here
    } finally {
      setLoaded(true);
    }
  }, [setShift]);

  useEffect(() => {
    if (online) void refresh();
    else setLoaded(true);
  }, [online, refresh]);

  // A counter can be closed from another screen (the admin closes it): look again now and then while one is open.
  const hasOpenShift = shift?.status === "open";
  useEffect(() => {
    if (!online || !hasOpenShift) return;
    const again = () => {
      if (typeof document === "undefined" || document.visibilityState !== "hidden") void refresh();
    };
    const timer = window.setInterval(again, 120_000);
    window.addEventListener("focus", again);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", again);
    };
  }, [online, hasOpenShift, refresh]);

  // Offline bill numbers carry the counter code: the terminal id follows the open counter.
  useEffect(() => {
    const code = shift?.status === "open" ? shift.counter_code : null;
    if (code && setTerminalId(code)) terminalRef.current?.(code.toUpperCase());
  }, [shift?.status, shift?.counter_code]);

  const activeCounters = (counters ?? []).filter((c) => c.is_active && Boolean(c.code));
  const enabled = activeCounters.length > 0 || shift?.status === "open";
  const openShift = shift?.status === "open" ? shift : null;

  const open = useCallback(async (counterId: number, openingCash: number, notes?: string) => {
    const opened = await openTill({ counter_id: counterId, opening_float: openingCash, notes });
    rememberCounter(counterId);
    setShift(opened);
    void refresh();
    return opened;
  }, [refresh, setShift]);

  const moveCash = useCallback(async (type: "payin" | "drop", amount: number, reason?: string) => {
    if (!openShift) throw new Error("No open counter");
    await addTillCash(openShift.id, { type, amount, reason });
    const current = await getTillCurrent();
    setShift(current);
    return current;
  }, [openShift, setShift]);

  const close = useCallback(async (counted: number, notes?: string) => {
    if (!openShift) throw new Error("No open counter");
    const closed = await closeTill(openShift.id, { closing_counted: counted, notes });
    setShift(null);
    void refresh();
    return closed;
  }, [openShift, refresh, setShift]);

  const reloadShift = useCallback(async () => {
    if (!online) return openShift;
    const current = await getTillCurrent();
    setShift(current);
    return current;
  }, [online, openShift, setShift]);

  return {
    /** Counters exist for this branch (or this user has one open): billing goes through a counter. */
    enabled,
    loaded,
    counters: counters ?? [],
    activeCounters,
    shift: openShift,
    /** Online, counters exist and none is open by this user: Pay asks to open one first. */
    needsOpen: enabled && loaded && online && !openShift,
    /** Closing is safe only online and after every offline bill has synced. */
    closeBlockedReason: !online
      ? "You are offline. Close the counter when the internet is back."
      : pendingOffline > 0
        ? `${pendingOffline} offline bill(s) are still syncing. Close the counter after they sync.`
        : null,
    refresh,
    reloadShift,
    open,
    moveCash,
    close,
  };
}

export type TillState = ReturnType<typeof useTill>;
