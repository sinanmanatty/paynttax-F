import { useState } from "react";
import CommonModal from "../POS/CommonModal";

interface PaymentEntry {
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
}

const defaultModes = ["Cash", "Card", "Bank Transfer", "Cheque", "Online"];

export function PaymentModeModal({
  open,
  onClose,
  onDone,
  saleTotal = 0,
  paymentModes = defaultModes,
}: PaymentModeModalProps) {
  const [payments, setPayments] = useState<PaymentEntry[]>([]);
  const [mode, setMode] = useState("");
  const [amount, setAmount] = useState("");

  const paidTotal = payments.reduce((sum, p) => sum + p.amount, 0);

  const handleAdd = () => {
    if (!mode || !amount) return;
    const entry: PaymentEntry = {
      id: Date.now(),
      mode,
      amount: parseFloat(amount) || 0,
    };
    setPayments([...payments, entry]);
    setMode("");
    setAmount("");
  };

  const handleDone = () => {
    onDone(payments);
    setPayments([]);
    onClose();
  };

  return (
    <CommonModal
      open={open}
      onClose={onClose}
      title="Payment Mode"
      width="max-w-lg"
    >
      {/* Mode selector */}
      <div className="mb-3">
        <select
          value={mode}
          onChange={(e) => setMode(e.target.value)}
          className="w-full border border-gray-200 rounded px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-teal-500 text-gray-500"
        >
          <option value=""></option>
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
            <span className="font-medium">{p.amount.toFixed(2)}</span>
          </div>
        ))}
      </div>

      {/* Totals */}
      <div className="flex justify-between mt-3 text-sm font-semibold">
        <span className="text-teal-600">
          Sale Total : {saleTotal.toFixed(2)}
        </span>
        <span className="text-teal-600">Total : {paidTotal.toFixed(2)}</span>
      </div>

      {/* Footer */}
      <div className="flex justify-end gap-2 mt-4">
        <button
          onClick={() => {
            setPayments([]);
            onClose();
          }}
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
