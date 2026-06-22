import { useEffect, useState } from "react";

interface LedgerFormProps {
  mode?: "create" | "edit";
  initialData?: any;
  setFormData?: (data: any) => void;
  onStatusChange?: (status: string) => void;
}

export default function LedgerForm({
  mode,
  initialData,
  setFormData,
  onStatusChange
}: LedgerFormProps) {

  const [formData, setForm] = useState({
    ledger_name: "",
    ledger_code: "",
    ledger_local_name: "",
    account_group: "",
    maintain_billwise: false,
    sub_ledger: false,
    opening_type: "Debit",
    opening_balance: 0,
    status: "Active",
  });

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value, type } = e.target;
    setForm({
      ...formData,
      [name]:
        type === "checkbox"
          ? (e.target as HTMLInputElement).checked
          : value
    });
  };

  useEffect(() => {
    setFormData?.(formData);
  }, [formData, setFormData]);

  useEffect(() => {
    if (mode === "edit" && initialData) {
      setForm({
        ...initialData,
      });
    }
  }, [mode, initialData]);

  return (
    <div className="space-y-4 text-xs">

      <div className="space-y-3">

        <div>
          <p className="text-gray-600 mb-1">Ledger Name</p>
          <input
            className="input"
            name="ledger_name"
            value={formData.ledger_name}
            onChange={handleChange}
            placeholder="Enter ledger name"
          />
        </div>

        <div>
          <p className="text-gray-600 mb-1">Ledger Code</p>
          <input
            className="input"
            name="ledger_code"
            value={formData.ledger_code}
            onChange={handleChange}
            placeholder="e.g LG-001"
          />
        </div>

        <div>
          <p className="text-gray-600 mb-1">Ledger Local Name</p>
          <input
            className="input"
            name="ledger_local_name"
            value={formData.ledger_local_name}
            onChange={handleChange}
            placeholder="Optional local identifier"
          />
        </div>

        <div>
          <p className="text-gray-600 mb-1">Account Group</p>
          <select
            className="input"
            name="account_group"
            value={formData.account_group}
            onChange={handleChange}
          >
            <option value="">Select account group</option>
            <option>Current Liabilities</option>
            <option>Direct Income</option>
            <option>Expenses</option>
            <option>Cash-in-Hand</option>
            <option>Bank Accounts</option>
          </select>
        </div>

      </div>

      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          name="maintain_billwise"
          checked={formData.maintain_billwise}
          onChange={handleChange}
        />
        Maintain BillWise Details
      </label>

      <div className="space-y-2">
        <p className="text-gray-600">Opening Balance</p>

        <div className="flex gap-2">
          <select
            name="opening_type"
            className="input flex-1 w-28"
            value={formData.opening_type}
            onChange={handleChange}
          >
            <option value="Debit">Debit</option>
            <option value="Credit">Credit</option>
          </select>

          <input
            name="opening_balance"
            type="number"
            className="input flex-1"
            placeholder="0"
            value={formData.opening_balance}
            onChange={handleChange}
          />
        </div>
      </div>

      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          name="sub_ledger"
          checked={formData.sub_ledger}
          onChange={handleChange}
        />
        Sub Ledger
      </label>

      {mode === "edit" && (
        <div className="border-t pt-4">
          {formData.status === "Active" ? (
            <button
              type="button"
              className="w-full rounded-lg bg-red-600 py-2 text-white"
              onClick={() => onStatusChange?.("Suspended")}
            >
              Suspend Ledger
            </button>
          ) : (
            <button
              type="button"
              className="w-full rounded-lg bg-green-600 py-2 text-white"
              onClick={() => onStatusChange?.("Active")}
            >
              Activate Ledger
            </button>
          )}
        </div>
      )}

    </div>
  );
}