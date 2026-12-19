import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";

import CommonModal from "./CommonModal";
import { getKots } from "../../services/creations/kotMasterService";
import { isKotBillable } from "../../utils/kotBilling";
import { currencyCode, formatMoney } from "../../utils/currency";

type KotCard = {
  id: number;
  kot_no: string;
  kot_date: string;
  status: string;
  table_text: string;
  order_type_name: string;
  employee_name: string;
  customer_name: string;
  grand_total: number;
};

const normalizeStatus = (status?: string | null) =>
  String(status || "pending").toLowerCase();

const formatDate = (value?: string | null) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const toCard = (row: any): KotCard => ({
  id: row.id,
  kot_no: row.kot_no || `KOT #${row.id}`,
  kot_date: formatDate(row.kot_date),
  status: normalizeStatus(row.status),
  table_text:
    [row.floor_name, row.section_name, row.table_name || row.table_no]
      .filter(Boolean)
      .join(" / ") || "-",
  order_type_name: row.order_type_name || "-",
  employee_name: row.employee_name || "-",
  customer_name: row.customer_name || "Cash Sale",
  grand_total: Number(row.grand_total || 0),
});

type Step = "source_type" | "kot_list";

interface KotBillingPickerModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: (kotIds: number[]) => void;
}

export default function KotBillingPickerModal({
  open,
  onClose,
  onConfirm,
}: KotBillingPickerModalProps) {
  // mysalebooks.com's "Create Invoice From" doesn't drop straight into the
  // KOT list — it shows a source-type picker first (KOT is the only option
  // wired up on our side today; Sales Order/Quotation/Delivery Note already
  // exist as source types in Createinvoicefrommodal.tsx's non-POS flow, but
  // none of those have a POS-cart destination built, so they're not offered
  // here). Step mirrors that: pick "KOT" first, then see the checkbox list.
  const [step, setStep] = useState<Step>("source_type");
  const [loading, setLoading] = useState(false);
  const [kots, setKots] = useState<KotCard[]>([]);
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  useEffect(() => {
    if (!open) return;

    setStep("source_type");
    setSearch("");
    setSelectedIds([]);
    setLoading(true);

    getKots()
      .then((res) => {
        const raw = res?.data?.data ?? res?.data ?? [];
        const rows = Array.isArray(raw) ? raw : [];
        const billable = rows.filter(isKotBillable).map(toCard);
        setKots(billable);
      })
      .catch(() => setKots([]))
      .finally(() => setLoading(false));
  }, [open]);

  const filteredKots = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return kots;
    return kots.filter((kot) =>
      [kot.kot_no, kot.table_text, kot.order_type_name, kot.employee_name, kot.customer_name]
        .join(" ")
        .toLowerCase()
        .includes(term),
    );
  }, [kots, search]);

  const toggle = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleDone = () => {
    if (selectedIds.length === 0) return;
    onConfirm(selectedIds);
  };

  if (step === "source_type") {
    return (
      <CommonModal open={open} onClose={onClose} title="Create Invoice From" width="max-w-xl">
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => setStep("kot_list")}
            className="flex h-11 w-full items-center rounded-md border border-slate-300 px-4 text-sm font-semibold text-[#081b3f] transition hover:border-[#0146AD] hover:bg-blue-50"
          >
            KOT
          </button>

          <div className="-mx-5 -mb-5 mt-2 flex items-center justify-end border-t border-slate-200 bg-slate-50 px-5 py-3">
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-md bg-red-500 px-5 text-sm font-bold text-white transition hover:bg-red-600"
            >
              Back
            </button>
          </div>
        </div>
      </CommonModal>
    );
  }

  return (
    <CommonModal open={open} onClose={onClose} title="Create Invoice From" width="max-w-xl">
      <div className="space-y-3">
        <div className="relative">
          <Search
            size={16}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by KOT no, table, order type, employee..."
            className="h-9 w-full rounded-md border border-slate-300 bg-white pl-9 pr-3 text-sm outline-none focus:border-[#0146AD]"
          />
        </div>

        <div className="max-h-96 space-y-2 overflow-y-auto">
          {loading ? (
            <div className="px-2 py-8 text-center text-sm text-slate-400">
              Loading KOTs...
            </div>
          ) : filteredKots.length === 0 ? (
            <div className="px-2 py-8 text-center text-sm text-slate-400">
              No billable KOTs found.
            </div>
          ) : (
            filteredKots.map((kot) => {
              const checked = selectedIds.includes(kot.id);
              return (
                <label
                  key={kot.id}
                  className={`flex items-start gap-3 rounded-lg border px-4 py-3 cursor-pointer transition-colors ${
                    checked
                      ? "border-[#0146AD] bg-blue-50"
                      : "border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggle(kot.id)}
                    className="mt-1 h-4 w-4 accent-[#0146AD]"
                  />
                  <div className="min-w-0 flex-1 text-sm text-[#081b3f]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold">{kot.kot_no}</span>
                      <span className="font-bold">
                        {currencyCode()} {formatMoney(kot.grand_total)}
                      </span>
                    </div>
                    <div className="mt-1 grid grid-cols-2 gap-x-3 gap-y-0.5 text-xs text-slate-500">
                      <span>Date: {kot.kot_date}</span>
                      <span>Table: {kot.table_text}</span>
                      <span>Order Type: {kot.order_type_name}</span>
                      <span>Employee: {kot.employee_name}</span>
                      <span className="col-span-2">
                        Customer: {kot.customer_name}
                      </span>
                    </div>
                  </div>
                </label>
              );
            })
          )}
        </div>

        <div className="-mx-5 -mb-5 mt-2 flex items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-5 py-3">
          <span className="text-xs font-semibold text-slate-500">
            {selectedIds.length} selected
          </span>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setStep("source_type")}
              className="h-9 rounded-md bg-red-500 px-5 text-sm font-bold text-white transition hover:bg-red-600"
            >
              Back
            </button>
            <button
              type="button"
              onClick={handleDone}
              disabled={selectedIds.length === 0}
              className="h-9 rounded-md bg-[#0146AD] px-7 text-sm font-bold text-white transition hover:bg-[#003f98] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </CommonModal>
  );
}
