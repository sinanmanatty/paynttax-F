import { useEffect, useState } from "react";
import CommonModal from "./CommonModal";
import { currencyDecimals } from "../../utils/money";

interface DiscountModalProps {
  open: boolean;
  onClose: () => void;
  onDone: (discountPercent: number, discountAmount: number) => void;
  subTotal?: number;
}

export function DiscountModal({
  open,
  onClose,
  onDone,
  subTotal = 0,
}: DiscountModalProps) {
  const [discountPercent, setDiscountPercent] = useState("");
  const [discountAmount, setDiscountAmount] = useState("");
  const safeSubTotal = Math.max(Number(subTotal) || 0, 0);

  useEffect(() => {
    if (!open) return;
    setDiscountPercent("");
    setDiscountAmount("");
  }, [open]);

  const handlePercentChange = (val: string) => {
    if (val === "") {
      setDiscountPercent("");
      setDiscountAmount("");
      return;
    }
    const raw = parseFloat(val);
    if (Number.isNaN(raw)) return;
    const pct = Math.min(Math.max(raw, 0), 100);
    setDiscountPercent(raw !== pct ? String(pct) : val);
    setDiscountAmount(((safeSubTotal * pct) / 100).toFixed(currencyDecimals()));
  };

  const handleAmountChange = (val: string) => {
    if (val === "") {
      setDiscountAmount("");
      setDiscountPercent("");
      return;
    }
    const raw = parseFloat(val);
    if (Number.isNaN(raw)) return;
    const amt = Math.min(Math.max(raw, 0), safeSubTotal);
    setDiscountAmount(raw !== amt ? amt.toFixed(currencyDecimals()) : val);
    setDiscountPercent(
      safeSubTotal > 0 ? ((amt / safeSubTotal) * 100).toFixed(2) : "0",
    );
  };

  const handleDone = () => {
    const pct = Math.min(Math.max(parseFloat(discountPercent) || 0, 0), 100);
    const amt = Math.min(Math.max(parseFloat(discountAmount) || 0, 0), safeSubTotal);
    onDone(pct, amt);
    onClose();
  };

  return (
    <CommonModal open={open} onClose={onClose} title="Discount">
      <div className="space-y-3">
        {/* Discount % */}
        <div className="relative border border-gray-200 rounded px-3 pt-4 pb-2">
          <label className="absolute -top-2.5 left-3 bg-white px-1 text-xs text-gray-500">
            Discount %
          </label>
          <input
            type="number"
            min="0"
            max="100"
            value={discountPercent}
            onChange={(e) => handlePercentChange(e.target.value)}
            className="w-full text-sm focus:outline-none"
            placeholder="0.00"
          />
        </div>

        {/* Discount Amount */}
        <div className="relative border border-gray-200 rounded px-3 pt-4 pb-2">
          <label className="absolute -top-2.5 left-3 bg-white px-1 text-xs text-gray-500">
            Discount Amount
          </label>
          <input
            type="number"
            min="0"
            max={safeSubTotal}
            value={discountAmount}
            onChange={(e) => handleAmountChange(e.target.value)}
            className="w-full text-sm focus:outline-none"
            placeholder="0.00"
          />
        </div>
      </div>

      <div className="flex justify-end gap-2 mt-4">
        <button
          onClick={onClose}
          className="px-5 py-1.5 border border-gray-300 text-sm text-gray-700 rounded hover:bg-gray-50 transition"
        >
          Cancel
        </button>
        <button
          onClick={handleDone}
          className="px-6 py-1.5 bg-blue-600 text-white text-sm rounded hover:bg-blue-700 transition"
        >
          Done
        </button>
      </div>
    </CommonModal>
  );
}
