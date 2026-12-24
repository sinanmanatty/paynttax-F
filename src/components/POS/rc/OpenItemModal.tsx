import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Loader2, X } from "lucide-react";
import Select from "../../common/Select";
import { createProduct } from "../../../services/creations/productService";
import { backdropDismiss } from "../../../utils/backdropDismiss";
import { currencyCode, currencyMark, currencySign, formatMoney } from "../../../utils/currency";
import { roundMoney } from "../../../utils/money";
import { itemPriceFields, loadSalesTaxes, taxesAtRate, type SalesTax } from "../../../utils/salesTax";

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

const taxPresetsForCurrency = (): string[] => {
  const iso = currencyCode().trim().toUpperCase();
  if (iso === "SAR") return ["0", "15"];
  if (iso === "BHD") return ["0", "10"];
  if (iso === "AED" || iso === "OMR") return ["0", "5"];
  if (iso === "KWD" || iso === "QAR") return ["0"];
  return ["0", "5", "12", "18"];
};

// Open Item -- "a dynamic, manually named/priced dish entered during order
// taking" (no catalog Product behind it unless cashier checks "Save to menu").
// admin/cashier only -- gated by the caller (RestaurantCafePOS.tsx / TopNav.tsx
// "Open Item" button, !isWaiter), and re-enforced server-side in create_kot_handler.
export default function OpenItemModal({ open, kitchens, submitting, onConfirm, onClose }: Props) {
  const [name, setName] = useState("");
  const [qty, setQty] = useState("1");
  const [rate, setRate] = useState("");
  const [taxPct, setTaxPct] = useState("0");
  const [kitchenId, setKitchenId] = useState<number | "">("");
  const [saveToMenu, setSaveToMenu] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);
  // Tax Master, read only when the item is to be saved: a saved item needs a tax, not just a percentage.
  const [taxes, setTaxes] = useState<SalesTax[] | null>(null);
  const [taxId, setTaxId] = useState<number | null>(null);

  useEffect(() => {
    if (!open) return;
    setName("");
    setQty("1");
    setRate("");
    setTaxPct("0");
    setKitchenId("");
    setSaveToMenu(false);
    setTaxId(null);
  }, [open]);

  useEffect(() => {
    if (!saveToMenu || taxes) return;
    loadSalesTaxes().then(setTaxes).catch(() => toast.error("Could not load the taxes. Try again."));
  }, [saveToMenu, taxes]);

  if (!open) return null;

  const qtyNum = Number(qty) || 0;
  const rateNum = Number(rate) || 0;
  const taxNum = Math.max(0, Number(taxPct) || 0);
  const lineSubtotal = qtyNum * rateNum;
  const lineTax = lineSubtotal * (taxNum / 100);
  const lineTotal = lineSubtotal + lineTax;
  const matches = taxNum > 0 ? taxesAtRate(taxes ?? [], taxNum) : [];
  const menuTax = matches.find((t) => t.id === taxId) ?? matches[0] ?? null;
  const taxMissing = saveToMenu && taxNum > 0 && !menuTax;
  const canConfirm = name.trim() !== "" && qtyNum > 0 && rateNum >= 0 && taxNum <= 100 && !taxMissing;
  const busy = submitting || savingProduct;

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!canConfirm || busy) return;
    const trimmedName = name.trim();
    const resolvedKitchen = kitchenId === "" ? null : kitchenId;

    if (saveToMenu) {
      setSavingProduct(true);
      try {
        await createProduct({
          name: trimmedName,
          item_type: "product",
          ...itemPriceFields(rateNum, menuTax, roundMoney),
          is_non_inventory: true,
          requires_kitchen: resolvedKitchen !== null,
          kitchen_id: resolvedKitchen,
          show_in_kot: true,
        });
        toast.success(`Saved "${trimmedName}" to menu`);
      } catch (err: any) {
        toast.error(err?.response?.data?.detail || "Could not save item to menu");
        setSavingProduct(false);
        return;
      } finally {
        setSavingProduct(false);
      }
    }

    onConfirm({
      name: trimmedName,
      qty: qtyNum,
      rate: rateNum,
      tax_pct: taxNum,
      kitchen_id: resolvedKitchen,
    });
  };

  return (
    <div {...backdropDismiss(() => !busy && onClose())} className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <form onSubmit={handleSubmit} className="w-full max-w-sm overflow-hidden rounded-lg bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#E0E0E0] bg-[#0D47A1] px-4 py-3 text-white">
          <span className="font-bold">Open Item</span>
          <button type="button" onClick={onClose} disabled={busy} className="text-white/80 hover:text-white disabled:opacity-50">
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
              required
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
                step="any"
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
                step="any"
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
            <div className="flex items-center gap-1.5">
              {taxPresetsForCurrency().map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => setTaxPct(pct)}
                  className={`h-9 flex-1 rounded-md border text-xs font-bold transition ${
                    taxPct === pct
                      ? "border-[#0D47A1] bg-blue-50 text-[#0D47A1]"
                      : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {pct}%
                </button>
              ))}
              <input
                type="number"
                min={0}
                max={100}
                step="any"
                value={taxPct}
                onChange={(e) => setTaxPct(e.target.value)}
                aria-label="Custom tax percent"
                className="h-9 w-16 rounded-md border border-[#E0E0E0] px-2 text-center text-xs font-semibold outline-none focus:border-[#0D47A1]"
              />
            </div>
          </div>

          {/* Optional -- no Product row behind this line, so there's
              nothing for the kitchen queue to snapshot a station from
              unless one is picked here directly. */}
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

          <label className="flex items-start gap-2 rounded-md border border-slate-200 bg-slate-50 p-2.5 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={saveToMenu}
              onChange={(e) => setSaveToMenu(e.target.checked)}
              className="mt-0.5"
            />
            <span>
              <strong>Save to menu</strong> for future orders (non-inventory item at this rate &amp; tax %)
            </span>
          </label>
          {saveToMenu && matches.length > 1 && (
            <Select
              value={menuTax?.id ?? ""}
              onChange={(e) => setTaxId(Number(e.target.value) || null)}
              aria-label="Tax for the menu item"
              className="h-9 w-full rounded-md border border-[#E0E0E0] bg-white px-2 text-xs outline-none focus:border-[#0D47A1]"
            >
              {matches.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </Select>
          )}
          {taxMissing && taxes && (
            <p className="text-xs text-red-600">
              Tax Master has no {taxNum}% tax. Add it there first, or untick Save to menu.
            </p>
          )}

          {qtyNum > 0 && rateNum > 0 && (
            <div className="flex items-center justify-between rounded-md bg-blue-50/70 px-3 py-2 text-xs">
              <span className="text-slate-600">
                {currencySign()}{formatMoney(lineSubtotal)} + tax {currencySign()}{formatMoney(lineTax)}
              </span>
              <span className="text-sm font-extrabold text-[#0D47A1]">
                {currencySign()}{formatMoney(lineTotal)}
              </span>
            </div>
          )}
        </div>

        <div className="flex gap-2 border-t border-[#E0E0E0] p-4">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="h-10 flex-1 rounded-md border border-[#E0E0E0] text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!canConfirm || busy}
            className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-md bg-[#1565C0] text-sm font-bold text-white transition hover:bg-[#0d4e9e] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy && <Loader2 size={14} className="animate-spin" />}
            {savingProduct ? "Saving…" : submitting ? "Adding…" : "Add to Cart"}
          </button>
        </div>
      </form>
    </div>
  );
}
