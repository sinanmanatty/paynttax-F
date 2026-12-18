import { useEffect, useState } from "react";
import CommonModal from "./CommonModal";
import { currencySign, formatMoney } from "../../utils/currency";
import { addonCartProduct, addonsTotal, type AddonOffer } from "../../utils/addons";

type Props = {
  open: boolean;
  dishName: string;
  offers: AddonOffer[];
  catalog: any[];
  // Called with the add-ons the cashier ticked (possibly none). The dish itself is added by the caller.
  onConfirm: (chosen: AddonOffer[]) => void;
  onClose: () => void;
};

// Shown when a dish that has paid add-ons is tapped on the order screen.
export default function AddonPickerModal({ open, dishName, offers, catalog, onConfirm, onClose }: Props) {
  const [picked, setPicked] = useState<Set<number>>(new Set());
  useEffect(() => {
    if (open) setPicked(new Set());
  }, [open]);

  const chosen = offers.filter((o) => picked.has(o.product_id));
  const total = addonsTotal(chosen, catalog);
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
        {offers.map((o) => {
          const price = Number(addonCartProduct(o, catalog).price) || 0;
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
              <span>{on ? "\u2713 " : ""}{o.name}</span>
              <span>+{currencySign()}{formatMoney(price)}</span>
            </button>
          );
        })}
        <div className="flex gap-2 pt-2">
          <button
            type="button"
            onClick={() => onConfirm([])}
            className="h-11 flex-1 rounded-md border border-[#E0E0E0] text-sm font-semibold text-slate-600 hover:bg-slate-50"
          >
            No add-ons
          </button>
          <button
            type="button"
            onClick={() => onConfirm(chosen)}
            disabled={chosen.length === 0}
            className="h-11 flex-1 rounded-md bg-[#0b74c4] text-sm font-bold text-white transition hover:bg-[#075f9f] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {chosen.length ? `Add (+${currencySign()}${formatMoney(total)})` : "Add"}
          </button>
        </div>
      </div>
    </CommonModal>
  );
}
