import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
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

const defaultModes = ["Cash", "Credit"];
const formatAmount = (value: number) => Number(value || 0).toFixed(2);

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
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      setPayments(initialPayments);
      setMode("");
      setAmount("");
      setError("");
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const paidTotal = payments.reduce((sum, p) => sum + p.amount, 0);
  const balance = Number((saleTotal - paidTotal).toFixed(2));
  const isPaid = Math.abs(balance) <= 0.01;

  const handleAdd = () => {
    setError("");

    if (!mode) {
      setError("Please select payment mode");
      return;
    }

    const fallbackAmount = balance > 0 ? balance : saleTotal;
    const nextAmount = amount.trim() ? parseFloat(amount) : fallbackAmount;
    const paymentAmount = Number((nextAmount || 0).toFixed(2));

    if (paymentAmount <= 0) {
      setError("Enter a valid amount");
      return;
    }

    if (paymentAmount > balance + 0.01) {
      setError("Amount cannot be more than balance");
      return;
    }

    setPayments([
      ...payments,
      { id: Date.now(), mode: mode.toUpperCase(), amount: paymentAmount },
    ]);
    setMode("");
    setAmount("");
  };

  const handleRemove = (id: number) => {
    setPayments(payments.filter((p) => p.id !== id));
    setError("");
  };

  const handleDone = () => {
    if (payments.length === 0) {
      setError("Add at least one payment");
      return;
    }

    if (!isPaid) {
      setError("Payments must match sale total");
      return;
    }

    onDone(payments);
    onClose();
  };

  return (
    <CommonModal open={open} onClose={onClose} title="Payment Mode" width="max-w-xl">
      <div className="space-y-4">
        <select
          value={mode}
          onChange={(event) => {
            setMode(event.target.value);
            setError("");
          }}
          className="h-11 w-full rounded-md border border-gray-300 bg-white px-3 text-sm text-[#1f2d5a] outline-none focus:border-[#0146AD] focus:ring-1 focus:ring-[#0146AD]"
        >
          <option value="">Payment Mode</option>
          {paymentModes.map((paymentMode) => (
            <option key={paymentMode} value={paymentMode}>
              {paymentMode.toUpperCase()}
            </option>
          ))}
        </select>

        <div className="flex gap-5">
          <input
            type="number"
            min={0}
            value={amount}
            onChange={(event) => {
              setAmount(event.target.value);
              setError("");
            }}
            placeholder="Amount"
            className="h-11 flex-1 rounded-md border border-gray-300 px-4 text-sm outline-none focus:border-[#0146AD] focus:ring-1 focus:ring-[#0146AD]"
          />
          <button
            type="button"
            onClick={handleAdd}
            className="h-11 w-44 rounded-md bg-[#0b74c4] text-sm font-bold text-white transition hover:bg-[#075f9f]"
          >
            Add
          </button>
        </div>

        {error && (
          <div className="rounded-md border border-red-100 bg-red-50 px-3 py-2 text-sm font-semibold text-red-600">
            {error}
          </div>
        )}

        <div className="min-h-[145px] max-h-[220px] space-y-2 overflow-y-auto">
          {payments.map((payment) => (
            <div
              key={payment.id}
              className="flex h-11 items-center justify-between bg-gray-200 px-3 text-sm font-bold text-[#1f2d5a]"
            >
              <span>
                {payment.mode.toUpperCase()} - {formatAmount(payment.amount)}
              </span>
              <button
                type="button"
                onClick={() => handleRemove(payment.id)}
                className="flex h-8 w-8 items-center justify-center rounded text-red-600 transition hover:bg-red-50"
                aria-label="Remove payment"
              >
                <Trash2 size={17} />
              </button>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-y-3 text-sm font-bold text-[#1f2d5a]">
          <span className={isPaid ? "text-green-600" : "text-red-600"}>
            Balance : {formatAmount(Math.max(balance, 0))}
          </span>
          <span />
          <span>Sale Total : {formatAmount(saleTotal)}</span>
          <span className="text-right">Total : {formatAmount(paidTotal)}</span>
        </div>
      </div>

      <div className="-mx-5 -mb-5 mt-4 flex justify-end gap-5 border-t border-gray-200 px-5 py-3">
        <button
          type="button"
          onClick={() => {
            setPayments(initialPayments);
            onClose();
          }}
          className="h-10 w-24 rounded-md bg-red-500 text-sm font-bold text-white transition hover:bg-red-600"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleDone}
          className="h-10 w-20 rounded-md bg-[#0b74c4] text-sm font-bold text-white transition hover:bg-[#075f9f]"
        >
          Done
        </button>
      </div>
    </CommonModal>
  );
}
