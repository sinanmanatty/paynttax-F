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
// Hold (with a Held-tickets quick list), active/preparing/ready counters,
// a grid layout selector, and
// synthesized audio alerts. Hold and the caution/critical thresholds are
// backend-persisted (KOT.is_held, Kitchen.caution_minutes/critical_minutes
// -- migration 20260902f_add_kds_hold_and_thresholds); the layout choice
// is a per-terminal preference kept in localStorage only, same convention
// as the print-settings pages in this codebase.
import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Home, Maximize2, Minimize2, Printer, Volume2, VolumeX } from "lucide-react";
import { buildAllDaySummary } from "../../utils/kdsAllDay";
import {
  byPriority, isOldTicket, matchesOrderFilter, ORDER_FILTERS, orderModeStyle, placeLabel, ticketFlags, ticketLabel,
  type OrderFilter,
} from "../../utils/kdsTickets";
import { isKdsStale, kdsPollDelay } from "../../utils/kdsPolling";
import { useUiClickSound } from "../../hooks/useUiClickSound";
import { useAuthStore } from "../../store/authStore";
import StaffLogoutButton from "../../components/common/StaffLogoutButton";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import KdsMenu from "./KdsMenu";
import KdsExpoView from "./KdsExpoView";
import KdsTicketBadges from "./KdsTicketBadges";
import { nestKotItems } from "../../utils/cartAddons";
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

type KOTItem = {
  id: number;
  product_id?: number | null;
  product_name: string;
  qty: number;
  unit: string;
  specification: string | null;
  line_status: string;
  kitchen_id: number | null;
  bundle_name?: string | null;
  parent_line_id?: number | null;
  /** The dish of this add-on, when another station cooks it. */
  addon_of?: string | null;
  /** Add-ons of this dish that another station (or none) prepares. */
  other_addons?: string[];
};

type KOT = {
  id: number;
  kot_no: string;
  kot_date: string;
  table_name: string | null;
  order_type_name: string | null;
  order_mode?: string | null;
  order_meta_json?: { token_number?: string | null; priority?: string | null; allergy?: string | null } | null;
  narration: string | null;
  items: KOTItem[];
  is_held: boolean;
  billing_state?: string;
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

const STAGE_LABEL: Record<string, string> = {
  pending: "Pending",
  in_progress: "Cooking",
  completed: "Ready",
};

type Layout = "2" | "3" | "4" | "scroll";

const GRID_CLASS: Record<Layout, string> = {
  "2": "grid grid-cols-1 sm:grid-cols-2 gap-4",
  "3": "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4",
  "4": "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4",
  scroll: "flex flex-col gap-3 max-w-3xl",
};

const LAYOUT_STORAGE_KEY = "kds:layout";
const MUTE_STORAGE_KEY = "kds:muted";
const VIEW_STORAGE_KEY = "kds:view";
const DEFAULT_THRESHOLDS = { caution_minutes: 5, critical_minutes: 10 };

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
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "preparing" | "ready">("all");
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
  const [showSettings, setShowSettings] = useState(false);
  const [thresholdDraft, setThresholdDraft] = useState(DEFAULT_THRESHOLDS);
  const [savingThresholds, setSavingThresholds] = useState(false);

  const settingsBoxRef = useRef<HTMLDivElement | null>(null);

  const [showHoldList, setShowHoldList] = useState(false);
  const holdBoxRef = useRef<HTMLDivElement | null>(null);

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
    // Admin without an assigned kitchen has no station-scoped settings endpoint — skip to avoid HTTP 400.
    if (needsKitchenPicker) return;
    try {
      const res = await getKdsSettings();
      const d = res.data?.data;
      if (d) {
        const t = { caution_minutes: d.caution_minutes, critical_minutes: d.critical_minutes };
        setThresholds(t);
        setThresholdDraft(t);
      }
    } catch {
      // Keep defaults -- settings are a convenience, not required for the
      // queue itself to function.
    }
  }, [needsKitchenPicker]);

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

  // Close the Hold / Settings popovers on an outside click.
  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (showHoldList && holdBoxRef.current && !holdBoxRef.current.contains(e.target as Node)) {
        setShowHoldList(false);
      }
      if (showSettings && settingsBoxRef.current && !settingsBoxRef.current.contains(e.target as Node)) {
        setShowSettings(false);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [showHoldList, showSettings]);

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

  const saveThresholds = async () => {
    setSavingThresholds(true);
    try {
      await updateKdsSettings(thresholdDraft.caution_minutes, thresholdDraft.critical_minutes);
      setThresholds(thresholdDraft);
      setShowSettings(false);
    } catch (err: any) {
      setError(formatApiError(err, "Failed to save thresholds"));
    } finally {
      setSavingThresholds(false);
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

  // Per-ticket bucket for the header counters -- a ticket can hold items at
  // several stages at once, so it's bucketed by furthest progress made:
  // any item Ready (completed) wins over Preparing (in_progress), which
  // wins over Active (still all Pending). Held is tracked separately since
  // it's a pause flag, not a prep stage, and a held ticket is excluded from
  // the other three so counts don't double up.
  const { activeCount, preparingCount, readyCount, heldCount } = useMemo(() => {
    let active = 0;
    let preparing = 0;
    let ready = 0;
    let held = 0;
    current.forEach((k) => {
      if (k.is_held) {
        held++;
        return;
      }
      const items = k.items || [];
      if (items.some((i) => i.line_status === "completed")) ready++;
      else if (items.some((i) => i.line_status === "in_progress")) preparing++;
      else active++;
    });
    return { activeCount: active, preparingCount: preparing, readyCount: ready, heldCount: held };
  }, [current]);

  const allDay = useMemo(
    () => buildAllDaySummary([...current, { items: refires.map((r) => ({ ...r, line_status: "pending" })) }]),
    [current, refires],
  );

  const soldOutIds = useMemo(() => new Set(soldOut.map((i) => i.product_id)), [soldOut]);
  // Online has a button only while there is an online ticket; the three others are always there.
  const orderFilters = ORDER_FILTERS.map((label) => ({
    label, count: current.filter((k) => matchesOrderFilter(k, label)).length,
  })).filter((f) => f.label !== "Online" || f.count > 0 || orderFilter === "Online");

  const visibleTickets = useMemo(() => {
    const ofType = byPriority(current.filter((k) => matchesOrderFilter(k, orderFilter)));
    if (statusFilter === "all") return ofType;
    return ofType.filter((k) => {
      if (k.is_held) return false;
      const items = k.items || [];
      if (statusFilter === "ready") return items.some((i) => i.line_status === "completed");
      if (statusFilter === "preparing") return !items.some((i) => i.line_status === "completed") && items.some((i) => i.line_status === "in_progress");
      return !items.some((i) => i.line_status === "completed") && !items.some((i) => i.line_status === "in_progress");
    });
  }, [current, statusFilter, orderFilter]);

  const liveStale = isKdsStale(lastAnswerAt, now);

  if (loading) {
    return <div className="p-6 text-lg text-white">Loading kitchen queue…</div>;
  }

  return (
    <div className="min-h-screen bg-neutral-900 text-white" onClickCapture={playClick}>
      <nav className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-neutral-800 bg-neutral-950 px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          {role === "admin" && (
            <button
              type="button"
              onClick={() => navigate("/dashboard")}
              title="Back to Dashboard"
              aria-label="Back to Dashboard"
              className="flex h-8 w-8 items-center justify-center rounded bg-neutral-800 text-neutral-300 hover:bg-neutral-700 hover:text-white"
            >
              <Home size={16} />
            </button>
          )}
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-wide">Kitchen Display</h1>
            <div role="group" aria-label="View" className="flex overflow-hidden rounded bg-neutral-800 text-xs font-bold">
              {([["station", "Station"], ["expo", "Expo"]] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={view === key}
                  title={key === "expo" ? "The pass: every station of a table together" : "The tickets of one kitchen"}
                  onClick={() => switchView(key)}
                  className={cx("px-3 py-1.5", view === key ? "bg-neutral-200 text-neutral-900" : "text-neutral-300 hover:bg-neutral-700")}
                >
                  {label}
                </button>
              ))}
            </div>
            {view === "station" && (!needsKitchenPicker || pickedKitchenId) && (
              <span
                title={liveStale ? "Offline — retrying" : lastAnswerAt ? "Live sync active" : "Connecting"}
                className={cx(
                  "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide",
                  liveStale
                    ? "bg-red-900/70 text-red-200"
                    : lastAnswerAt
                      ? "bg-emerald-900/70 text-emerald-300"
                      : "bg-neutral-800 text-neutral-400",
                )}
              >
                <span className={cx("h-1.5 w-1.5 rounded-full", liveStale ? "bg-red-400" : lastAnswerAt ? "bg-emerald-400" : "bg-neutral-400")} />
                {liveStale ? "Offline" : lastAnswerAt ? "Live" : "…"}
              </span>
            )}
          </div>
          {view === "station" && needsKitchenPicker && (
            <select
              aria-label="Kitchen"
              value={pickedKitchenId ?? ""}
              onChange={(e) => {
                const id = Number(e.target.value) || null;
                knownIdsRef.current = null;
                knownCancellationIdsRef.current = null;
                setKots([]);
                setRefires([]);
                setLastAnswerAt(null);
                setPickedKitchenId(id);
                try {
                  if (id) localStorage.setItem("kds:pickedKitchen", String(id));
                  else localStorage.removeItem("kds:pickedKitchen");
                } catch {
                  /* per-terminal convenience only */
                }
              }}
              className="rounded bg-neutral-800 px-2 py-1 text-sm text-white"
            >
              <option value="">Select kitchen…</option>
              {kitchens.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.name}
                  {k.branch_name ? ` (${k.branch_name})` : ""}
                </option>
              ))}
            </select>
          )}
          {view === "station" && <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
            {refires.length > 0 && <span className="rounded bg-white px-2 py-1 font-black text-black">Refire {refires.length}</span>}
            {([
              { key: "all", label: `Total ${current.length}`, base: "bg-neutral-800 text-neutral-200", active: "ring-2 ring-white" },
              { key: "active", label: `Active ${activeCount}`, base: "bg-neutral-800 text-neutral-300", active: "ring-2 ring-neutral-300" },
              { key: "preparing", label: `Preparing ${preparingCount}`, base: "bg-amber-900/50 text-amber-300", active: "ring-2 ring-amber-400" },
              { key: "ready", label: `Ready ${readyCount}`, base: "bg-emerald-900/50 text-emerald-300", active: "ring-2 ring-emerald-400" },
            ] as const).map((pill) => (
              <button
                key={pill.key}
                type="button"
                onClick={() => setStatusFilter((prev) => (prev === pill.key ? "all" : pill.key))}
                className={cx("rounded px-2.5 py-1 transition hover:brightness-125", pill.base, statusFilter === pill.key && pill.active)}
              >
                {pill.label}
              </button>
            ))}
            <span className="mx-0.5 h-5 w-px bg-neutral-700" aria-hidden="true" />
            <div role="group" aria-label="Order type" className="flex flex-wrap gap-1.5">
              {[{ label: "all" as OrderFilter, text: "All types" }, ...orderFilters.map((f) => ({ label: f.label as OrderFilter, text: `${f.label} ${f.count}` }))].map((f) => (
                <button
                  key={f.label}
                  type="button"
                  aria-pressed={orderFilter === f.label}
                  onClick={() => setOrderFilter(f.label)}
                  className={cx(
                    "rounded px-2.5 py-1 transition hover:brightness-125",
                    f.label === "all" ? "bg-neutral-800 text-neutral-200" : `${orderModeStyle({ kot_date: "", order_mode: f.label }).className} text-white`,
                    orderFilter === f.label && "ring-2 ring-white",
                  )}
                >
                  {f.text}
                </button>
              ))}
            </div>
          </div>}
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden font-mono text-xs font-semibold tabular-nums text-neutral-400 sm:inline">
            {new Date(now).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
          </span>
          <button
            type="button"
            onClick={toggleMute}
            aria-pressed={muted}
            aria-label={muted ? "Turn sound on" : "Mute sound"}
            title={muted ? "Sound is off on this screen" : "Mute sound on this screen"}
            className={cx("flex h-8 w-8 items-center justify-center rounded", muted ? "bg-red-700 text-white hover:bg-red-600" : "bg-neutral-700 text-neutral-200 hover:bg-neutral-600")}
          >
            {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </button>
          {view === "station" && (<>
          {soldOut.length > 0 && (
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
          {/* Hold -- lists currently-held tickets, with Resume per ticket */}
          <div className="relative" ref={holdBoxRef}>
            <button
              onClick={() => setShowHoldList((v) => !v)}
              className="rounded bg-neutral-800 px-3 py-1.5 text-sm hover:bg-neutral-700"
            >
              Hold{heldCount > 0 ? ` (${heldCount})` : ""}
            </button>
            {showHoldList && (
              <div className="absolute right-0 z-20 mt-2 w-80 rounded-lg border border-neutral-700 bg-neutral-800 p-2 shadow-xl">
                <div className="mb-1 px-1 text-xs font-semibold uppercase text-neutral-400">
                  Held Tickets
                </div>
                {heldCount === 0 ? (
                  <div className="px-2 py-3 text-sm text-neutral-400">Nothing on hold.</div>
                ) : (
                  <div className="max-h-80 space-y-1 overflow-y-auto">
                    {kots.filter((k) => k.is_held).map((k) => (
                      <div
                        key={k.id}
                        className="flex items-center justify-between rounded bg-neutral-700/60 px-2 py-1.5"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium">{k.kot_no}</div>
                          <div className="text-xs text-neutral-400">
                            {ticketLabel(k)}
                          </div>
                        </div>
                        <button
                          onClick={() => toggleHold(k)}
                          disabled={busyHoldId === k.id}
                          className="ml-2 shrink-0 rounded bg-neutral-600 px-2 py-1 text-xs font-semibold hover:bg-neutral-500 disabled:opacity-50"
                        >
                          Resume
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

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

          {oldTickets.length > 0 && (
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

          {/* Settings -- layout + caution/critical timing, one popover */}
          <div className="relative" ref={settingsBoxRef}>
            <button
              onClick={() => {
                setThresholdDraft(thresholds);
                setShowSettings((v) => !v);
              }}
              title="Layout & alert timing"
              className="rounded bg-neutral-700 px-3 py-1.5 text-sm hover:bg-neutral-600"
            >
              Settings
            </button>
            {showSettings && (
              <div className="absolute right-0 z-20 mt-2 w-64 rounded-lg border border-neutral-700 bg-neutral-800 p-3 shadow-xl">
                <div className="mb-2 text-xs font-semibold uppercase text-neutral-400">
                  Layout
                </div>
                <div className="mb-3 flex overflow-hidden rounded border border-neutral-600">
                  {(["2", "3", "4", "scroll"] as Layout[]).map((opt) => (
                    <button
                      key={opt}
                      onClick={() => setLayout(opt)}
                      title={opt === "scroll" ? "Scroll view" : `${opt} columns`}
                      className={cx(
                        "flex-1 px-2 py-1.5 text-xs font-semibold",
                        layout === opt ? "bg-neutral-500 text-white" : "bg-neutral-900 text-neutral-300 hover:bg-neutral-700",
                      )}
                    >
                      {opt === "scroll" ? "≡" : opt}
                    </button>
                  ))}
                </div>

                <div className="mb-2 text-xs font-semibold uppercase text-neutral-400">
                  Alert Timing (minutes)
                </div>
                <label className="mb-2 block text-xs text-neutral-300">
                  Caution (amber)
                  <input
                    type="number"
                    min={1}
                    value={thresholdDraft.caution_minutes}
                    onChange={(e) =>
                      setThresholdDraft((d) => ({ ...d, caution_minutes: Number(e.target.value) || 1 }))
                    }
                    className="mt-1 w-full rounded bg-neutral-900 px-2 py-1 text-sm text-white outline-none ring-1 ring-neutral-600 focus:ring-amber-500"
                  />
                </label>
                <label className="mb-3 block text-xs text-neutral-300">
                  Critical (red)
                  <input
                    type="number"
                    min={1}
                    value={thresholdDraft.critical_minutes}
                    onChange={(e) =>
                      setThresholdDraft((d) => ({ ...d, critical_minutes: Number(e.target.value) || 1 }))
                    }
                    className="mt-1 w-full rounded bg-neutral-900 px-2 py-1 text-sm text-white outline-none ring-1 ring-neutral-600 focus:ring-red-500"
                  />
                </label>
                <button
                  onClick={saveThresholds}
                  disabled={savingThresholds}
                  className="w-full rounded bg-emerald-600 px-2 py-1.5 text-sm font-semibold hover:bg-emerald-500 disabled:opacity-50"
                >
                  {savingThresholds ? "Saving…" : "Save"}
                </button>
              </div>
            )}
          </div>
          </>)}

          <button
            onClick={() => load()}
            className="rounded bg-neutral-700 px-3 py-1.5 text-sm hover:bg-neutral-600"
          >
            Refresh
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            title={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
            aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
            className="flex h-8 w-8 items-center justify-center rounded bg-neutral-700 text-neutral-200 hover:bg-neutral-600"
          >
            {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
          </button>
          {role === "user" && (
            <StaffLogoutButton label="Log out" className="rounded bg-neutral-700 px-3 py-1.5 text-sm hover:bg-neutral-600" />
          )}
        </div>
      </nav>

      {view === "expo" ? (
        <main className="p-4"><KdsExpoView now={now} onNewReady={playNewOrder} formatElapsed={formatElapsed} formatLine={formatItemLine} /></main>
      ) : (
      <main className="p-4">
      {allDay.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-lg bg-neutral-800 px-3 py-2" data-testid="kds-all-day">
          <span className="text-xs font-semibold uppercase tracking-wide text-neutral-400">All day</span>
          {allDay.map((r) => (
            <span
              key={`${r.name}|${r.unit}`}
              className="rounded bg-neutral-700 px-2 py-1 text-sm font-semibold text-white"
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
              : statusFilter !== "all" || orderFilter !== "all"
                ? `No ${[statusFilter, orderFilter].filter((f) => f !== "all").join(" ").toLowerCase()} tickets.`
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
          {visibleTickets.map((k) => {
            const mode = orderModeStyle(k);
            const flags = ticketFlags(k);
            const elapsedMs = now - new Date(k.kot_date).getTime();
            const elapsedMin = elapsedMs / 60000;
            const isCritical = !k.is_held && elapsedMin >= thresholds.critical_minutes;
            const isCaution = !k.is_held && !isCritical && elapsedMin >= thresholds.caution_minutes;

            return (
              <div
                key={k.id}
                className={cx(
                  "flex flex-col rounded-lg border-2 bg-neutral-800 p-3 shadow transition-colors",
                  k.is_held && "border-neutral-600 opacity-50",
                  !k.is_held && isCritical && "border-red-500 bg-red-950/30 animate-pulse",
                  !k.is_held && isCaution && "border-amber-500 bg-amber-950/20",
                  !k.is_held && !isCritical && !isCaution && "border-neutral-600",
                )}
              >
                <div className={cx("-mx-3 -mt-3 mb-2 flex items-center justify-between gap-2 rounded-t-md px-3 py-2", mode.className)}>
                  <span className="truncate text-base font-bold">
                    {[mode.label, placeLabel(k)].filter(Boolean).join(" · ")}
                  </span>
                  <span className="shrink-0 text-sm font-semibold">{k.kot_no}</span>
                </div>

                <KdsTicketBadges flags={flags} />

                {k.narration && (
                  <div className="mb-2 rounded border-l-2 border-amber-500 bg-neutral-900/60 px-2 py-1.5 text-xs text-amber-200">
                    {k.narration}
                  </div>
                )}

                <div className="mb-2 flex items-center justify-between">
                  <span
                    className={cx(
                      "font-mono text-lg font-bold tabular-nums",
                      k.is_held && "text-neutral-500",
                      !k.is_held && isCritical && "text-red-400",
                      !k.is_held && isCaution && "text-amber-400",
                      !k.is_held && !isCritical && !isCaution && "text-neutral-300",
                    )}
                  >
                    {formatElapsed(elapsedMs)}
                  </span>
                  {k.billing_state === "fully_billed" && (
                    <span
                      title="The guest has the bill. Cook it all the same."
                      className="ml-2 mr-auto rounded border border-neutral-400 px-1.5 py-0.5 text-xs font-bold tracking-wide text-neutral-200"
                    >
                      BILLED
                    </span>
                  )}
                  <span className="ml-auto mr-1 flex gap-1">
                    <button
                      type="button"
                      aria-pressed={flags.priority === "rush"}
                      onClick={() => toggleRush(k)}
                      disabled={busyFlagId === k.id}
                      className={cx("rounded px-2 py-1 text-xs font-semibold disabled:opacity-50", flags.priority === "rush" ? "bg-red-600 hover:bg-red-500" : "bg-neutral-700 hover:bg-neutral-600")}
                    >
                      Rush
                    </button>
                    <button
                      type="button"
                      aria-label={`Print ${k.kot_no} again`}
                      title="Print this ticket again"
                      onClick={() => void reprint(k.id, kotReprintData(k), stationId)}
                      className="rounded bg-neutral-700 px-2 py-1 hover:bg-neutral-600"
                    >
                      <Printer size={14} />
                    </button>
                  </span>
                  <button
                    onClick={() => toggleHold(k)}
                    disabled={busyHoldId === k.id}
                    className={cx(
                      "rounded px-2 py-1 text-xs font-semibold disabled:opacity-50",
                      k.is_held
                        ? "bg-emerald-700 hover:bg-emerald-600"
                        : "bg-neutral-700 hover:bg-neutral-600",
                    )}
                  >
                    {k.is_held ? "Resume" : "Hold"}
                  </button>
                </div>

                <div className="space-y-2">
                  {nestKotItems(k.items).map(({ line: item, isAddon }) => {
                    const next = NEXT_STATUS[item.line_status];
                    const isReady = item.line_status === "completed";
                    return (
                      <div
                        key={item.id}
                        className={cx(
                          "flex items-center justify-between rounded px-2 py-1.5 transition-colors",
                          isAddon && "ml-5",
                          isReady ? "border-l-2 border-emerald-600 bg-emerald-950/30" : "bg-neutral-700/60",
                        )}
                      >
                        <div className="min-w-0">
                          <div className={cx("text-sm font-medium", isReady && "text-neutral-400 line-through")}>
                            {isAddon && <span className="font-black text-sky-300">+ </span>}{formatItemLine(item)}
                          </div>
                          {item.addon_of && <div className="text-xs font-semibold text-sky-300">Add-on of {item.addon_of}</div>}
                          {(item.other_addons ?? []).length > 0 && (
                            <div className="text-xs text-sky-300">With {item.other_addons!.join(", ")} (other station)</div>
                          )}
                          {item.bundle_name && (
                            <div className="text-xs font-semibold text-orange-400">
                              [Combo: {item.bundle_name}]
                            </div>
                          )}
                          {item.specification && (
                            <div className={cx("text-xs", isReady ? "text-neutral-500 line-through" : "text-amber-300")}>
                              {item.specification}
                            </div>
                          )}
                          {item.product_id != null && (soldOutIds.has(item.product_id) ? (
                            <span className="mt-1 inline-block rounded bg-red-900 px-1.5 py-0.5 text-[10px] font-bold uppercase text-red-200">Sold out</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmSoldOut({ product_id: item.product_id as number, product_name: item.product_name })}
                              aria-label={`Mark ${item.product_name} sold out`}
                              title="Ran out of this dish"
                              className="mt-1 rounded border border-neutral-500 px-1.5 py-0.5 text-[10px] font-bold text-neutral-300 hover:bg-neutral-600"
                            >
                              86
                            </button>
                          ))}
                        </div>
                        {next ? (
                          <button
                            onClick={() => advance(k.id, item)}
                            disabled={busyItemId === item.id || k.is_held}
                            title="Click to advance to the next stage"
                            className={cx(
                              "ml-2 min-h-[40px] shrink-0 rounded px-3 py-2 text-xs font-bold uppercase tracking-wide disabled:opacity-50",
                              item.line_status === "pending" && "bg-neutral-600 hover:bg-neutral-500",
                              item.line_status === "in_progress" && "bg-amber-600 hover:bg-amber-500",
                            )}
                          >
                            {STAGE_LABEL[item.line_status] || item.line_status} →
                          </button>
                        ) : (
                          <span className="ml-2 flex shrink-0 items-center gap-2">
                            <button
                              type="button"
                              onClick={() => recall(k.id, item.id)}
                              disabled={busyTicketId === k.id || k.is_held}
                              title="Tapped Ready by mistake"
                              className="rounded px-2 py-1 text-xs font-semibold text-neutral-300 underline hover:text-white disabled:opacity-50"
                            >
                              Undo
                            </button>
                            <span className="rounded bg-emerald-700 px-2 py-1 text-xs font-semibold uppercase tracking-wide">
                              {STAGE_LABEL[item.line_status] || item.line_status}
                            </span>
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="mt-auto pt-3">
                  <button
                    type="button"
                    onClick={() => bump(k.id)}
                    disabled={busyTicketId === k.id || k.is_held}
                    title="Mark every item ready and clear the ticket"
                    className="h-11 w-full rounded bg-emerald-700 text-sm font-bold uppercase tracking-wide hover:bg-emerald-600 disabled:opacity-50"
                  >
                    All ready
                  </button>
                </div>
              </div>
            );
          })}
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
