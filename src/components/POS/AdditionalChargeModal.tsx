import { useEffect, useState } from "react";
import CommonModal from "./CommonModal";
import { getAllLedgers } from "../../services/creations/ledgerService";

interface Ledger {
  id: number;
  name: string;
  [key: string]: any;
}

interface ChargeEntry {
  id: number;
  ledger: string;
  ledger_id?: number;
  type: string;
  amount: number;
}

interface AdditionalChargeModalProps {
  open: boolean;
  onClose: () => void;
  onDone: (charges: ChargeEntry[]) => void;
  typeOptions?: string[];
}

const defaultTypes = ["Credit", "Debit"];

export function AdditionalChargeModal({
  open,
  onClose,
  onDone,
  typeOptions = defaultTypes,
}: AdditionalChargeModalProps) {
  const [charges, setCharges] = useState<ChargeEntry[]>([]);
  const [ledgers, setLedgers] = useState<Ledger[]>([]);
  const [loadingLedgers, setLoadingLedgers] = useState(false);

  const [ledgerId, setLedgerId] = useState("");
  const [type, setType] = useState("");
  const [amount, setAmount] = useState("");

  useEffect(() => {
    if (!open) return;
    setLoadingLedgers(true);
    getAllLedgers()
      .then((res) => setLedgers(res.data?.data ?? res.data ?? []))
      .catch(() => setLedgers([]))
      .finally(() => setLoadingLedgers(false));
  }, [open]);

  const handleAdd = () => {
    if (!ledgerId || !amount) return;
    const selected = ledgers.find((l) => String(l.id) === ledgerId);
    if (!selected) return;

    const entry: ChargeEntry = {
      id: Date.now(),
      ledger: selected.name,
      ledger_id: selected.id,
      type,
      amount: parseFloat(amount) || 0,
    };
    setCharges([...charges, entry]);
    setLedgerId("");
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
          value={ledgerId}
          onChange={(e) => setLedgerId(e.target.value)}
          disabled={loadingLedgers}
          className="flex-1 border border-gray-200 rounded px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-teal-500 text-gray-500"
        >
          <option value="">
            {loadingLedgers ? "Loading ledgers..." : "Ledger"}
          </option>
          {ledgers.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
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