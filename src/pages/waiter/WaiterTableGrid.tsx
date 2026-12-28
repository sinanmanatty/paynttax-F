// Waiter landing screen (/waiter) -- mobile-first table grid, replaces
// routing waiters to the desktop RestaurantCafePOS screen (which has a
// fixed w-40 category rail + fixed w-[520px] cart panel, doesn't fit a
// phone/portrait-tablet viewport at all). Tap an available (green) table
// to start a new ticket, tap an occupied (red) one to see/add to its
// running order.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { ArrowLeftRight, Home, RefreshCw, ShoppingBag } from "lucide-react";
import { useAuthStore } from "../../store/authStore";
import { useUiClickSound } from "../../hooks/useUiClickSound";
import { useKotReadyAlerts } from "../../hooks/useKotReadyAlerts";
import { getFloorState, getTables } from "../../services/creations/kotMasterService";
import { getPosSettings } from "../../services/creations/posSettingsService";
import { toKitchenMode } from "../../utils/kitchenMode";
import { withReadyRefires } from "../../utils/kotRefire";
import { useVersionedPoll } from "../../hooks/useVersionedPoll";
import { getTableTransferCapability } from "../../services/billing/tableTransferService";
import TableTransferModal from "../../components/POS/rc/TableTransferModal";
import KitchenPrintAlerts from "../../components/POS/rc/KitchenPrintAlerts";
import type { KitchenPrintState } from "../../utils/kitchenPrint";
import { takeawayOrders, type FloorKot, type TakeawayOrder } from "./waiterFloor";
import StaffLogoutButton from "../../components/common/StaffLogoutButton";
import TableGridPicker, {
  kotsForTable,
  type TableGridRow as TableRow,
} from "../../components/POS/TableGridPicker";

const extractRows = (response: any) => {
  const data = response?.data?.data ?? response?.data ?? [];
  return Array.isArray(data) ? data : [];
};

// Tables themselves rarely change; their orders come from the floor state every 2.5 s.
const TABLES_MS = 60000;

export default function WaiterTableGrid() {
  const { playClick, playNewOrder } = useUiClickSound();
  const navigate = useNavigate();
  const role = useAuthStore((state) => state.role);
  const userName = useAuthStore((state) => state.user);
  const userId = useAuthStore((state) => state.userId);
  const staffRole = useAuthStore((state) => state.staffRole);

  const [tables, setTables] = useState<TableRow[]>([]);
  const [activeKots, setActiveKots] = useState<FloorKot[]>([]);
  const [canTransfer, setCanTransfer] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<"all" | "available" | "occupied">("all");
  const [floorFilter, setFloorFilter] = useState<string>("all");
  // Food-ready alerts only make sense when a kitchen screen marks lines Ready.
  const [kitchenScreen, setKitchenScreen] = useState(false);
  const inFlightRef = useRef(false);

  const loadTables = useCallback(async (silent = false) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    // Offered only when the server says so: the branch-table switch is on and this login may move tables. Asked again
    // with the tables, so a permission given or taken during the shift needs no new sign-in.
    void getTableTransferCapability().then((cap) => setCanTransfer(cap.enabled && cap.can_transfer));
    try {
      const rows = extractRows(await getTables({ forPos: true }));
      setTables(
        rows.map((t: any) => ({
          id: t.id,
          name: t.name,
          floor_name: t.floor_name ?? null,
          section_name: t.section_name ?? null,
          number_of_chairs: t.number_of_chairs ?? null,
          branch_id: t.branch_id ?? null,
        })),
      );
    } catch (err) {
      console.error(err);
      // A background refresh that fails keeps the last good grid; only the first load and Refresh complain.
      if (!silent) toast.error("Failed to load tables");
    } finally {
      inFlightRef.current = false;
      setLoading(false);
    }
  }, []);

  const [kitchenPrint, setKitchenPrint] = useState<KitchenPrintState | null>(null);
  const { reload: reloadFloor, lastAnswerAt, failed } = useVersionedPoll(getFloorState, (state) => {
    setActiveKots(state.data ?? []);
    setKitchenPrint(state.print ?? null);
  });
  const floorLoaded = lastAnswerAt !== null;

  useEffect(() => {
    void loadTables();
    getPosSettings()
      .then((res) => {
        const row = res?.data?.data ?? res?.data;
        setKitchenScreen(toKitchenMode(row?.kitchen_mode) === "screen");
      })
      .catch(() => setKitchenScreen(false));
    const interval = setInterval(() => loadTables(true), TABLES_MS);
    return () => clearInterval(interval);
  }, [loadTables]);

  const viewer = useMemo(() => ({ userId, staffRole }), [userId, staffRole]);
  const tableNameById = useMemo(() => new Map(tables.map((t) => [t.id, t.name])), [tables]);
  const readyCandidates = useMemo(() => withReadyRefires(activeKots), [activeKots]);
  const { unseenByTable, acknowledgeTable } = useKotReadyAlerts({
    kots: readyCandidates,
    viewer,
    // Not before the first list is in, or every KOT that is already ready would announce itself on load.
    enabled: kitchenScreen && floorLoaded,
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
    navigate("/waiter/order", { state: { tableId: table.id, tableName: table.name } });
  };

  const takeaways = useMemo(() => takeawayOrders(activeKots), [activeKots]);
  const openTakeaway = (order?: TakeawayOrder) =>
    navigate("/waiter/order", { state: { takeaway: true, token: order?.token ?? null, takeawayKey: order?.key } });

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

  if (loading || (!floorLoaded && !failed)) {
    return <div className="p-6 text-center text-slate-500">Loading tables…</div>;
  }

  return (
    <div className="min-h-screen bg-[#F1F3F6] pb-6" onClickCapture={playClick}>
      <header className="sticky top-0 z-10 flex items-center justify-between gap-2 bg-[#0D47A1] px-4 py-3 text-white shadow lg:px-5 lg:py-3.5">
        <div className="flex min-w-0 items-center gap-3">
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
          <div className="min-w-0">
            <p className="text-xs uppercase tracking-wide text-white/70">Tables</p>
            <p className="truncate text-sm font-bold lg:text-[17px]">{userName || "Waiter"}</p>
          </div>
        </div>
        <div className="flex shrink-0 gap-2">
          {canTransfer && (
            <button
              type="button"
              onClick={() => setTransferOpen(true)}
              title="Move a table's orders"
              aria-label="Transfer"
              className="flex h-9 min-w-9 items-center justify-center gap-1.5 rounded-full bg-white/15 text-xs font-bold hover:bg-white/25 min-[400px]:px-3"
            >
              <ArrowLeftRight size={15} /> <span className="max-[399px]:hidden">Transfer</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => openTakeaway()}
            className="flex h-9 items-center gap-1.5 rounded-full bg-white px-3 text-xs font-bold text-[#0D47A1] hover:bg-white/90"
          >
            <ShoppingBag size={15} /> Takeaway
          </button>
          <button
            type="button"
            aria-label="Refresh"
            onClick={() => {
              void loadTables();
              void reloadFloor();
            }}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 hover:bg-white/25"
            title="Refresh"
          >
            <RefreshCw size={16} />
          </button>
          <StaffLogoutButton className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 hover:bg-white/25" />
        </div>
      </header>

      {failed && (
        <div role="alert" className="bg-red-700 px-4 py-2 text-sm font-semibold text-white">
          No connection. Table states may be out of date. Trying again…
        </div>
      )}

      <KitchenPrintAlerts state={kitchenPrint} onChanged={reloadFloor} />

      {takeaways.length > 0 && (
        <div aria-label="Takeaway orders" role="group" className="flex gap-2 overflow-x-auto px-2 pt-3 sm:px-3 lg:px-4">
          {takeaways.map((o) => {
            const done = o.total > 0 && o.ready === o.total;
            return (
              <button
                key={o.key}
                type="button"
                onClick={() => openTakeaway(o)}
                className={`flex h-11 shrink-0 items-center gap-2 rounded-lg border px-3 text-sm font-bold ${done ? "border-emerald-500 bg-emerald-50 text-emerald-800" : "border-purple-300 bg-white text-purple-800"}`}
              >
                <ShoppingBag size={15} /> {o.label}
                {o.total > 0 && <span className="text-xs font-semibold">{done ? "Ready" : `${o.ready}/${o.total}`}</span>}
              </button>
            );
          })}
        </div>
      )}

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
      {(canTransfer || transferOpen) && (
        <TableTransferModal
          open={transferOpen}
          tables={tables}
          activeKots={activeKots}
          onClose={() => setTransferOpen(false)}
          onTransferred={reloadFloor}
          onRefresh={reloadFloor}
        />
      )}
    </div>
  );
}
