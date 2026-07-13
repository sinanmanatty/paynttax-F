import { useState } from "react";
import CommonModal from "./CommonModal";

interface ChargeEntry {
  id: number;
  ledger: string;
  type: string;
  amount: number;
}

interface AdditionalChargeModalProps {
  open: boolean;
  onClose: () => void;
  onDone: (charges: ChargeEntry[]) => void;
  ledgerOptions?: string[];
  typeOptions?: string[];
}

const defaultLedgers = ["Freight", "Packing", "Labour", "Other"];
const defaultTypes = ["Credit", "Debit"];

export function AdditionalChargeModal({
  open,
  onClose,
  onDone,
  ledgerOptions = defaultLedgers,
  typeOptions = defaultTypes,
}: AdditionalChargeModalProps) {
  const [charges, setCharges] = useState<ChargeEntry[]>([]);
  const [ledger, setLedger] = useState("");
  const [type, setType] = useState("");
  const [amount, setAmount] = useState("");

  const handleAdd = () => {
    if (!ledger || !amount) return;
    const entry: ChargeEntry = {
      id: Date.now(),
      ledger,
      type,
      amount: parseFloat(amount) || 0,
    };
    setCharges([...charges, entry]);
    setLedger("");
    setType("");
    setAmount("");
  };

  const total = charges.reduce((sum, c) => sum + c.amount, 0);

  const handleDone = () => {
    onDone(charges);
    setCharges([]);
    onClose();
  };

  return (
    <CommonModal
      open={open}
      onClose={onClose}
      title="Add Additional Charges"
      width="max-w-xl"
    >
      {/* Input row */}
      <div className="flex gap-2 mb-4">
        <select
          value={ledger}
          onChange={(e) => setLedger(e.target.value)}
          className="flex-1 border border-gray-200 rounded px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-teal-500 text-gray-500"
        >
          <option value="">Ledger</option>
          {ledgerOptions.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>

        <select
          value={type}
          onChange={(e) => setType(e.target.value)}
          className="w-32 border border-gray-200 rounded px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-teal-500 text-gray-500"
        >
          <option value=""></option>
          {typeOptions.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </div>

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

      {/* Charge list */}
      <div className="min-h-[120px] max-h-[200px] overflow-y-auto space-y-1">
        {charges.map((c) => (
          <div
            key={c.id}
            className="flex justify-between items-center text-sm py-1 border-b border-gray-100"
          >
            <span className="text-gray-600">
              {c.ledger} {c.type ? `(${c.type})` : ""}
            </span>
            <span className="font-medium">{c.amount.toFixed(2)}</span>
          </div>
        ))}
      </div>

      {/* Total */}
      <div className="mt-3 text-sm font-semibold text-teal-600">
        Total : {total.toFixed(2)}
      </div>

      {/* Footer */}
      <div className="flex justify-end gap-2 mt-4">
        <button
          onClick={() => {
            setCharges([]);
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
