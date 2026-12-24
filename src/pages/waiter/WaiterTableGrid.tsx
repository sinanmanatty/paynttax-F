// Waiter landing screen (/waiter) -- mobile-first table grid, replaces
// routing waiters to the desktop RestaurantCafePOS screen (which has a
// fixed w-40 category rail + fixed w-[520px] cart panel, doesn't fit a
// phone/portrait-tablet viewport at all). Tap an available (green) table
// to start a new ticket, tap an occupied (red) one to see/add to its
// running order.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { Home, RefreshCw } from "lucide-react";
import { useAuthStore } from "../../store/authStore";
import { useUiClickSound } from "../../hooks/useUiClickSound";
import { useKotReadyAlerts } from "../../hooks/useKotReadyAlerts";
import { getTables, getKots } from "../../services/creations/kotMasterService";
import { getPosSettings } from "../../services/creations/posSettingsService";
import { toKitchenMode } from "../../utils/kitchenMode";
import { withReadyRefires } from "../../utils/kotRefire";
import StaffLogoutButton from "../../components/common/StaffLogoutButton";
import TableGridPicker, {
  kotsForTable,
  type TableGridRow as TableRow,
  type ActiveKot,
} from "../../components/POS/TableGridPicker";

const extractRows = (response: any) => {
  const data = response?.data?.data ?? response?.data ?? [];
  return Array.isArray(data) ? data : [];
};

// Today's local midnight -> tomorrow's local midnight, plus include_active
// so a still-open ticket from an earlier shift never silently drops off
// (see GET /kot's include_active semantics, KotRepository.py).
function todayWindow() {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  return { from_date: start.toISOString(), to_date: end.toISOString() };
}

// Same cadence as the kitchen screen and the waiter order screen.
const POLL_MS = 15000;

export default function WaiterTableGrid() {
  const { playClick, playNewOrder } = useUiClickSound();
  const navigate = useNavigate();
  const role = useAuthStore((state) => state.role);
  const userName = useAuthStore((state) => state.user);
  const userId = useAuthStore((state) => state.userId);
  const staffRole = useAuthStore((state) => state.staffRole);

  const [tables, setTables] = useState<TableRow[]>([]);
  const [activeKots, setActiveKots] = useState<ActiveKot[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<"all" | "available" | "occupied">("all");
  const [floorFilter, setFloorFilter] = useState<string>("all");
  // Food-ready alerts only make sense when a kitchen screen marks lines Ready.
  const [kitchenScreen, setKitchenScreen] = useState(false);
  const inFlightRef = useRef(false);

  const load = useCallback(async (silent = false) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    try {
      const { from_date, to_date } = todayWindow();
      const [tablesRes, kotsRes] = await Promise.all([
        getTables({ forPos: true }),
        getKots({ from_date, to_date, include_active: true }),
      ]);
      setTables(
        extractRows(tablesRes).map((t: any) => ({
          id: t.id,
          name: t.name,
          floor_name: t.floor_name ?? null,
          section_name: t.section_name ?? null,
          number_of_chairs: t.number_of_chairs ?? null,
        })),
      );
      setActiveKots(extractRows(kotsRes));
    } catch (err) {
      console.error(err);
      // A background refresh that fails keeps the last good grid; only the first load and Refresh complain.
      if (!silent) toast.error("Failed to load tables");
    } finally {
      inFlightRef.current = false;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    getPosSettings()
      .then((res) => {
        const row = res?.data?.data ?? res?.data;
        setKitchenScreen(toKitchenMode(row?.kitchen_mode) === "screen");
      })
      .catch(() => setKitchenScreen(false));
    const interval = setInterval(() => load(true), POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") load(true);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load]);

  const viewer = useMemo(() => ({ userId, staffRole }), [userId, staffRole]);
  const tableNameById = useMemo(() => new Map(tables.map((t) => [t.id, t.name])), [tables]);
  const readyCandidates = useMemo(() => withReadyRefires(activeKots), [activeKots]);
  const { unseenByTable, acknowledgeTable } = useKotReadyAlerts({
    kots: readyCandidates,
    viewer,
    // Not before the first list is in, or every KOT that is already ready would announce itself on load.
    enabled: kitchenScreen && !loading,
    onNewlyReady: (ready) => {
      const labels = Array.from(new Set(ready.map((k) => tableNameById.get(k.table_id as number) ?? `Table ${k.table_id}`)));
      toast.success(`Food ready: ${labels.join(", ")}`, { duration: 8000 });
      playNewOrder();
      try {
        navigator.vibrate?.([200, 100, 200]);
      } catch {
        // Vibration is a nicety.
      }
    },
  });

  const openTable = (table: TableRow) => {
    acknowledgeTable(table.id);
    const running = kotsForTable(activeKots, table.id);
    navigate("/waiter/order", {
      state: {
        tableId: table.id,
        tableName: table.name,
        activeKotIds: running.map((k) => k.id),
      },
    });
  };

  const floors = useMemo(() => {
    const set = new Set<string>();
    tables.forEach((t) => {
      if (t.floor_name) set.add(t.floor_name);
    });
    return Array.from(set);
  }, [tables]);

  // The numbers on the buttons are those of the floor on screen.
  const { availableCount, occupiedCount, filteredTables } = useMemo(() => {
    const onFloor = tables.filter((t) => floorFilter === "all" || t.floor_name === floorFilter);
    const occupied = onFloor.filter((t) => kotsForTable(activeKots, t.id).length > 0);
    const occupiedIds = new Set(occupied.map((t) => t.id));
    return {
      availableCount: onFloor.length - occupied.length,
      occupiedCount: occupied.length,
      filteredTables: statusFilter === "all" ? onFloor : onFloor.filter((t) => occupiedIds.has(t.id) === (statusFilter === "occupied")),
    };
  }, [tables, activeKots, floorFilter, statusFilter]);

  if (loading) {
    return <div className="p-6 text-center text-slate-500">Loading tables…</div>;
  }

  return (
    <div className="min-h-screen bg-[#F1F3F6] pb-6" onClickCapture={playClick}>
      <header className="sticky top-0 z-10 flex items-center justify-between bg-[#0D47A1] px-4 py-3 text-white shadow lg:px-5 lg:py-3.5">
        <div className="flex items-center gap-3">
          {role === "admin" && (
            <button
              type="button"
              onClick={() => navigate("/dashboard")}
              title="Back to Dashboard"
              aria-label="Back to Dashboard"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 hover:bg-white/25"
            >
              <Home size={16} />
            </button>
          )}
          <div>
            <p className="text-xs uppercase tracking-wide text-white/70">Tables</p>
            <p className="text-sm font-bold lg:text-[17px]">{userName || "Waiter"}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => load()}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 hover:bg-white/25"
            title="Refresh"
          >
            <RefreshCw size={16} />
          </button>
          <StaffLogoutButton className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 hover:bg-white/25" />
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-2 px-2 pt-3 sm:px-3 lg:px-4">
        {([
          { key: "all", label: `All (${availableCount + occupiedCount})`, active: "bg-[#0D47A1] text-white" },
          { key: "available", label: `Available (${availableCount})`, active: "bg-emerald-600 text-white" },
          { key: "occupied", label: `Occupied (${occupiedCount})`, active: "bg-red-600 text-white" },
        ] as const).map((pill) => (
          <button
            key={pill.key}
            type="button"
            onClick={() => setStatusFilter(pill.key)}
            className={`rounded-full px-3 py-1 text-xs font-bold transition ${
              statusFilter === pill.key ? pill.active : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {pill.label}
          </button>
        ))}
        {floors.length > 1 && (
          <div className="ml-auto flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setFloorFilter("all")}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold ${floorFilter === "all" ? "bg-slate-800 text-white" : "bg-white text-slate-600 border border-slate-200"}`}
            >
              All Floors
            </button>
            {floors.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFloorFilter(f)}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold ${floorFilter === f ? "bg-slate-800 text-white" : "bg-white text-slate-600 border border-slate-200"}`}
              >
                {f}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="p-2 sm:p-3 lg:p-4">
        <TableGridPicker
          tables={filteredTables}
          emptyMessage={tables.length === 0 ? undefined : `No ${statusFilter === "all" ? "" : `${statusFilter} `}tables here.`}
          activeKots={activeKots}
          onSelectTable={openTable}
          readyCountByTable={unseenByTable}
          columnsClassName="grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-7"
          sectionLayout="rail"
          compact
        />
      </div>
    </div>
  );
}
