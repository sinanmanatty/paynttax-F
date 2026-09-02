import { useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";
import type { ActiveRole } from "../../../store/posOrderStore";

export type TableOption = {
  id: number;
  name: string;
  floor_name?: string | null;
  section_name?: string | null;
};
type Option = { id: number; name: string };

export type NewOrderPayload = {
  tableId: number | null;
  tableName: string | null;
  waiterId: number | null;
  waiterName: string | null;
  customerId: number | null;
  customerName: string | null;
  tokenNumber: string;
};

type Props = {
  open: boolean;
  activeRole: ActiveRole;
  tables: TableOption[];
  employees: Option[];
  customers: Option[];
  onConfirm: (payload: NewOrderPayload) => void;
  onClose: () => void;
};

// Opened by TopNav's "New Order (F1)" -- picks Section/Table (Restaurant)
// or Token # (Cafe), plus Waiter/Employee and Customer, all up front when
// a fresh order starts, instead of always-visible header dropdowns.
export default function NewOrderModal({
  open,
  activeRole,
  tables,
  employees,
  customers,
  onConfirm,
  onClose,
}: Props) {
  const [section, setSection] = useState("");
  const [tableId, setTableId] = useState<number | "">("");
  const [waiterId, setWaiterId] = useState<number | "">("");
  const [customerId, setCustomerId] = useState<number | "">("");
  const [tokenNumber, setTokenNumber] = useState("");

  // Reset fresh every time the modal opens -- this starts a new order, not
  // an edit of whatever the previous one had selected.
  useEffect(() => {
    if (!open) return;
    setSection("");
    setTableId("");
    setWaiterId("");
    setCustomerId("");
    setTokenNumber("");
  }, [open]);

  const sections = useMemo(() => {
    const names = new Set<string>();
    tables.forEach((t) => t.section_name && names.add(t.section_name));
    return Array.from(names);
  }, [tables]);

  const filteredTables = useMemo(
    () => (section ? tables.filter((t) => t.section_name === section) : tables),
    [tables, section],
  );

  if (!open) return null;

  const isRestaurant = activeRole === "RESTAURANT";

  const handleConfirm = () => {
    const table = tables.find((t) => t.id === tableId) ?? null;
    const waiter = employees.find((w) => w.id === waiterId) ?? null;
    const customer = customers.find((c) => c.id === customerId) ?? null;
    onConfirm({
      tableId: table?.id ?? null,
      tableName: table?.name ?? null,
      waiterId: waiter?.id ?? null,
      waiterName: waiter?.name ?? null,
      customerId: customer?.id ?? null,
      customerName: customer?.name ?? null,
      tokenNumber,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-lg bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#E0E0E0] bg-[#0D47A1] px-4 py-3 text-white">
          <span className="font-bold">New Order</span>
          <button type="button" onClick={onClose} className="text-white/80 hover:text-white">
            <X size={18} />
          </button>
        </div>

        <div className="space-y-3 p-4">
          {isRestaurant ? (
            <>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-slate-500">Section</label>
                <select
                  value={section}
                  onChange={(e) => {
                    setSection(e.target.value);
                    setTableId("");
                  }}
                  className="h-10 w-full rounded-md border border-[#E0E0E0] px-3 text-sm outline-none focus:border-[#0D47A1]"
                >
                  <option value="">All sections</option>
                  {sections.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-slate-500">Table</label>
                <select
                  value={tableId}
                  onChange={(e) => setTableId(e.target.value ? Number(e.target.value) : "")}
                  className="h-10 w-full rounded-md border border-[#E0E0E0] px-3 text-sm outline-none focus:border-[#0D47A1]"
                >
                  <option value="">Select table</option>
                  {filteredTables.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                      {t.floor_name ? ` — ${t.floor_name}` : ""}
                    </option>
                  ))}
                </select>
              </div>
            </>
          ) : (
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-500">Token # / Buzzer #</label>
              <input
                value={tokenNumber}
                onChange={(e) => setTokenNumber(e.target.value)}
                placeholder="e.g. 12"
                className="h-10 w-full rounded-md border border-[#E0E0E0] px-3 text-sm outline-none focus:border-[#0D47A1]"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-bold uppercase text-slate-500">
              {isRestaurant ? "Waiter" : "Employee"}
            </label>
            <select
              value={waiterId}
              onChange={(e) => setWaiterId(e.target.value ? Number(e.target.value) : "")}
              className="h-10 w-full rounded-md border border-[#E0E0E0] px-3 text-sm outline-none focus:border-[#0D47A1]"
            >
              <option value="">Select {isRestaurant ? "waiter" : "employee"}</option>
              {employees.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold uppercase text-slate-500">Customer</label>
            <select
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value ? Number(e.target.value) : "")}
              className="h-10 w-full rounded-md border border-[#E0E0E0] px-3 text-sm outline-none focus:border-[#0D47A1]"
            >
              <option value="">Walk-in / Cash Sale</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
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
            disabled={isRestaurant && tableId === ""}
            className="h-10 flex-1 rounded-md bg-[#1565C0] text-sm font-bold text-white transition hover:bg-[#0d4e9e] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Start Order
          </button>
        </div>
      </div>
    </div>
  );
}
