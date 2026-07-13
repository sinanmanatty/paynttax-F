// components/payment/MultiplePaymentModal.tsx
//
// ✅ UPDATED — accepts initialPayments (so re-opening keeps existing splits),
// supports deleting a row, shows the REAL sale total + balance.

import { useEffect, useState } from "react";
import CommonModal from "../POS/CommonModal";

export interface PaymentEntry {
  id: number;
  mode: string;
  amount: number;
}

interface PaymentModeModalProps {
  open: boolean;
  onClose: () => void;
  onDone: (payments: PaymentEntry[]) => void;
  saleTotal?: number;
  paymentModes?: string[];
  initialPayments?: PaymentEntry[];
}

const defaultModes = ["CASH", "CARD", "BANK", "GOOGLE PAY", "CHEQUE", "UPI"];

export function PaymentModeModal({
  open,
  onClose,
  onDone,
  saleTotal = 0,
  paymentModes = defaultModes,
  initialPayments = [],
}: PaymentModeModalProps) {

  const [payments, setPayments] = useState<PaymentEntry[]>(initialPayments);
  const [mode, setMode] = useState("");
  const [amount, setAmount] = useState("");

  // Re-sync with parent's payments every time the modal opens
  useEffect(() => {
    if (open) setPayments(initialPayments);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const paidTotal = payments.reduce((sum, p) => sum + p.amount, 0);
  const balance = saleTotal - paidTotal;

  const handleAdd = () => {
    const amt = parseFloat(amount) || 0;
    if (!mode || amt <= 0) return;
    setPayments([...payments, { id: Date.now(), mode, amount: amt }]);
    setMode("");
    setAmount("");
  };

  const handleRemove = (id: number) =>
    setPayments(payments.filter((p) => p.id !== id));

  const handleDone = () => {
    onDone(payments);   // hand splits back to the page via PaymentSection
    onClose();
  };

  return (
    <CommonModal open={open} onClose={onClose} title="Payment Mode" width="max-w-lg">

      {/* Mode selector */}
      <div className="mb-3">
        <select
          value={mode}
          onChange={(e) => setMode(e.target.value)}
          className="w-full border border-gray-200 rounded px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-teal-500 text-gray-600"
        >
          <option value="">Select payment mode</option>
          {paymentModes.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </div>

      {/* Amount + Add */}
      <div className="flex gap-2 mb-4">
        <input
          type="number"
          min={0}
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="Amount"
          className="flex-1 border border-gray-200 rounded px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-teal-500"
        />
        <button
          onClick={handleAdd}
          className="px-6 py-2 bg-blue-600 text-white text-sm rounded hover:bg-blue-700 transition"
        >
          Add
        </button>
      </div>

      {/* Payment list */}
      <div className="min-h-[100px] max-h-[180px] overflow-y-auto space-y-1">
        {payments.map((p) => (
          <div
            key={p.id}
            className="flex justify-between items-center text-sm py-1 border-b border-gray-100"
          >
            <span className="text-gray-600">{p.mode}</span>
            <span className="flex items-center gap-3">
              <span className="font-medium">{p.amount.toFixed(2)}</span>
              <button
                onClick={() => handleRemove(p.id)}
                className="text-red-500 hover:text-red-700 text-xs font-semibold"
              >
                ✕
              </button>
            </span>
          </div>
        ))}
      </div>

      {/* Totals */}
      <div className="flex justify-between mt-3 text-sm font-semibold">
        <span className="text-teal-600">Sale Total : {saleTotal.toFixed(2)}</span>
        <span className="text-teal-600">Paid : {paidTotal.toFixed(2)}</span>
        <span className={balance === 0 ? "text-green-600" : "text-red-500"}>
          Balance : {balance.toFixed(2)}
        </span>
      </div>

      {/* Footer */}
      <div className="flex justify-end gap-2 mt-4">
        <button
          onClick={() => { setPayments(initialPayments); onClose(); }}
          className="px-5 py-1.5 bg-red-500 text-white text-sm rounded hover:bg-red-600 transition"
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
