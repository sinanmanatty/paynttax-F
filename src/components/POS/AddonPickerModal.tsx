import { useEffect, useState } from "react";
import CommonModal from "./CommonModal";
import { currencySign, formatMoney } from "../../utils/currency";
import { addonDisplayPrice, addonsTotal, requiredChosen, type AddonOffer } from "../../utils/addons";

type Props = {
  open: boolean;
  dishName: string;
  offers: AddonOffer[];
  catalog: any[];
  /** When true, modal was opened from an existing cart line (adds only selected add-ons, not the dish again). */
  addonsOnly?: boolean;
  /** Plates of the cart line. Above one, the cashier can put the add-ons on a single plate. */
  dishQty?: number;
  // Called with the add-ons the cashier ticked (possibly none).
  onConfirm: (chosen: AddonOffer[], onOnePlate: boolean) => void;
  onClose: () => void;
};

// Paid add-ons picker for a dish. Opened from the cart line's Add-ons button, so optional add-ons never
// block 1-tap ordering; it opens by itself only for a dish with a required or asked-for add-on.
export default function AddonPickerModal({ open, dishName, offers, catalog, addonsOnly = false, dishQty = 1, onConfirm, onClose }: Props) {
  const [onePlate, setOnePlate] = useState(false);
  const [picked, setPicked] = useState<Set<number>>(new Set());
  useEffect(() => {
    if (open) {
      setPicked(new Set());
      setOnePlate(false);
    }
  }, [open]);

  const chosen = offers.filter((o) => picked.has(o.product_id));
  const total = addonsTotal(chosen, catalog) * (addonsOnly && !onePlate ? dishQty : 1);
  const mustChoose = !addonsOnly && !requiredChosen(offers, chosen);
  const required = offers.filter((o) => o.is_required);
  const toggle = (id: number) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <CommonModal open={open} onClose={onClose} title={`${dishName} - add-ons`} width="max-w-sm">
      <div className="space-y-2">
        {!addonsOnly && required.length > 0 && (
          <p className={`text-xs font-bold ${mustChoose ? "text-red-600" : "text-emerald-700"}`}>
            {required.length === 1 ? `Comes with ${required[0].name}: tap to confirm` : `Choose at least one: ${required.map((o) => o.name).join(", ")}`}
          </p>
        )}
        {addonsOnly && dishQty > 1 && (
          <div role="group" aria-label="Plates" className="flex overflow-hidden rounded-md border border-slate-300 text-xs font-bold">
            {[[false, `On all ${dishQty}`], [true, "On 1 only"]].map(([value, label]) => (
              <button
                key={String(label)}
                type="button"
                aria-pressed={onePlate === value}
                onClick={() => setOnePlate(value as boolean)}
                className={`h-10 flex-1 ${onePlate === value ? "bg-[#0146AD] text-white" : "bg-white text-slate-600"}`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        {offers.map((o) => {
          const price = addonDisplayPrice(o, catalog);
          const on = picked.has(o.product_id);
          return (
            <button
              key={o.product_id}
              type="button"
              onClick={() => toggle(o.product_id)}
              aria-pressed={on}
              className={`flex w-full items-center justify-between rounded-md border px-3 py-2 text-sm font-semibold ${
                on ? "border-[#0146AD] bg-[#eaf1fc] text-[#0146AD]" : "border-slate-300 text-[#081b3f] hover:border-[#0146AD]"
              }`}
            >
              <span>{on ? "\u2713 " : ""}{o.name}{!addonsOnly && o.is_required && <span className="ml-1 text-xs text-red-600">*</span>}</span>
              <span>+{currencySign()}{formatMoney(price)}</span>
            </button>
          );
        })}
        <div className="flex gap-2 pt-2">
          <button
            type="button"
            onClick={() => (addonsOnly || required.length > 0 ? onClose() : onConfirm([], false))}
            className="h-11 flex-1 rounded-md border border-[#E0E0E0] text-sm font-semibold text-slate-600 hover:bg-slate-50"
          >
            {addonsOnly || required.length > 0 ? "Cancel" : "No add-ons"}
          </button>
          <button
            type="button"
            onClick={() => onConfirm(chosen, onePlate)}
            disabled={mustChoose || (addonsOnly && chosen.length === 0)}
            className="h-11 flex-1 rounded-md bg-[#0b74c4] text-sm font-bold text-white transition hover:bg-[#075f9f] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {chosen.length ? `Add (+${currencySign()}${formatMoney(total)})` : "Add"}
          </button>
        </div>
      </div>
    </CommonModal>
  );
}
