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
import { getTables, getKots } from "../../services/creations/kotMasterService";

type TableRow = {
  id: number;
  name: string;
  floor_name: string | null;
  section_name: string | null;
};

type ActiveKot = {
  id: number;
  kot_no: string;
  table_id: number | null;
  is_cancelled: boolean;
  billing_state: "not_billed" | "partially_billed" | "fully_billed";
  grand_total: number;
};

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

  const kotsForTable = (tableId: number) =>
    activeKots.filter(
      (k) => k.table_id === tableId && !k.is_cancelled && k.billing_state !== "fully_billed",
    );

  const openTable = (table: TableRow) => {
    const running = kotsForTable(table.id);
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
    <div className="min-h-screen bg-[#F1F3F6] pb-6">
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

      <div className="grid grid-cols-2 gap-3 p-3 sm:grid-cols-3 md:grid-cols-4">
        {tables.map((table) => {
          const running = kotsForTable(table.id);
          const occupied = running.length > 0;
          const total = running.reduce((sum, k) => sum + (k.grand_total || 0), 0);

          return (
            <button
              key={table.id}
              type="button"
              onClick={() => openTable(table)}
              className={`flex min-h-[92px] flex-col items-center justify-center gap-1 rounded-xl p-3 text-center shadow-sm active:scale-95 transition ${
                occupied
                  ? "bg-[#FEE2E2] border-2 border-[#DC2626] text-[#7F1D1D]"
                  : "bg-[#DCFCE7] border-2 border-[#16A34A] text-[#14532D]"
              }`}
            >
              <span className="text-base font-extrabold">{table.name}</span>
              {table.floor_name && <span className="text-[10px] opacity-70">{table.floor_name}</span>}
              {occupied ? (
                <span className="text-[11px] font-semibold">
                  {running.length} KOT{running.length > 1 ? "s" : ""} · ₹{total.toFixed(0)}
                </span>
              ) : (
                <span className="text-[11px] font-semibold">Available</span>
              )}
            </button>
          );
        })}
      </div>

      {tables.length === 0 && (
        <div className="p-10 text-center text-slate-400">No tables configured yet.</div>
      )}
    </div>
  );
}
