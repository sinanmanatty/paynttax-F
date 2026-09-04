// Kitchen Display Screen -- station-scoped KOT item queue for a
// kitchen_staff user (users.assigned_kitchen_id). Every not-yet-completed
// item across every open KOT whose Product was assigned to this station
// (KOTItem.kitchen_id snapshot -- see backend
// repository/billing/KotRepository.py::get_kitchen_queue). Auto-polled
// every 15s (no push/WS layer exists in this codebase yet -- see project
// memory on the Waiter/Kitchen/Billing real-time-sync gap).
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
import {
  getKitchenQueue,
  updateKotItemStatus,
  setKotHold,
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

type KOTItem = {
  id: number;
  product_name: string;
  qty: number;
  unit: string;
  specification: string | null;
  line_status: string;
  kitchen_id: number | null;
};

type KOT = {
  id: number;
  kot_no: string;
  kot_date: string;
  table_name: string | null;
  order_type_name: string | null;
  narration: string | null;
  items: KOTItem[];
  is_held: boolean;
};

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
const DEFAULT_THRESHOLDS = { caution_minutes: 5, critical_minutes: 10 };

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
const GENERIC_UNITS = new Set(["nos", "no", "no.", "pcs", "pc", "unit", "units", ""]);

function formatItemLine(item: { qty: number; unit: string; product_name: string }): string {
  const unit = (item.unit || "").trim();
  if (GENERIC_UNITS.has(unit.toLowerCase())) {
    return `${item.qty} ${item.product_name}`;
  }
  return `${item.qty} ${unit} \u00d7 ${item.product_name}`;
}

function formatElapsed(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

// ─── Synthesized audio alerts (Web Audio API -- no asset files) ────────────
function useKdsAudio() {
  const ctxRef = useRef<AudioContext | null>(null);

  const getCtx = useCallback((): AudioContext | null => {
    if (typeof window === "undefined") return null;
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    if (!AC) return null;
    if (!ctxRef.current) ctxRef.current = new AC();
    if (ctxRef.current.state === "suspended") ctxRef.current.resume().catch(() => {});
    return ctxRef.current;
  }, []);

  // Browsers refuse to start/resume an AudioContext before any user
  // gesture on the page ("The AudioContext was not allowed to start").
  // A KDS screen's first alert can easily fire before anyone has
  // clicked anything, so unlock explicitly on the first click/keydown
  // instead of relying on tone() happening to run after one.
  useEffect(() => {
    function unlock() {
      getCtx();
      document.removeEventListener("pointerdown", unlock);
      document.removeEventListener("keydown", unlock);
    }
    document.addEventListener("pointerdown", unlock);
    document.addEventListener("keydown", unlock);
    return () => {
      document.removeEventListener("pointerdown", unlock);
      document.removeEventListener("keydown", unlock);
    };
  }, [getCtx]);

  const tone = useCallback(
    (freq: number, startOffset: number, duration: number, gain = 0.15) => {
      const ctx = getCtx();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const startAt = ctx.currentTime + startOffset;
      g.gain.setValueAtTime(0, startAt);
      g.gain.linearRampToValueAtTime(gain, startAt + 0.01);
      g.gain.linearRampToValueAtTime(0, startAt + duration);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(startAt);
      osc.stop(startAt + duration + 0.02);
    },
    [getCtx],
  );

  const playNewOrder = useCallback(() => {
    tone(660, 0, 0.12);
    tone(880, 0.14, 0.16);
  }, [tone]);

  return { playNewOrder };
}

export default function KDSPage() {
  const [kots, setKots] = useState<KOT[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyItemId, setBusyItemId] = useState<number | null>(null);
  const [busyHoldId, setBusyHoldId] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [layout, setLayout] = useState<Layout>(loadStoredLayout);

  const [thresholds, setThresholds] = useState(DEFAULT_THRESHOLDS);
  const [showSettings, setShowSettings] = useState(false);
  const [thresholdDraft, setThresholdDraft] = useState(DEFAULT_THRESHOLDS);
  const [savingThresholds, setSavingThresholds] = useState(false);

  const settingsBoxRef = useRef<HTMLDivElement | null>(null);

  const [showHoldList, setShowHoldList] = useState(false);
  const holdBoxRef = useRef<HTMLDivElement | null>(null);

  const { playNewOrder } = useKdsAudio();
  const knownIdsRef = useRef<Set<number> | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await getKitchenQueue();
      const data: KOT[] = res.data?.data ?? [];
      setKots(data);
      setError(null);

      // New-order chime -- edge-triggered on ids not seen on the previous
      // poll. Skipped on the very first load (knownIdsRef starts null) so
      // opening the KDS doesn't chime for the whole existing queue.
      const currentIds = new Set(data.map((k) => k.id));
      if (knownIdsRef.current) {
        let hasNew = false;
        currentIds.forEach((id) => {
          if (!knownIdsRef.current!.has(id)) hasNew = true;
        });
        if (hasNew) playNewOrder();
      }
      knownIdsRef.current = currentIds;
    } catch (err: any) {
      setError(formatApiError(err, "Failed to load kitchen queue"));
    } finally {
      setLoading(false);
    }
  }, [playNewOrder]);

  const loadThresholds = useCallback(async () => {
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
  }, []);

  useEffect(() => {
    load();
    loadThresholds();
    const pollInterval = setInterval(load, 15000);
    return () => clearInterval(pollInterval);
  }, [load, loadThresholds]);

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
      await load();
    } catch (err: any) {
      setError(formatApiError(err, "Failed to update item status"));
    } finally {
      setBusyItemId(null);
    }
  };

  const toggleHold = async (k: KOT) => {
    setBusyHoldId(k.id);
    try {
      await setKotHold(k.id, !k.is_held);
      await load();
    } catch (err: any) {
      setError(formatApiError(err, "Failed to update hold state"));
    } finally {
      setBusyHoldId(null);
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
    kots.forEach((k) => {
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
  }, [kots]);

  if (loading) {
    return <div className="p-6 text-lg text-white">Loading kitchen queue…</div>;
  }

  return (
    <div className="min-h-screen bg-neutral-900 text-white">
      <nav className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-neutral-800 bg-neutral-950 px-4 py-3">
        <div className="flex items-center gap-4">
          <h1 className="text-xl font-bold tracking-wide">Kitchen Display</h1>
          <div className="flex items-center gap-2 text-xs font-semibold">
            <span className="rounded bg-neutral-800 px-2 py-1 text-neutral-200">
              Total {kots.length}
            </span>
            <span className="rounded bg-neutral-800 px-2 py-1 text-neutral-300">
              Active {activeCount}
            </span>
            <span className="rounded bg-amber-900/50 px-2 py-1 text-amber-300">
              Preparing {preparingCount}
            </span>
            <span className="rounded bg-emerald-900/50 px-2 py-1 text-emerald-300">
              Ready {readyCount}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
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
                            {k.table_name || k.order_type_name || "—"}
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

          <button
            onClick={load}
            className="rounded bg-neutral-700 px-3 py-1.5 text-sm hover:bg-neutral-600"
          >
            Refresh
          </button>
        </div>
      </nav>

      <main className="p-4">
      {error && (
        <div className="mb-4 rounded bg-red-900/60 px-4 py-2 text-sm">{error}</div>
      )}

      {kots.length === 0 ? (
        <div className="p-10 text-center text-neutral-400">Queue empty — nothing to prep.</div>
      ) : (
        <div className={GRID_CLASS[layout]}>
          {kots.map((k) => {
            const elapsedMs = now - new Date(k.kot_date).getTime();
            const elapsedMin = elapsedMs / 60000;
            const isCritical = !k.is_held && elapsedMin >= thresholds.critical_minutes;
            const isCaution = !k.is_held && !isCritical && elapsedMin >= thresholds.caution_minutes;

            return (
              <div
                key={k.id}
                className={cx(
                  "rounded-lg border-2 bg-neutral-800 p-3 shadow transition-colors",
                  k.is_held && "border-neutral-600 opacity-50",
                  !k.is_held && isCritical && "border-red-500 bg-red-950/30 animate-pulse",
                  !k.is_held && isCaution && "border-amber-500 bg-amber-950/20",
                  !k.is_held && !isCritical && !isCaution && "border-neutral-600",
                )}
              >
                <div className="mb-2 flex items-center justify-between border-b border-neutral-700 pb-2">
                  <span className="font-semibold">{k.kot_no}</span>
                  <span className="text-xs text-neutral-400">
                    {k.table_name || k.order_type_name || "—"}
                  </span>
                </div>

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
                  {k.items.map((item) => {
                    const next = NEXT_STATUS[item.line_status];
                    const isReady = item.line_status === "completed";
                    return (
                      <div
                        key={item.id}
                        className={cx(
                          "flex items-center justify-between rounded px-2 py-1.5 transition-colors",
                          isReady ? "border-l-2 border-emerald-600 bg-emerald-950/30" : "bg-neutral-700/60",
                        )}
                      >
                        <div className="min-w-0">
                          <div className={cx("text-sm font-medium", isReady && "text-neutral-400 line-through")}>
                            {formatItemLine(item)}
                          </div>
                          {item.specification && (
                            <div className={cx("text-xs", isReady ? "text-neutral-500 line-through" : "text-amber-300")}>
                              {item.specification}
                            </div>
                          )}
                        </div>
                        {next ? (
                          <button
                            onClick={() => advance(k.id, item)}
                            disabled={busyItemId === item.id || k.is_held}
                            title="Click to advance to the next stage"
                            className={cx(
                              "ml-2 shrink-0 rounded px-2 py-1 text-xs font-semibold uppercase tracking-wide disabled:opacity-50",
                              item.line_status === "pending" && "bg-neutral-600 hover:bg-neutral-500",
                              item.line_status === "in_progress" && "bg-amber-600 hover:bg-amber-500",
                            )}
                          >
                            {STAGE_LABEL[item.line_status] || item.line_status} →
                          </button>
                        ) : (
                          <span className="ml-2 shrink-0 rounded bg-emerald-700 px-2 py-1 text-xs font-semibold uppercase tracking-wide">
                            {STAGE_LABEL[item.line_status] || item.line_status}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
      </main>
    </div>
  );
}
