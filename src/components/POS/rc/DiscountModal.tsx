import { useEffect, useState } from "react";
import CommonModal from "../CommonModal";
import { currencyMark, currencySign, formatMoney } from "../../../utils/currency";
import { currencyDecimals, moneyStep } from "../../../utils/money";

type Props = {
  open: boolean;
  subtotal: number;
  discountAmount: number;
  onConfirm: (amount: number) => void;
  onClose: () => void;
};

// Bill-level discount -- same modal pattern (CommonModal + labeled inputs +
// Cancel/Done footer) as CartItemEditModal in pos.tsx, swapped in for the
// old window.prompt(). Percent is a two-way-bound convenience against the
// cart subtotal purely on this screen; only the flat rupee amount is
// actually stored (orderMeta.discountAmount) and sent to calcTaxTotals,
// same as before -- there's no per-order discount_pct concept downstream.
export default function DiscountModal({ open, subtotal, discountAmount, onConfirm, onClose }: Props) {
  const [pct, setPct] = useState("0");
  const [amount, setAmount] = useState(() => (0).toFixed(currencyDecimals()));

  useEffect(() => {
    if (!open) return;
    const amt = Number(discountAmount || 0);
    const p = subtotal > 0 ? (amt / subtotal) * 100 : 0;
    setAmount(amt.toFixed(currencyDecimals()));
    setPct(p.toFixed(2));
  }, [open, discountAmount, subtotal]);

  const updatePct = (value: string) => {
    const p = Number(value || 0);
    setPct(value);
    setAmount(((subtotal * p) / 100).toFixed(currencyDecimals()));
  };

  const updateAmount = (value: string) => {
    const amt = Number(value || 0);
    const p = subtotal > 0 ? (amt / subtotal) * 100 : 0;
    setAmount(value);
    setPct(p.toFixed(2));
  };

  const handleDone = () => {
    onConfirm(Number(amount || 0) || 0);
  };

  const fieldCls =
    "h-9 w-full rounded-md border border-slate-300 px-3 text-sm text-[#081b3f] outline-none focus:border-[#0146AD] focus:ring-1 focus:ring-[#0146AD]";
  const labelCls = "text-xs font-semibold text-[#081b3f]";

  return (
    <CommonModal open={open} onClose={onClose} title="Bill Discount" width="max-w-md">
      <div className="space-y-3">
        <div className="rounded-md bg-slate-50 px-3 py-2 text-sm">
          <p className="flex justify-between text-slate-600">
            <span>Subtotal</span>
            <span className="font-semibold text-[#081b3f]">{currencySign()}{formatMoney(subtotal)}</span>
          </p>
        </div>

        <label className="block space-y-2">
          <span className={labelCls}>Discount Percentage</span>
          <input
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            value={pct}
            onChange={(event) => updatePct(event.target.value)}
            className={fieldCls}
          />
        </label>

        <label className="block space-y-2">
          <span className={labelCls}>Discount Amount ({currencyMark()})</span>
          <input
            type="number"
            inputMode="decimal"
            min="0"
            step={moneyStep()}
            value={amount}
            onChange={(event) => updateAmount(event.target.value)}
            className={fieldCls}
          />
        </label>
      </div>

      <div className="-mx-5 -mb-5 mt-4 flex justify-end gap-3 border-t border-slate-200 bg-slate-50 px-5 py-3">
        <button
          type="button"
          onClick={onClose}
          className="h-9 rounded-md bg-red-500 px-5 text-sm font-bold text-white transition hover:bg-red-600"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleDone}
          className="h-9 rounded-md bg-[#0146AD] px-7 text-sm font-bold text-white transition hover:bg-[#003f98]"
        >
          Done
        </button>
      </div>
    </CommonModal>
  );
}
