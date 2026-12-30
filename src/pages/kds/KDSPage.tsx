// Kitchen Display Screen -- station-scoped KOT item queue for a
// kitchen_staff user (users.assigned_kitchen_id). Every not-yet-completed
// item across every open KOT whose Product was assigned to this station
// (KOTItem.kitchen_id snapshot -- see backend
// repository/billing/KotRepository.py::get_kitchen_queue). Asks the server
// every 2.5 s, and at once when the connection or the tab comes back
// (utils/kdsPolling.ts).
//
// 2026-09-02: added live elapsed-time timers with caution/critical color
// stages, per-item status cycling (Pending -> Cooking -> Ready), ticket
// Hold, counters per stage, a grid layout selector, and
// synthesized audio alerts. Hold and the caution/critical thresholds are
// backend-persisted (KOT.is_held, Kitchen.caution_minutes/critical_minutes
// -- migration 20260902f_add_kds_hold_and_thresholds); the layout choice
// is a per-terminal preference kept in localStorage only, same convention
// as the print-settings pages in this codebase.
//
// 2026-12-29: the bar holds only what a cook uses during service (which
// kitchen, how many tickets at which stage, Recall). What is set once per
// screen is in one menu (KdsScreenMenu), what is rare on a ticket is
// behind its three dots (KdsTicket). A button for a list that can be empty
// (sold out, old tickets, on hold) is there only while the list is not.
import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Home, VolumeX, X } from "lucide-react";
import { buildAllDaySummary } from "../../utils/kdsAllDay";
import {
  byPriority, isOldTicket, matchesOrderFilter, ORDER_FILTERS, orderModeStyle, ticketFlags, ticketLabel, ticketStage,
  type OrderFilter, type TicketStage,
} from "../../utils/kdsTickets";
import { isKdsStale, kdsPollDelay } from "../../utils/kdsPolling";
import { useUiClickSound } from "../../hooks/useUiClickSound";
import { useAuthStore } from "../../store/authStore";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import KdsMenu from "./KdsMenu";
import KdsExpoView from "./KdsExpoView";
import KdsScreenMenu, { type Layout } from "./KdsScreenMenu";
import KdsTicket, { type KOT, type KOTItem, type Thresholds } from "./KdsTicket";
import { useKotPrint } from "../../hooks/useKotPrint";
import { useKotReprint } from "../../hooks/useKotReprint";
import { kotReprintData } from "../../utils/kotReprint";
import KdsRefireTickets, { type KitchenRefire } from "./KdsRefireTickets";
import {
  getKitchenQueue,
  getKitchens,
  updateKotItemStatus,
  setKotHold,
  bumpKitchenTicket,
  recallKitchenTicket,
  setRefireReady,
  setKotFlags,
  setSoldOut,
  getClearedKitchenTickets,
  getKdsSettings,
  updateKdsSettings,
} from "../../services/creations/kotMasterService";

// FastAPI's `detail` is a plain string for handler-raised HTTPExceptions
// (400/403/etc across this codebase) but a LIST of Pydantic error objects
// ({type, loc, msg, input}) for a 422 request-validation failure -- never
// render `detail` directly, or React throws trying to mount an object as
// a child.
function formatApiError(err: any, fallback: string): string {
  const detail = err?.response?.data?.detail;
  if (typeof detail === "string" && detail) return detail;
  if (Array.isArray(detail) && detail.length > 0) {
    return detail
      .map((d) => (typeof d === "string" ? d : d?.msg || JSON.stringify(d)))
      .join("; ");
  }
  return fallback;
}

function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

type LineStatus = "pending" | "in_progress" | "completed" | "cancelled";

export type CancellationAlertItem = {
  item_id?: number;
  product_name: string;
  qty: number;
  unit: string;
};

export type CancellationAlert = {
  id: number;
  kot_id: number;
  kot_no: string;
  event_type: "full_kot" | "item" | "refire";
  table_name: string;
  order_type: string | null;
  items: CancellationAlertItem[];
  reason: string;
  actor_id: number | null;
  actor_name: string;
  created_at: string | null;
};

const ALERT_LABEL = { full_kot: "KOT CANCELLED", item: "ITEM VOIDED", refire: "REFIRE CANCELLED" } as const;

type ClearedTicket = Pick<KOT, "id" | "kot_no" | "table_name" | "order_type_name" | "order_meta_json"> & {
  cleared_at: string;
  items: { id: number; product_name: string; qty: number; unit: string }[];
};

type SoldOutItem = { product_id: number; product_name: string; since: string };

const NEXT_STATUS: Record<string, LineStatus> = {
  pending: "in_progress",
  in_progress: "completed",
};

const STAGES: { key: TicketStage | "all"; label: string }[] = [
  { key: "all", label: "All" },
  { key: "pending", label: "Pending" },
  { key: "cooking", label: "Cooking" },
  { key: "ready", label: "Ready" },
  { key: "held", label: "On hold" },
];

const GRID_CLASS: Record<Layout, string> = {
  "2": "grid grid-cols-1 sm:grid-cols-2 gap-4",
  "3": "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4",
  "4": "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4",
  scroll: "flex flex-col gap-3 max-w-3xl",
};

const LAYOUT_STORAGE_KEY = "kds:layout";
const MUTE_STORAGE_KEY = "kds:muted";
const VIEW_STORAGE_KEY = "kds:view";
const DEFAULT_THRESHOLDS: Thresholds = { caution_minutes: 5, critical_minutes: 10 };

function getKdsTenantBranchScope(): string {
  try {
    const user = JSON.parse(localStorage.getItem("user") || "null");
    return `${user?.admin_id ?? user?.id ?? "none"}:${user?.branch_id ?? "none"}`;
  } catch {
    return "none:none";
  }
}

const readStored = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const store = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // per-terminal convenience only
  }
};

function loadStoredLayout(): Layout {
  try {
    const v = localStorage.getItem(LAYOUT_STORAGE_KEY);
    if (v === "2" || v === "3" || v === "4" || v === "scroll") return v;
  } catch {
    // localStorage unavailable (private mode etc) -- fall through to default
  }
  return "4";
}

// "Nos" is this codebase's generic count unit (see kotMasterService.ts /
// KOTItem.unit) -- showing it reads as noise ("1 Nos x Pizza"). Real units
// (Kg, Ltr, Plate, ...) still matter and stay on screen.
const GENERIC_UNITS = new Set(["nos", "no", "no.", "pcs", "pc", "unit", "units", "number", "base unit", "each", ""]);

function formatItemLine(item: { qty: number; unit: string; product_name: string }): string {
  const unit = (item.unit || "").trim();
  if (GENERIC_UNITS.has(unit.toLowerCase())) {
    return `${item.qty}\u00d7 ${item.product_name}`;
  }
  return `${item.qty} ${unit} \u00d7 ${item.product_name}`;
}

function formatElapsed(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  // A ticket left open for a day or more reads as days + hours ("24d 22h"), not "598:07:54".
  if (h >= 24) return `${Math.floor(h / 24)}d ${h % 24}h`;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export default function KDSPage() {
  const navigate = useNavigate();
  const role = useAuthStore((state) => state.role);
  const userId = useAuthStore((state) => state.userId);
  const assignedKitchenId = useAuthStore((state) => state.assignedKitchenId);
  const acknowledgmentKey = `kds:acknowledged_cancellations:${getKdsTenantBranchScope()}:${role}:${userId}:${assignedKitchenId}`;
  const [stageFilter, setStageFilter] = useState<TicketStage | "all">("all");
  const [orderFilter, setOrderFilter] = useState<OrderFilter>("all");
  // "station": what one kitchen has to cook. "expo": every station of a ticket together, for the runner.
  const [view, setView] = useState<"station" | "expo">(() => (readStored(VIEW_STORAGE_KEY) === "expo" ? "expo" : "station"));
  const [soldOut, setSoldOutList] = useState<SoldOutItem[]>([]);
  const [soldOutOpen, setSoldOutOpen] = useState(false);
  const [confirmSoldOut, setConfirmSoldOut] = useState<{ product_id: number; product_name: string } | null>(null);
  const [busyFlagId, setBusyFlagId] = useState<number | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [kots, setKots] = useState<KOT[]>([]);
  const [refires, setRefires] = useState<KitchenRefire[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null); // a tap that failed
  const [loadError, setLoadError] = useState<string | null>(null); // the last question to the server that failed
  const [busyItemId, setBusyItemId] = useState<number | null>(null);
  const [busyHoldId, setBusyHoldId] = useState<number | null>(null);
  const [busyTicketId, setBusyTicketId] = useState<number | null>(null);
  const [recallOpen, setRecallOpen] = useState(false);
  const [busyRefireId, setBusyRefireId] = useState<number | null>(null);
  const [cleared, setCleared] = useState<ClearedTicket[] | null>(null);
  const [clearedRefires, setClearedRefires] = useState<KitchenRefire[]>([]);
  const [oldOpen, setOldOpen] = useState(false);
  const [confirmClearOld, setConfirmClearOld] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [layout, setLayout] = useState<Layout>(loadStoredLayout);

  // An admin has no assigned kitchen, so the screen asks which station to show (remembered per terminal).
  const needsKitchenPicker = !assignedKitchenId && role === "admin";
  const [kitchens, setKitchens] = useState<{ id: number; name: string; branch_name?: string | null }[]>([]);
  const [pickedKitchenId, setPickedKitchenId] = useState<number | null>(() => {
    try {
      return Number(localStorage.getItem("kds:pickedKitchen")) || null;
    } catch {
      return null;
    }
  });
  useEffect(() => {
    if (!needsKitchenPicker) return;
    getKitchens()
      .then((res) => {
        const rows = res.data?.data ?? res.data ?? [];
        const list = Array.isArray(rows)
          ? rows.map((k: any) => ({ id: k.id, name: k.name, branch_name: k.branch_name }))
          : [];
        setKitchens(list);
        // Auto-select the sole kitchen so reloading never shows a misleading "empty queue" screen.
        if (list.length === 1) {
          setPickedKitchenId((prev) => {
            if (prev != null) return prev;
            try {
              localStorage.setItem("kds:pickedKitchen", String(list[0].id));
            } catch {
              /* per-terminal convenience only */
            }
            return list[0].id;
          });
        }
      })
      .catch(() => setKitchens([]));
  }, [needsKitchenPicker]);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  const toggleFullscreen = () => {
    // A browser may refuse (iPhone, or a page inside another one): the screen then stays as it is.
    const change = document.fullscreenElement ? document.exitFullscreen?.() : document.documentElement.requestFullscreen?.();
    change?.catch(() => undefined);
  };

  const [thresholds, setThresholds] = useState(DEFAULT_THRESHOLDS);
  const [stationName, setStationName] = useState<string | null>(null); // of a login that has one kitchen

  const sound = useUiClickSound();
  // Remembered per terminal: a screen next to the pass can stay quiet while the one at the grill rings.
  const [muted, setMuted] = useState(() => readStored(MUTE_STORAGE_KEY) === "1");
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const soundRef = useRef(sound);
  soundRef.current = sound;
  const playNewOrder = useCallback(() => {
    if (!mutedRef.current) soundRef.current.playNewOrder();
  }, []);
  const playClick = () => {
    if (!muted) sound.playClick();
  };
  const toggleMute = () => {
    store(MUTE_STORAGE_KEY, muted ? "0" : "1");
    setMuted(!muted);
  };
  const switchView = (next: "station" | "expo") => {
    store(VIEW_STORAGE_KEY, next);
    setView(next);
  };
  const { printKot } = useKotPrint();
  const reprint = useKotReprint(printKot);
  const knownIdsRef = useRef<Set<number> | null>(null);

  const [cancellationAlerts, setCancellationAlerts] = useState<CancellationAlert[]>([]);
  const acknowledgedIdsRef = useRef<Set<number>>(new Set());
  const knownCancellationIdsRef = useRef<Set<number> | null>(null);
  const pollInFlightRef = useRef(false);
  const reloadAfterPollRef = useRef(false);
  const loadRef = useRef<() => Promise<void>>(async () => undefined);
  const versionRef = useRef<string | null>(null); // the server state on screen
  const failuresRef = useRef(0); // failed questions in a row
  const [lastAnswerAt, setLastAnswerAt] = useState<number | null>(null); // null: this station was never loaded
  const stationRef = useRef(pickedKitchenId);
  stationRef.current = pickedKitchenId;

  useEffect(() => {
    acknowledgedIdsRef.current = new Set();
    knownCancellationIdsRef.current = null;
    versionRef.current = null; // the alerts are rebuilt from the next full answer
    setCancellationAlerts([]);
    try {
      const stored = sessionStorage.getItem(acknowledgmentKey);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          acknowledgedIdsRef.current = new Set(parsed);
        }
      }
    } catch {}
  }, [acknowledgmentKey]);

  const acknowledgeAlert = (id: number) => {
    acknowledgedIdsRef.current.add(id);
    try {
      sessionStorage.setItem(
        acknowledgmentKey,
        JSON.stringify(Array.from(acknowledgedIdsRef.current)),
      );
    } catch {}
    setCancellationAlerts((prev) => prev.filter((a) => a.id !== id));
  };

  // afterChange: this screen just changed a ticket. A poll already on its way may hold the old state, so load again
  // once it lands instead of showing a finished ticket until the next poll.
  const load = useCallback(async (afterChange = false) => {
    if (pollInFlightRef.current) {
      if (afterChange) reloadAfterPollRef.current = true;
      return;
    }
    if (view === "expo") {
      setLoading(false); // the pass has its own question
      return;
    }
    if (needsKitchenPicker && !pickedKitchenId) {
      setKots([]);
      setRefires([]);
      setLoadError(null);
      setLoading(false);
      return;
    }
    pollInFlightRef.current = true;
    try {
      const res = await getKitchenQueue(needsKitchenPicker ? pickedKitchenId : null, versionRef.current);
      if (stationRef.current !== pickedKitchenId) return; // the answer of the station shown before
      failuresRef.current = 0;
      setLastAnswerAt(Date.now());
      setLoadError(null);
      if (res.data?.unchanged) return;
      versionRef.current = res.data?.version ?? null;
      const data: KOT[] = res.data?.data ?? [];
      const again: KitchenRefire[] = res.data?.refires ?? [];
      setKots(data);
      setRefires(again);
      setSoldOutList(res.data?.sold_out ?? []);

      // Handle cancellation alerts
      const incomingCancellations: CancellationAlert[] = res.data?.cancellations ?? [];
      const unack = incomingCancellations.filter(
        (c) => !acknowledgedIdsRef.current.has(c.id),
      );
      setCancellationAlerts(unack);

      // Edge-triggered chime for newly received cancellations
      const currentCancelIds = new Set(unack.map((c) => c.id));
      if (knownCancellationIdsRef.current) {
        let hasNewCancel = false;
        currentCancelIds.forEach((id) => {
          if (!knownCancellationIdsRef.current!.has(id)) hasNewCancel = true;
        });
        if (hasNewCancel) playNewOrder();
      }
      if (!knownCancellationIdsRef.current) knownCancellationIdsRef.current = new Set();
      currentCancelIds.forEach((id) => knownCancellationIdsRef.current!.add(id));

      // New-order chime -- edge-triggered on ids not seen on the previous
      // poll. Skipped on the very first load (knownIdsRef starts null) so
      // opening the KDS doesn't chime for the whole existing queue.
      const currentIds = new Set([...data.map((k) => k.id), ...again.map((r) => -r.id)]);
      if (knownIdsRef.current) {
        let hasNew = false;
        currentIds.forEach((id) => {
          if (!knownIdsRef.current!.has(id)) hasNew = true;
        });
        if (hasNew) playNewOrder();
      }
      knownIdsRef.current = currentIds;
    } catch (err: any) {
      failuresRef.current += 1;
      setLoadError(
        err?.response ? formatApiError(err, "Failed to load kitchen queue") : "Cannot reach the server. Trying again…",
      );
    } finally {
      pollInFlightRef.current = false;
      setLoading(false);
      if (reloadAfterPollRef.current || stationRef.current !== pickedKitchenId) {
        reloadAfterPollRef.current = false;
        void loadRef.current();
      }
    }
  }, [playNewOrder, needsKitchenPicker, pickedKitchenId, view]);

  useEffect(() => {
    loadRef.current = load;
  }, [load]);

  const loadThresholds = useCallback(async () => {
    if (needsKitchenPicker && !pickedKitchenId) return;
    try {
      const res = await getKdsSettings(needsKitchenPicker ? pickedKitchenId : null);
      const d = res.data?.data;
      if (d && stationRef.current === pickedKitchenId) {
        setThresholds({ caution_minutes: d.caution_minutes, critical_minutes: d.critical_minutes });
        setStationName(d.name || null);
      }
    } catch {
      // Keep defaults -- settings are a convenience, not required for the
      // queue itself to function.
    }
  }, [needsKitchenPicker, pickedKitchenId]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    versionRef.current = null; // another station: its state is not on screen yet
    const ask = async () => {
      clearTimeout(timer);
      await load();
      if (!stopped) {
        clearTimeout(timer);
        timer = setTimeout(ask, kdsPollDelay(failuresRef.current));
      }
    };
    // The browser slows timers down in a hidden tab, and nothing arrives offline: ask at once on the way back.
    const back = () => {
      if (document.visibilityState !== "hidden") void ask();
    };
    void ask();
    window.addEventListener("online", back);
    document.addEventListener("visibilitychange", back);
    return () => {
      stopped = true;
      clearTimeout(timer);
      window.removeEventListener("online", back);
      document.removeEventListener("visibilitychange", back);
    };
  }, [load]);

  useEffect(() => {
    void loadThresholds();
  }, [loadThresholds]);

  // The queue reloads every few seconds, so a failed tap has its own message, long enough to read.
  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(() => setError(null), 8000);
    return () => clearTimeout(timer);
  }, [error]);

  // Live per-second tick for the elapsed-time timers / color stages.
  useEffect(() => {
    const tickInterval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tickInterval);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(LAYOUT_STORAGE_KEY, layout);
    } catch {
      // ignore -- per-terminal convenience only
    }
  }, [layout]);

  const advance = async (kotId: number, item: KOTItem) => {
    const next = NEXT_STATUS[item.line_status];
    if (!next) return;
    setBusyItemId(item.id);
    try {
      await updateKotItemStatus(kotId, item.id, next);
      await load(true);
    } catch (err: any) {
      setError(formatApiError(err, "Failed to update item status"));
    } finally {
      setBusyItemId(null);
    }
  };

  // An admin sends the kitchen picked on screen; a kitchen login is bound to its own on the server.
  const stationId = needsKitchenPicker ? pickedKitchenId : null;

  const ticketAction = async (kotId: number, action: () => Promise<unknown>, failed: string): Promise<boolean> => {
    setBusyTicketId(kotId);
    try {
      await action();
      await load(true);
      return true;
    } catch (err: any) {
      await load(true); // another screen may have changed the ticket first
      setError(formatApiError(err, failed));
      return false;
    } finally {
      setBusyTicketId(null);
    }
  };

  const bump = (kotId: number) =>
    ticketAction(kotId, () => bumpKitchenTicket(kotId, stationId), "Failed to mark the ticket ready");

  const recall = (kotId: number, itemId?: number) =>
    ticketAction(kotId, () => recallKitchenTicket(kotId, stationId, itemId), "Failed to recall");

  const markRefire = async (r: KitchenRefire, ready: boolean): Promise<boolean> => {
    setBusyRefireId(r.id);
    try {
      await setRefireReady(r.kot_id, r.id, ready, stationId);
      await load(true);
      return true;
    } catch (err: any) {
      await load(true); // another screen, or the manager, may have changed it first
      setError(formatApiError(err, "Failed to update the refire"));
      return false;
    } finally {
      setBusyRefireId(null);
    }
  };

  const openRecall = async (open: boolean) => {
    setRecallOpen(open);
    if (!open) return;
    setCleared(null);
    try {
      const res = await getClearedKitchenTickets(stationId);
      setCleared(res.data?.data ?? []);
      setClearedRefires(res.data?.refires ?? []);
    } catch (err: any) {
      setRecallOpen(false);
      setError(formatApiError(err, "Failed to load finished tickets"));
    }
  };

  const toggleHold = async (k: KOT) => {
    setBusyHoldId(k.id);
    try {
      await setKotHold(k.id, !k.is_held);
      await load(true);
    } catch (err: any) {
      setError(formatApiError(err, "Failed to update hold state"));
    } finally {
      setBusyHoldId(null);
    }
  };

  const changeSoldOut = async (item: { product_id: number; product_name: string }, value: boolean) => {
    setConfirmSoldOut(null);
    try {
      await setSoldOut(item.product_id, value);
      await load(true);
    } catch (err: any) {
      setError(formatApiError(err, value ? "Failed to mark sold out" : "Failed to put the dish back on the menu"));
    }
  };

  const toggleRush = async (k: KOT) => {
    setBusyFlagId(k.id);
    try {
      await setKotFlags(k.id, { priority: ticketFlags(k).priority === "rush" ? null : "rush" });
      await load(true);
    } catch (err: any) {
      setError(formatApiError(err, "Failed to change the priority"));
    } finally {
      setBusyFlagId(null);
    }
  };

  const saveThresholds = async (next: Thresholds): Promise<boolean> => {
    try {
      await updateKdsSettings(next.caution_minutes, next.critical_minutes, stationId);
      setThresholds(next);
      return true;
    } catch (err: any) {
      setError(formatApiError(err, "Failed to save thresholds"));
      return false;
    }
  };

  // What this screen shows: one kitchen, or the pass with every kitchen.
  const chooseScreen = (value: string) => {
    if (value === "expo") {
      switchView("expo");
      return;
    }
    switchView("station");
    // The tickets on screen are of another kitchen, or from before the pass was open.
    knownIdsRef.current = null;
    knownCancellationIdsRef.current = null;
    setKots([]);
    setRefires([]);
    setLastAnswerAt(null);
    if (!needsKitchenPicker) return;
    const id = Number(value) || null;
    if (id !== pickedKitchenId) setThresholds(DEFAULT_THRESHOLDS); // until those of this kitchen are read
    setPickedKitchenId(id);
    try {
      if (id) localStorage.setItem("kds:pickedKitchen", String(id));
      else localStorage.removeItem("kds:pickedKitchen");
    } catch {
      /* per-terminal convenience only */
    }
  };

  // Tickets left over from an earlier shift go to their own list, so they do not push today's orders down.
  const oldTickets = kots.filter((k) => isOldTicket(k, now));
  const oldKey = oldTickets.map((k) => k.id).join(",");
  const current = useMemo(() => {
    const old = new Set(oldKey.split(","));
    return kots.filter((k) => !old.has(String(k.id)));
  }, [kots, oldKey]);

  const clearOldTickets = async () => {
    setConfirmClearOld(false);
    const done = await ticketAction(0, async () => {
      for (const k of oldTickets) await bumpKitchenTicket(k.id, stationId);
    }, "Failed to clear the old tickets");
    if (done) setOldOpen(false);
  };

  const ofType = useMemo(() => byPriority(current.filter((k) => matchesOrderFilter(k, orderFilter))), [current, orderFilter]);
  const stageCounts = useMemo(() => {
    const counts = { all: ofType.length, pending: 0, cooking: 0, ready: 0, held: 0 };
    ofType.forEach((k) => counts[ticketStage(k)]++);
    return counts;
  }, [ofType]);
  // "On hold" goes away with the last held ticket, and the screen is then not left on an empty list.
  const stage = stageFilter === "held" && stageCounts.held === 0 ? "all" : stageFilter;
  // The choice itself goes too: kept, it would come back with the next held ticket and hide every other order.
  useEffect(() => {
    if (stageCounts.held === 0) setStageFilter((chosen) => (chosen === "held" ? "all" : chosen));
  }, [stageCounts.held]);
  const visibleTickets = stage === "all" ? ofType : ofType.filter((k) => ticketStage(k) === stage);

  const allDay = useMemo(
    () => buildAllDaySummary([...current, { items: refires.map((r) => ({ ...r, line_status: "pending" })) }]),
    [current, refires],
  );

  const soldOutIds = useMemo(() => new Set(soldOut.map((i) => i.product_id)), [soldOut]);
  // Online has a button only while there is an online ticket; the three others are always there.
  const orderTypes = [{ label: "all" as OrderFilter, text: "All types" }, ...ORDER_FILTERS.map((label) => ({
    label, count: current.filter((k) => matchesOrderFilter(k, label)).length,
  })).filter((f) => f.label !== "Online" || f.count > 0 || orderFilter === "Online")
    .map((f) => ({ label: f.label as OrderFilter, text: `${f.label} ${f.count}` }))];

  const liveStale = isKdsStale(lastAnswerAt, now);

  if (loading) {
    return <div className="p-6 text-lg text-white">Loading kitchen queue…</div>;
  }

  return (
    <div className="min-h-screen bg-neutral-900 text-white" onClickCapture={playClick}>
      <nav className="sticky top-0 z-30 flex min-h-16 flex-wrap items-center gap-x-4 gap-y-2 border-b border-neutral-800 bg-neutral-950 px-4 py-2">
        <h1 className="sr-only">Kitchen Display</h1>
        <div className="flex min-w-0 items-center gap-2">
          {role === "admin" && (
            <button
              type="button"
              onClick={() => navigate("/dashboard")}
              title="Back to Dashboard"
              aria-label="Back to Dashboard"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-neutral-800 text-neutral-300 hover:bg-neutral-700 hover:text-white"
            >
              <Home size={18} />
            </button>
          )}
          <select
            aria-label="Kitchen"
            title="What this screen shows"
            value={view === "expo" ? "expo" : needsKitchenPicker ? (pickedKitchenId ?? "") : "station"}
            onChange={(e) => chooseScreen(e.target.value)}
            className="h-10 min-w-0 cursor-pointer rounded-md bg-neutral-950 px-1 text-xl font-bold text-white field-sizing-content hover:bg-neutral-800"
          >
            {!needsKitchenPicker ? (
              <option value="station">{stationName ?? "Kitchen Display"}</option>
            ) : (
              !kitchens.some((k) => k.id === pickedKitchenId) && <option value={pickedKitchenId ?? ""}>Select kitchen…</option>
            )}
            {needsKitchenPicker && kitchens.map((k) => (
              <option key={k.id} value={k.id}>
                {k.name}
                {k.branch_name ? ` (${k.branch_name})` : ""}
              </option>
            ))}
            <option value="expo">Expo: all kitchens</option>
          </select>
          {view === "station" && (!needsKitchenPicker || pickedKitchenId) && (
            <span
              title={liveStale ? "Offline, retrying" : lastAnswerAt ? "Live: new orders appear by themselves" : "Connecting"}
              className={cx(
                "inline-flex shrink-0 items-center gap-1.5 rounded-full py-1 text-xs font-bold uppercase tracking-wide",
                liveStale && "bg-red-900/70 px-2.5 text-red-200",
              )}
            >
              <span className={cx("h-2.5 w-2.5 rounded-full", liveStale ? "bg-red-400" : lastAnswerAt ? "bg-emerald-400" : "bg-neutral-400")} />
              {liveStale ? "Offline" : <span className="sr-only">{lastAnswerAt ? "Live" : "Connecting"}</span>}
            </span>
          )}
        </div>

        {view === "station" && (current.length > 0 || stage !== "all") && (
          <div role="group" aria-label="Show tickets" className="flex overflow-hidden rounded-md bg-neutral-800 text-sm font-semibold">
            {STAGES.filter((t) => t.key !== "held" || stageCounts.held > 0).map((t) => (
              <button
                key={t.key}
                type="button"
                aria-pressed={stage === t.key}
                onClick={() => setStageFilter(stage === t.key ? "all" : t.key)}
                className={cx(
                  "h-10 px-3",
                  stage === t.key ? "bg-neutral-200 text-neutral-900" : cx("hover:bg-neutral-700", stageCounts[t.key] === 0 && "text-neutral-500"),
                )}
              >
                {t.label} {stageCounts[t.key]}
              </button>
            ))}
          </div>
        )}
        {/* Chosen in the menu, so the bar says it: tickets of the other types are not on the screen now. */}
        {view === "station" && orderFilter !== "all" && (
          <button
            type="button"
            onClick={() => setOrderFilter("all")}
            title="Show all order types again"
            className={cx("flex h-10 items-center gap-2 rounded-md px-3 text-sm font-semibold", orderModeStyle({ kot_date: "", order_mode: orderFilter }).className)}
          >
            {orderFilter} only <X size={16} aria-hidden />
          </button>
        )}

        <div className="ml-auto flex flex-wrap items-center gap-2">
          {view === "station" && refires.length > 0 && (
            <span className="flex h-10 items-center rounded-md bg-white px-3 text-sm font-black text-black">Refire {refires.length}</span>
          )}
          {view === "station" && soldOut.length > 0 && (
            <KdsMenu label={`Sold out (${soldOut.length})`} open={soldOutOpen} onOpenChange={setSoldOutOpen}>
              <div className="mb-2 px-1 text-xs font-semibold uppercase text-neutral-400">Greyed out on the POS and the waiter screen</div>
              <div className="space-y-1.5">
                {soldOut.map((i) => (
                  <div key={i.product_id} className="flex items-center justify-between rounded bg-neutral-700/60 px-2 py-1.5">
                    <span className="min-w-0 truncate text-sm font-medium">{i.product_name}</span>
                    <button
                      type="button"
                      onClick={() => changeSoldOut(i, false)}
                      className="ml-2 shrink-0 rounded bg-emerald-700 px-3 py-2 text-xs font-semibold hover:bg-emerald-600"
                    >
                      Back on menu
                    </button>
                  </div>
                ))}
              </div>
            </KdsMenu>
          )}
          {view === "station" && oldTickets.length > 0 && (
            <KdsMenu label={`Old tickets (${oldTickets.length})`} open={oldOpen} onOpenChange={setOldOpen}>
              <div className="mb-2 flex items-center justify-between px-1">
                <span className="text-xs font-semibold uppercase text-neutral-400">Older than 12 hours</span>
                <button
                  type="button"
                  onClick={() => setConfirmClearOld(true)}
                  disabled={busyTicketId !== null}
                  className="rounded bg-emerald-700 px-2 py-1.5 text-xs font-semibold hover:bg-emerald-600 disabled:opacity-50"
                >
                  Clear all
                </button>
              </div>
              <div className="space-y-1.5">
                {oldTickets.map((k) => (
                  <div key={k.id} className="flex items-center justify-between rounded bg-neutral-700/60 px-2 py-1.5">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium">
                        {k.kot_no} · {ticketLabel(k)}
                        {k.billing_state === "fully_billed" && " · Billed"}
                      </div>
                      <div className="truncate text-xs text-neutral-400">
                        {formatElapsed(now - new Date(k.kot_date).getTime())} · {k.items.map(formatItemLine).join(", ")}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => bump(k.id)}
                      disabled={busyTicketId !== null}
                      className="ml-2 shrink-0 rounded bg-neutral-600 px-3 py-2 text-xs font-semibold hover:bg-neutral-500 disabled:opacity-50"
                    >
                      Clear
                    </button>
                  </div>
                ))}
              </div>
            </KdsMenu>
          )}
          <span className="hidden px-1 text-base font-semibold tabular-nums text-neutral-400 sm:inline">
            {new Date(now).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
          </span>
          {muted && (
            <button
              type="button"
              onClick={toggleMute}
              aria-label="Turn sound on"
              title="Sound is off on this screen"
              className="flex h-10 w-10 items-center justify-center rounded-md bg-red-700 text-white hover:bg-red-600"
            >
              <VolumeX size={18} />
            </button>
          )}
          {view === "station" && (
            <KdsMenu label="Recall" open={recallOpen} onOpenChange={openRecall}>
              <div className="mb-2 px-1 text-xs font-semibold uppercase text-neutral-400">Finished in the last 4 hours</div>
              {cleared === null ? (
                <div className="px-2 py-3 text-sm text-neutral-400">Loading…</div>
              ) : cleared.length + clearedRefires.length === 0 ? (
                <div className="px-2 py-3 text-sm text-neutral-400">No finished tickets.</div>
              ) : (
                <div className="space-y-1.5">
                  {clearedRefires.map((r) => (
                    <div key={`refire-${r.id}`} className="flex items-center justify-between rounded bg-neutral-700/60 px-2 py-1.5">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">
                          Refire {r.refire_no} · {r.kot_no} · {ticketLabel(r)}
                        </div>
                        <div className="truncate text-xs text-neutral-400">{formatItemLine(r)}</div>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          if (await markRefire(r, false)) setRecallOpen(false);
                        }}
                        disabled={busyRefireId === r.id}
                        className="ml-2 shrink-0 rounded bg-neutral-600 px-3 py-2 text-xs font-semibold hover:bg-neutral-500 disabled:opacity-50"
                      >
                        Recall
                      </button>
                    </div>
                  ))}
                  {cleared.map((k) => (
                    <div key={k.id} className="flex items-center justify-between rounded bg-neutral-700/60 px-2 py-1.5">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">
                          {k.kot_no} · {ticketLabel(k)}
                        </div>
                        <div className="truncate text-xs text-neutral-400">{k.items.map(formatItemLine).join(", ")}</div>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          if (await recall(k.id)) setRecallOpen(false);
                        }}
                        disabled={busyTicketId === k.id}
                        className="ml-2 shrink-0 rounded bg-neutral-600 px-3 py-2 text-xs font-semibold hover:bg-neutral-500 disabled:opacity-50"
                      >
                        Recall
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </KdsMenu>
          )}
          <KdsScreenMenu
            station={view === "station"}
            orderTypes={orderTypes}
            orderFilter={orderFilter}
            onOrderFilter={setOrderFilter}
            layout={layout}
            onLayout={setLayout}
            thresholds={thresholds}
            onSaveThresholds={saveThresholds}
            muted={muted}
            onToggleSound={toggleMute}
            fullscreen={isFullscreen}
            onToggleFullscreen={toggleFullscreen}
            onRefresh={() => void load()}
            canLogOut={role === "user"}
          />
        </div>
      </nav>

      {view === "expo" ? (
        <main className="p-4"><KdsExpoView now={now} onNewReady={playNewOrder} formatElapsed={formatElapsed} formatLine={formatItemLine} /></main>
      ) : (
      <main className="p-4">
      {allDay.length > 0 && (
        <div className="mb-3 flex flex-wrap items-baseline gap-x-5 gap-y-1 px-1" data-testid="kds-all-day">
          <span className="text-sm text-neutral-400">All day</span>
          {allDay.map((r) => (
            <span
              key={`${r.name}|${r.unit}`}
              className="text-base font-semibold text-neutral-200"
              title={r.preparing > 0 ? `${r.preparing} already preparing` : undefined}
            >
              {r.qty}× {r.name}
            </span>
          ))}
        </div>
      )}
      {isKdsStale(lastAnswerAt, now) ? (
        <div className="mb-4 rounded bg-red-700 px-4 py-3 text-base font-semibold" role="alert">
          No connection. This screen shows the orders of{" "}
          {new Date(lastAnswerAt!).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}; newer orders and
          cancellations are missing. Trying again…
        </div>
      ) : (
        loadError && (
          <div className={`mb-4 rounded px-4 ${lastAnswerAt === null ? "bg-red-700 py-3 text-base font-semibold" : "bg-red-900/60 py-2 text-sm"}`} role="alert">
            {loadError}
          </div>
        )
      )}
      {error && (
        <div className="mb-4 rounded bg-red-900/60 px-4 py-2 text-sm">{error}</div>
      )}

      {cancellationAlerts.length > 0 && (
        <div className="mb-4 space-y-3">
          {cancellationAlerts.map((alert) => (
            <div
              key={alert.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-lg border-2 border-red-500 bg-red-950/80 p-4 text-white shadow-lg animate-pulse"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-red-600 px-2 py-0.5 text-xs font-black uppercase tracking-wider text-white">
                    {ALERT_LABEL[alert.event_type] ?? "CANCELLED"}
                  </span>
                  <span className="font-bold text-base text-red-100">{alert.kot_no}</span>
                  <span className="text-xs text-red-200">
                    ({alert.table_name || alert.order_type || "Order"})
                  </span>
                </div>
                <div className="text-sm font-semibold text-white">
                  {alert.items
                    .map((i) => `${i.qty} ${i.unit || "Nos"} \u00d7 ${i.product_name}`)
                    .join(", ")}
                </div>
                <div className="text-xs text-red-200">
                  <span className="font-medium text-red-100">Reason:</span> {alert.reason} &bull;{" "}
                  <span className="font-medium text-red-100">By:</span> {alert.actor_name}
                  {alert.created_at && ` at ${new Date(alert.created_at).toLocaleTimeString()}`}
                </div>
              </div>
              <button
                type="button"
                onClick={() => acknowledgeAlert(alert.id)}
                className="shrink-0 rounded bg-red-600 px-4 py-2 text-xs font-bold uppercase tracking-wide text-white transition hover:bg-red-500 active:scale-95 shadow"
              >
                Acknowledge
              </button>
            </div>
          ))}
        </div>
      )}

      {visibleTickets.length + refires.length === 0 ? (
        <div className="p-10 text-center text-neutral-400">
          {needsKitchenPicker && !pickedKitchenId
            ? "Select a kitchen to see its queue."
            : lastAnswerAt === null || liveStale
              ? "The orders are not loaded. There may be open orders."
              : stage !== "all" || orderFilter !== "all"
                ? `No ${[stage, orderFilter].filter((f) => f !== "all").join(" ").toLowerCase()} tickets.`
                : "Queue empty — nothing to prep."}
        </div>
      ) : (
        <div className={GRID_CLASS[layout]}>
          <KdsRefireTickets
            refires={refires}
            now={now}
            busyId={busyRefireId}
            formatElapsed={formatElapsed}
            formatLine={formatItemLine}
            labelOf={ticketLabel}
            onReady={(r) => void markRefire(r, true)}
          />
          {visibleTickets.map((k) => (
            <KdsTicket
              key={k.id}
              kot={k}
              now={now}
              thresholds={thresholds}
              soldOutIds={soldOutIds}
              busyItemId={busyItemId}
              busy={busyTicketId === k.id || busyHoldId === k.id || busyFlagId === k.id}
              formatElapsed={formatElapsed}
              formatLine={formatItemLine}
              onAdvance={(item) => void advance(k.id, item)}
              onUndo={(item) => void recall(k.id, item.id)}
              onAllReady={() => void bump(k.id)}
              onHold={() => void toggleHold(k)}
              onRush={() => void toggleRush(k)}
              onPrint={() => void reprint(k.id, kotReprintData(k), stationId)}
              onSoldOut={setConfirmSoldOut}
            />
          ))}
        </div>
      )}
      </main>
      )}
      <ConfirmDialog
        open={confirmSoldOut !== null}
        title="Mark sold out"
        message={`No more ${confirmSoldOut?.product_name ?? ""}? It is greyed out on the POS and the waiter screen until you put it back. Orders already sent stay.`}
        confirmLabel="Sold out"
        cancelLabel="Cancel"
        onCancel={() => setConfirmSoldOut(null)}
        onConfirm={() => confirmSoldOut && void changeSoldOut(confirmSoldOut, true)}
      />
      <ConfirmDialog
        open={confirmClearOld}
        title="Clear old tickets"
        message={`Mark ${oldTickets.length} old ticket(s) ready and take them off this screen?`}
        confirmLabel="Clear all"
        cancelLabel="Cancel"
        onCancel={() => setConfirmClearOld(false)}
        onConfirm={clearOldTickets}
      />
    </div>
  );
}
