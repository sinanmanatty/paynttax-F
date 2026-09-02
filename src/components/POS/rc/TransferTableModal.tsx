import { useEffect, useState } from "react";
import { X } from "lucide-react";
import type { TableOption } from "./NewOrderModal";

type Props = {
  open: boolean;
  tables: TableOption[];
  currentTableId: number | null;
  currentTableName: string | null;
  submitting: boolean;
  onConfirm: (tableId: number) => void;
  onClose: () => void;
};

// Moves the running KOT(s) on this order to a different physical table --
// backend PUT /kot/{id}/table-transfer (waiter_or_admin) updates
// table_id/floor_id/section_id on the SAME KOT row, doesn't spawn a new
// ticket or touch items/billing progress. See repository/billing/
// KotRepository.py::transfer_kot_table.
export default function TransferTableModal({
  open,
  tables,
  currentTableId,
  currentTableName,
  submitting,
  onConfirm,
  onClose,
}: Props) {
  const [tableId, setTableId] = useState<number | "">("");

  useEffect(() => {
    if (!open) return;
    setTableId("");
  }, [open]);

  if (!open) return null;

  const handleConfirm = () => {
    if (tableId === "") return;
    onConfirm(tableId);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-sm rounded-lg bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#E0E0E0] bg-[#0D47A1] px-4 py-3 text-white">
          <span className="font-bold">Transfer Table</span>
          <button type="button" onClick={onClose} className="text-white/80 hover:text-white">
            <X size={18} />
          </button>
        </div>

        <div className="space-y-3 p-4">
          <p className="text-sm text-slate-600">
            Currently on: <span className="font-semibold">{currentTableName || "—"}</span>
          </p>

          <div>
            <label className="mb-1 block text-xs font-bold uppercase text-slate-500">
              Move To Table
            </label>
            <select
              value={tableId}
              onChange={(e) => setTableId(e.target.value ? Number(e.target.value) : "")}
              className="h-10 w-full rounded-md border border-[#E0E0E0] px-3 text-sm outline-none focus:border-[#0D47A1]"
            >
              <option value="">Select table</option>
              {tables
                .filter((t) => t.id !== currentTableId)
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                    {t.floor_name ? ` — ${t.floor_name}` : ""}
                  </option>
                ))}
            </select>
          </div>
        </div>

        <div className="flex gap-2 border-t border-[#E0E0E0] p-4">
          <button
            type="button"
            onClick={onClose}
            className="h-10 flex-1 rounded-md border border-[#E0E0E0] text-sm font-semibold text-slate-600 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={tableId === "" || submitting}
            className="h-10 flex-1 rounded-md bg-[#1565C0] text-sm font-bold text-white transition hover:bg-[#0d4e9e] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? "Moving…" : "Confirm Transfer"}
          </button>
        </div>
      </div>
    </div>
  );
}
