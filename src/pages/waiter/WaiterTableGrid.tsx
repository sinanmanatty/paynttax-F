// Waiter landing screen (/waiter) -- mobile-first table grid, replaces
// routing waiters to the desktop RestaurantCafePOS screen (which has a
// fixed w-40 category rail + fixed w-[520px] cart panel, doesn't fit a
// phone/portrait-tablet viewport at all). Tap an available (green) table
// to start a new ticket, tap an occupied (red) one to see/add to its
// running order.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { RefreshCw } from "lucide-react";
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
  const userName = useAuthStore((state) => state.user);
  const userId = useAuthStore((state) => state.userId);
  const staffRole = useAuthStore((state) => state.staffRole);

  const [tables, setTables] = useState<TableRow[]>([]);
  const [activeKots, setActiveKots] = useState<ActiveKot[]>([]);
  const [loading, setLoading] = useState(true);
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

  if (loading) {
    return <div className="p-6 text-center text-slate-500">Loading tables…</div>;
  }

  return (
    <div className="min-h-screen bg-[#F1F3F6] pb-6" onClickCapture={playClick}>
      <header className="sticky top-0 z-10 flex items-center justify-between bg-[#0D47A1] px-4 py-3 text-white shadow lg:px-5 lg:py-3.5">
        <div>
          <p className="text-xs uppercase tracking-wide text-white/70">Tables</p>
          <p className="text-sm font-bold lg:text-[17px]">{userName || "Waiter"}</p>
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

      <div className="p-2 sm:p-3 lg:p-4">
        <TableGridPicker
          tables={tables}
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
