// Waiter landing screen (/waiter) -- mobile-first table grid, replaces
// routing waiters to the desktop RestaurantCafePOS screen (which has a
// fixed w-40 category rail + fixed w-[520px] cart panel, doesn't fit a
// phone/portrait-tablet viewport at all). Tap an available (green) table
// to start a new ticket, tap an occupied (red) one to see/add to its
// running order.
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { LogOut, RefreshCw } from "lucide-react";
import { useAuthStore } from "../../store/authStore";
import { useUiClickSound } from "../../hooks/useUiClickSound";
import { getTables, getKots } from "../../services/creations/kotMasterService";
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

export default function WaiterTableGrid() {
  const { playClick } = useUiClickSound();
  const navigate = useNavigate();
  const lockTerminal = useAuthStore((state) => state.lockTerminal);
  const userName = useAuthStore((state) => state.user);

  const [tables, setTables] = useState<TableRow[]>([]);
  const [activeKots, setActiveKots] = useState<ActiveKot[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const { from_date, to_date } = todayWindow();
      const [tablesRes, kotsRes] = await Promise.all([
        getTables(),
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
      toast.error("Failed to load tables");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openTable = (table: TableRow) => {
    const running = kotsForTable(activeKots, table.id);
    navigate("/waiter/order", {
      state: {
        tableId: table.id,
        tableName: table.name,
        activeKotIds: running.map((k) => k.id),
      },
    });
  };

  const handleLockTerminal = () => {
    lockTerminal();
    navigate("/pin-login");
  };

  if (loading) {
    return <div className="p-6 text-center text-slate-500">Loading tables…</div>;
  }

  return (
    <div className="min-h-screen bg-[#F1F3F6] pb-6" onClickCapture={playClick}>
      <header className="sticky top-0 z-10 flex items-center justify-between bg-[#0D47A1] px-4 py-3 text-white shadow">
        <div>
          <p className="text-xs uppercase tracking-wide text-white/70">Tables</p>
          <p className="text-sm font-bold">{userName || "Waiter"}</p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={load}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 hover:bg-white/25"
            title="Refresh"
          >
            <RefreshCw size={16} />
          </button>
          <button
            type="button"
            onClick={handleLockTerminal}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 hover:bg-white/25"
            title="Lock Terminal / Switch Staff"
          >
            <LogOut size={16} />
          </button>
        </div>
      </header>

      <div className="p-3">
        <TableGridPicker
          tables={tables}
          activeKots={activeKots}
          onSelectTable={openTable}
          columnsClassName="grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6"
        />
      </div>
    </div>
  );
}
