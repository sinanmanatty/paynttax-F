import { useEffect, useState } from "react";
import { X } from "lucide-react";
import Select from "../../common/Select";
import { backdropDismiss } from "../../../utils/backdropDismiss";
import { currencyMark } from "../../../utils/currency";

type Kitchen = { id: number; name: string };

export type OpenItemInput = {
  name: string;
  qty: number;
  rate: number;
  tax_pct: number;
  kitchen_id?: number | null;
};

type Props = {
  open: boolean;
  kitchens: Kitchen[];
  submitting: boolean;
  onConfirm: (input: OpenItemInput) => void;
  onClose: () => void;
};

// Open Item -- "a dynamic, manually named/priced dish entered during order
// taking" (no catalog Product behind it). admin/cashier only -- gated by
// the caller (RestaurantCafePOS.tsx / TopNav.tsx "Open Item" button,
// !isWaiter), and re-enforced server-side in create_kot_handler since a
// raw API call could otherwise bypass a UI-only gate.
export default function OpenItemModal({ open, kitchens, submitting, onConfirm, onClose }: Props) {
  const [name, setName] = useState("");
  const [qty, setQty] = useState("1");
  const [rate, setRate] = useState("");
  const [taxPct, setTaxPct] = useState("0");
  const [kitchenId, setKitchenId] = useState<number | "">("");

  useEffect(() => {
    if (!open) return;
    setName("");
    setQty("1");
    setRate("");
    setTaxPct("0");
    setKitchenId("");
  }, [open]);

  if (!open) return null;

  const qtyNum = Number(qty) || 0;
  const rateNum = Number(rate) || 0;
  const canConfirm = name.trim() !== "" && qtyNum > 0 && rateNum >= 0;

  const handleConfirm = () => {
    if (!canConfirm) return;
    onConfirm({
      name: name.trim(),
      qty: qtyNum,
      rate: rateNum,
      tax_pct: Number(taxPct) || 0,
      kitchen_id: kitchenId === "" ? null : kitchenId,
    });
  };

  return (
    <div {...backdropDismiss(onClose)} className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-sm rounded-lg bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#E0E0E0] bg-[#0D47A1] px-4 py-3 text-white">
          <span className="font-bold">Open Item</span>
          <button type="button" onClick={onClose} className="text-white/80 hover:text-white">
            <X size={18} />
          </button>
        </div>

        <div className="space-y-3 p-4">
          <div>
            <label className="mb-1 block text-xs font-bold uppercase text-slate-500">
              Item Name
            </label>
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Chef's Special Thali"
              className="h-10 w-full rounded-md border border-[#E0E0E0] px-3 text-sm outline-none focus:border-[#0D47A1]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-500">Qty</label>
              <input
                type="number"
                min={1}
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                className="h-10 w-full rounded-md border border-[#E0E0E0] px-3 text-sm outline-none focus:border-[#0D47A1]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-500">
                Rate ({currencyMark()})
              </label>
              <input
                type="number"
                min={0}
                value={rate}
                onChange={(e) => setRate(e.target.value)}
                placeholder="0.00"
                className="h-10 w-full rounded-md border border-[#E0E0E0] px-3 text-sm outline-none focus:border-[#0D47A1]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold uppercase text-slate-500">
              Tax %
            </label>
            <input
              type="number"
              min={0}
              value={taxPct}
              onChange={(e) => setTaxPct(e.target.value)}
              className="h-10 w-full rounded-md border border-[#E0E0E0] px-3 text-sm outline-none focus:border-[#0D47A1]"
            />
          </div>

          {/* Optional -- no Product row behind this line, so there's
              nothing for the kitchen queue to snapshot a station from
              unless one is picked here directly. Leaving it unset just
              means the item won't show on any kitchen_staff's KDS queue
              (still fine for a pre-prepared item, a misc charge, or a
              non-KOT/counter tenant). */}
          <div>
            <label className="mb-1 block text-xs font-bold uppercase text-slate-500">
              Kitchen Station <span className="font-normal normal-case text-slate-400">(optional)</span>
            </label>
            <Select
              value={kitchenId}
              onChange={(e) => setKitchenId(e.target.value ? Number(e.target.value) : "")}
              className="h-10 w-full rounded-md border border-[#E0E0E0] px-3 text-sm outline-none focus:border-[#0D47A1]"
            >
              <option value="">No Station Assigned</option>
              {kitchens.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.name}
                </option>
              ))}
            </Select>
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
            disabled={!canConfirm || submitting}
            className="h-10 flex-1 rounded-md bg-[#1565C0] text-sm font-bold text-white transition hover:bg-[#0d4e9e] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? "Adding…" : "Add to Cart"}
          </button>
        </div>
      </div>
    </div>
  );
}
