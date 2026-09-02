// Kitchen Display Screen -- station-scoped KOT item queue for a
// kitchen_staff user (users.assigned_kitchen_id). Every not-yet-completed
// item across every open KOT whose Product was assigned to this station
// (KOTItem.kitchen_id snapshot -- see backend
// repository/billing/KotRepository.py::get_kitchen_queue). Auto-polled
// every 15s (no push/WS layer exists in this codebase yet -- see project
// memory on the Waiter/Kitchen/Billing real-time-sync gap).
import { useEffect, useState, useCallback } from "react";
import { getKitchenQueue, updateKotItemStatus } from "../../services/creations/kotMasterService";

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
  items: KOTItem[];
};

const NEXT_STATUS: Record<string, string> = {
  pending: "in_progress",
  in_progress: "completed",
};

const NEXT_LABEL: Record<string, string> = {
  pending: "Start",
  in_progress: "Mark Ready",
};

export default function KDSPage() {
  const [kots, setKots] = useState<KOT[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyItemId, setBusyItemId] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await getKitchenQueue();
      setKots(res.data?.data ?? []);
      setError(null);
    } catch (err: any) {
      setError(err?.response?.data?.detail || "Failed to load kitchen queue");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const interval = setInterval(load, 15000);
    return () => clearInterval(interval);
  }, [load]);

  const advance = async (kotId: number, item: KOTItem) => {
    const next = NEXT_STATUS[item.line_status];
    if (!next) return;
    setBusyItemId(item.id);
    try {
      await updateKotItemStatus(kotId, item.id, next);
      await load();
    } catch (err: any) {
      setError(err?.response?.data?.detail || "Failed to update item status");
    } finally {
      setBusyItemId(null);
    }
  };

  if (loading) {
    return <div className="p-6 text-lg">Loading kitchen queue…</div>;
  }

  return (
    <div className="min-h-screen bg-neutral-900 p-4 text-white">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Kitchen Display</h1>
        <button
          onClick={load}
          className="rounded bg-neutral-700 px-3 py-1.5 text-sm hover:bg-neutral-600"
        >
          Refresh
        </button>
      </div>

      {error && (
        <div className="mb-4 rounded bg-red-900/60 px-4 py-2 text-sm">{error}</div>
      )}

      {kots.length === 0 ? (
        <div className="p-10 text-center text-neutral-400">Queue empty — nothing to prep.</div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {kots.map((k) => (
            <div key={k.id} className="rounded-lg bg-neutral-800 p-3 shadow">
              <div className="mb-2 flex items-center justify-between border-b border-neutral-700 pb-2">
                <span className="font-semibold">{k.kot_no}</span>
                <span className="text-xs text-neutral-400">
                  {k.table_name || k.order_type_name || "—"}
                </span>
              </div>
              <div className="space-y-2">
                {k.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between rounded bg-neutral-700/60 px-2 py-1.5"
                  >
                    <div>
                      <div className="text-sm font-medium">
                        {item.qty} {item.unit} × {item.product_name}
                      </div>
                      {item.specification && (
                        <div className="text-xs text-amber-300">{item.specification}</div>
                      )}
                      <div className="text-xs uppercase text-neutral-400">
                        {item.line_status.replace("_", " ")}
                      </div>
                    </div>
                    {NEXT_STATUS[item.line_status] && (
                      <button
                        onClick={() => advance(k.id, item)}
                        disabled={busyItemId === item.id}
                        className="rounded bg-emerald-600 px-2 py-1 text-xs font-semibold hover:bg-emerald-500 disabled:opacity-50"
                      >
                        {NEXT_LABEL[item.line_status]}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
