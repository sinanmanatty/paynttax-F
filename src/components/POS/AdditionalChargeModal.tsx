import { useEffect, useState } from "react";
import CommonModal from "./CommonModal";
import { searchLedgers } from "../../services/creations/ledgerService";
import { getResponseList } from "../../utils/apiResponse";
import Select from "../common/Select";
import { formatMoney } from "../../utils/currency";

interface Ledger {
  id: number;
  ledger_name?: string;
  name?: string;
  [key: string]: any;
}

export interface ChargeEntry {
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
  // Purchase Adjustment Entry (all optional; omitted = unchanged behaviour): the saved lines shown when the box
  // opens, a ledger required on every line (with a way to remove a line), and the ledger search limited by
  // `ledgerPurpose` (server side) to the ledgers a line may post to.
  initialCharges?: ChargeEntry[];
  requireLedger?: boolean;
  ledgerPurpose?: string;
}

const defaultTypes = ["Debit", "Credit"];

export function AdditionalChargeModal({
  open,
  onClose,
  onDone,
  typeOptions = defaultTypes,
  initialCharges,
  requireLedger = false,
  ledgerPurpose,
}: AdditionalChargeModalProps) {
  const [charges, setCharges] = useState<ChargeEntry[]>([]);
  const [ledgerResults, setLedgerResults] = useState<Ledger[]>([]);
  const [loadingLedgers, setLoadingLedgers] = useState(false);

  const [ledgerQuery, setLedgerQuery] = useState("");
  const [selectedLedger, setSelectedLedger] = useState<Ledger | null>(null);
  const [type, setType] = useState("");
  const [amount, setAmount] = useState("");
  const [entryError, setEntryError] = useState("");

  // The saved lines are read only when the box opens, so typing in it is never overwritten.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open && initialCharges) setCharges(initialCharges);
    if (!open) setEntryError("");
  }

  useEffect(() => {
    if (!open) {
      setLedgerResults([]);
      setLedgerQuery("");
      setSelectedLedger(null);
      return;
    }

    const query = ledgerQuery.trim();
    if (!query || selectedLedger) {
      setLedgerResults([]);
      setLoadingLedgers(false);
      return;
    }

    setLoadingLedgers(true);
    const timer = window.setTimeout(() => {
      searchLedgers(query, ledgerPurpose)
        .then((res) => setLedgerResults(getResponseList<Ledger>(res)))
        .catch(() => setLedgerResults([]))
        .finally(() => setLoadingLedgers(false));
    }, 250);

    return () => window.clearTimeout(timer);
  }, [open, ledgerQuery, selectedLedger, ledgerPurpose]);

  const handleAdd = () => {
    const parsedAmount = parseFloat(amount) || 0;
    if (requireLedger) {
      if (!selectedLedger?.id) {
        setEntryError("Choose a ledger from the list.");
        return;
      }
      if (!(parsedAmount > 0)) {
        setEntryError("Enter an amount greater than zero.");
        return;
      }
      setEntryError("");
    }
    if (!parsedAmount) return;

    const entry: ChargeEntry = {
      id: Date.now(),
      ledger: selectedLedger?.ledger_name || selectedLedger?.name || "Adjustment Entry",
      ledger_id: selectedLedger?.id,
      type: type || "Debit",
      amount: parsedAmount,
    };
    setCharges([...charges, entry]);
    setLedgerQuery("");
    setSelectedLedger(null);
    setLedgerResults([]);
    setType("");
    setAmount("");
  };

  const signedTotal = charges.reduce(
    (sum, c) =>
      sum + (c.type === "Credit" ? -c.amount : c.amount),
    0,
  );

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
      <div className="flex gap-2 mb-4">
        <div className="relative flex-1">
          <input
            value={ledgerQuery}
            onChange={(e) => {
              setLedgerQuery(e.target.value);
              setSelectedLedger(null);
            }}
            placeholder="Search Ledger"
            className="w-full rounded border border-gray-200 px-3 py-2 text-sm text-gray-600 focus:outline-none focus:ring-1 focus:ring-[#0146AD]"
          />
          {ledgerQuery.trim() && !selectedLedger && (
            <div className="absolute left-0 right-0 top-[42px] z-20 max-h-44 overflow-y-auto rounded-md border border-gray-200 bg-white shadow-lg">
              {loadingLedgers ? (
                <div className="px-3 py-2 text-sm text-gray-500">Searching...</div>
              ) : ledgerResults.length > 0 ? (
                ledgerResults.map((ledger) => (
                  <button
                    key={ledger.id}
                    type="button"
                    onClick={() => {
                      setSelectedLedger(ledger);
                      setLedgerQuery(ledger.ledger_name || ledger.name || "");
                      setLedgerResults([]);
                    }}
                    className="block w-full px-3 py-2 text-left text-sm text-gray-700 hover:bg-blue-50"
                  >
                    {ledger.ledger_name || ledger.name || `Ledger #${ledger.id}`}
                  </button>
                ))
              ) : (
                <div className="px-3 py-2 text-sm text-gray-500">No ledgers found</div>
              )}
            </div>
          )}
        </div>

        <Select
          value={type}
          onChange={(e) => setType(e.target.value)}
          className="w-40 rounded border border-gray-200 px-3 py-2 text-sm text-gray-500 focus:outline-none focus:ring-1 focus:ring-[#0146AD]"
        >
          <option value="">Select</option>
          {typeOptions.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </Select>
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
          Add Entry
        </button>
      </div>
      {entryError && (
        <p role="alert" className="-mt-2 mb-3 text-xs text-red-600">
          {entryError}
        </p>
      )}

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
            <span className="flex items-center gap-3">
              <span className="font-medium">{formatMoney(c.amount)}</span>
              {requireLedger && (
                <button
                  type="button"
                  aria-label={`Remove ${c.ledger}`}
                  onClick={() => setCharges(charges.filter((x) => x.id !== c.id))}
                  className="text-red-500 hover:text-red-700"
                >
                  ×
                </button>
              )}
            </span>
          </div>
        ))}
      </div>

      {/* Total */}
      <div className="mt-3 text-sm font-semibold text-teal-600">
        Total : {formatMoney(signedTotal)}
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
