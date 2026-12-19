import { useEffect, useState } from "react";
import { getAccountGroups } from "../../services/creations/accountGroupService";
import { getResponseList } from "../../utils/apiResponse";
import Select from "../common/Select";

interface LedgerFormProps {
  mode?: "create" | "edit";
  initialData?: any;
  setFormData?: (data: any) => void;
  onStatusChange?: (status: string) => void;
  /** Group the caller will save under (e.g. Contra creates Cash ledgers only). */
  lockedAccountGroup?: string;
}

const emptyLedgerForm = {
  ledger_name: "",
  ledger_code: "",
  ledger_local_name: "",
  account_group: "",
  maintain_billwise: false,
  taxable: false,
  list_in_payment_mode: false,
  is_petty_cash_fund: false,
  fund_branch_id: null as number | null,
  sub_ledger: false,
  opening_type: "Debit",
  opening_balance: 0,
  status: "Active",
};

export default function LedgerForm({
  mode,
  initialData,
  setFormData,
  onStatusChange,
  lockedAccountGroup,
}: LedgerFormProps) {
  const [formData, setForm] = useState(emptyLedgerForm);
  const [accountGroups, setAccountGroups] = useState<string[]>([]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value, type } = e.target;
    // The direction is chosen with Debit/Credit, never with a minus sign.
    if (name === "opening_balance" && value.startsWith("-")) return;
    setForm({
      ...formData,
      [name]:
        type === "checkbox" ? (e.target as HTMLInputElement).checked : value,
    });
  };

  const normalizedAccountGroup = formData.account_group
    .trim()
    .toLowerCase()
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ");

  const paymentModeEligibleGroups = [
    "bank accounts",
    "bank account",
    "bank",
    "cash in hand",
    "current assets",
    "current asset",
  ];
  const canListInPaymentMode = paymentModeEligibleGroups.includes(
    normalizedAccountGroup,
  );

  useEffect(() => {
    getAccountGroups()
      .then((res) => {
        const names = getResponseList<any>(res)
          .map((group) => group?.name)
          .filter(Boolean);
        setAccountGroups(Array.from(new Set(names)).sort());
      })
      .catch(() => setAccountGroups([]));
  }, []);

  useEffect(() => {
    setFormData?.(formData);
  }, [formData, setFormData]);

  useEffect(() => {
    if (normalizedAccountGroup !== "cash in hand" && formData.is_petty_cash_fund) {
      setForm((prev) => ({ ...prev, is_petty_cash_fund: false, fund_branch_id: null }));
    }
  }, [normalizedAccountGroup, formData.is_petty_cash_fund]);

  useEffect(() => {
    if (!canListInPaymentMode && formData.list_in_payment_mode) {
      setForm((prev) => ({ ...prev, list_in_payment_mode: false }));
    }
  }, [canListInPaymentMode, formData.list_in_payment_mode]);

  useEffect(() => {
    if (mode === "create") {
      setForm(emptyLedgerForm);
      return;
    }

    if (mode === "edit" && initialData) {
      setForm({
        ...emptyLedgerForm,
        ...initialData,
      });
    }
  }, [mode, initialData]);

  const accountGroupOptions = formData.account_group && !accountGroups.includes(formData.account_group)
    ? [...accountGroups, formData.account_group].sort()
    : accountGroups;

  return (
    <div className="space-y-4 text-sm">
      <div className="space-y-3">
        <div>
          <label className="label">Ledger Name</label>
          <input
            className="input"
            name="ledger_name"
            value={formData.ledger_name}
            onChange={handleChange}
            placeholder="Enter ledger name"
          />
        </div>

        <div>
          <label className="label">Ledger Code</label>
          <input
            className="input"
            name="ledger_code"
            value={formData.ledger_code}
            onChange={handleChange}
            placeholder="e.g LG-001"
          />
        </div>

        <div>
          <label className="label">Ledger Local Name</label>
          <input
            className="input"
            name="ledger_local_name"
            value={formData.ledger_local_name}
            onChange={handleChange}
            placeholder="Optional local identifier"
          />
        </div>

        <div>
          <label className="label">Account Group</label>
          <Select
            className="input"
            name="account_group"
            value={lockedAccountGroup ?? formData.account_group}
            onChange={handleChange}
            disabled={Boolean(lockedAccountGroup)}
          >
            <option value="">Select account group</option>
            {lockedAccountGroup && !accountGroupOptions.includes(lockedAccountGroup) && (
              <option value={lockedAccountGroup}>{lockedAccountGroup}</option>
            )}
            {accountGroupOptions.map((group) => (
              <option key={group} value={group}>
                {group}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          name="maintain_billwise"
          checked={Boolean(formData.maintain_billwise)}
          onChange={handleChange}
        />
        Maintain BillWise Details
      </label>

      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          name="taxable"
          checked={Boolean(formData.taxable)}
          onChange={handleChange}
        />
        Taxable
      </label>

      <div className="space-y-2">
        <label className="label">Opening Balance</label>

        <div className="flex gap-2">
          <Select
            name="opening_type"
            className="input flex-1 w-28"
            value={formData.opening_type}
            onChange={handleChange}
          >
            <option value="Debit">Debit</option>
            <option value="Credit">Credit</option>
          </Select>

          <input
            name="opening_balance"
            type="number"
            min="0"
            className="input flex-1"
            placeholder="0"
            value={formData.opening_balance}
            onChange={handleChange}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-10 gap-y-3">
        {canListInPaymentMode && (
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              name="list_in_payment_mode"
              checked={Boolean(formData.list_in_payment_mode)}
              onChange={handleChange}
            />
            List in Payment Mode
          </label>
        )}

        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            name="sub_ledger"
            checked={Boolean(formData.sub_ledger)}
            onChange={handleChange}
          />
          Sub Ledger
        </label>
      </div>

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
