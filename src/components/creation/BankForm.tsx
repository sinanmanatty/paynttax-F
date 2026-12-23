import { useEffect, useState } from "react";
import { getAllLedgers } from "../../services/creations/ledgerService";
import { getResponseList } from "../../utils/apiResponse";

interface BankFormProps {
  mode?: "create" | "edit";
  initialData?: any;
  setFormData?: (data: any) => void;
}

const emptyBankForm = {
  name: "",
  local_name: "",
  account_number: "",
  account_name: "",
  iban: "",
  swift: "",
  branch_name: "",
  branch_address: "",
  is_primary: false,
  is_default: false,
  ledger_id: null as number | null,
  opening_balance: 0,
  opening_type: "Dr" as "Dr" | "Cr",
};

export default function BankForm({
  mode = "create",
  initialData,
  setFormData,
}: BankFormProps) {
  const [form, setForm] = useState(emptyBankForm);
  const [bankLedgers, setBankLedgers] = useState<
    { id: number; ledger_name: string; ledger_code?: string; bank_id?: number | null }[]
  >([]);

  useEffect(() => {
    getAllLedgers(true)
      .then((res) => {
        const list = getResponseList<any>(res);
        setBankLedgers(
          list.filter(
            (l) =>
              String(l.account_group || "").trim().toUpperCase() === "BANK ACCOUNTS" &&
              l.status !== "Suspended" &&
              (!l.bank_id || (initialData?.id != null && Number(l.bank_id) === Number(initialData.id))),
          ),
        );
      })
      .catch(() => setBankLedgers([]));
  }, [initialData?.id]);

  const selectedLedger = bankLedgers.find((l) => l.id === form.ledger_id);
  const isCustomLinkedLedger = Boolean(
    form.ledger_id && !(selectedLedger?.ledger_code || "").startsWith("BANK-"),
  );

  useEffect(() => {
    if (mode === "create") {
      setForm(emptyBankForm);
      return;
    }

    if (mode === "edit" && initialData) {
      setForm({
        name: initialData.name ?? "",
        local_name: initialData.local_name ?? "",
        account_number: initialData.account_number ?? "",
        account_name: initialData.account_name ?? "",
        iban: initialData.iban ?? "",
        swift: initialData.swift ?? "",
        branch_name: initialData.branch_name ?? "",
        branch_address: initialData.branch_address ?? "",
        is_primary: initialData.is_primary ?? false,
        is_default: initialData.is_default ?? false,
        ledger_id: initialData.ledger_id ?? null,
        opening_balance: Number(initialData.opening_balance ?? 0),
        opening_type: initialData.opening_type === "Cr" ? "Cr" : "Dr",
      });
    }
  }, [mode, initialData]);

  useEffect(() => {
    setFormData?.({
      ...form,
      ledger_id: form.ledger_id ? Number(form.ledger_id) : undefined,
      opening_balance: isCustomLinkedLedger ? undefined : Math.max(0, Number(form.opening_balance) || 0),
      opening_type: isCustomLinkedLedger ? undefined : form.opening_type,
    });
  }, [form, isCustomLinkedLedger, setFormData]);
  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const { name } = e.target;
    const target = e.target as HTMLInputElement;

    if (target.type === "checkbox") {
      setForm((prev) => ({ ...prev, [name]: target.checked }));
    } else {
      setForm((prev) => ({ ...prev, [name]: target.value }));
    }
  };
  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 p-4 overflow-y-auto space-y-4 text-sm">
        <div>
          <label className="label">Bank Ledger (Chart of Accounts)</label>
          <select
            name="ledger_id"
            className="input"
            value={form.ledger_id ?? ""}
            onChange={(e) =>
              setForm((prev) => ({
                ...prev,
                ledger_id: e.target.value ? Number(e.target.value) : null,
              }))
            }
          >
            <option value="">
              {mode === "create"
                ? "Auto-create new Bank Ledger"
                : "Select Bank Ledger"}
            </option>
            {bankLedgers.map((l) => (
              <option key={l.id} value={l.id}>
                {l.ledger_name}
              </option>
            ))}
          </select>
        </div>

        {!isCustomLinkedLedger && (
          <div>
            <label className="label">Opening Balance</label>
            <div className="flex gap-2">
              <select
                name="opening_type"
                className="input !w-32 shrink-0"
                value={form.opening_type}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, opening_type: e.target.value === "Cr" ? "Cr" : "Dr" }))
                }
              >
                <option value="Dr">Debit (Dr)</option>
                <option value="Cr">Credit (Cr)</option>
              </select>
              <input
                name="opening_balance"
                type="number"
                min="0"
                step="any"
                className="input min-w-0 flex-1"
                placeholder="0"
                value={form.opening_balance}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    opening_balance: Math.max(0, Number(e.target.value) || 0),
                  }))
                }
              />
            </div>
          </div>
        )}

        <div>
          <label className="label">Bank Name</label>
          <input
            name="name"
            className="input"
            placeholder="Bank Name"
            value={form.name}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="label">Bank Local Name</label>
          <input
            name="local_name"
            className="input"
            placeholder="Bank Local Name"
            value={form.local_name}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="label">Account Number</label>
          <input
            name="account_number"
            className="input"
            placeholder="Account Number"
            value={form.account_number}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="label">Account Name</label>
          <input
            name="account_name"
            className="input"
            placeholder="Account Name"
            value={form.account_name}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="label">IBAN Code</label>
          <input
            name="iban"
            className="input"
            placeholder="IBAN Code"
            value={form.iban}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="label">SWIFT Code</label>
          <input
            name="swift"
            className="input"
            placeholder="SWIFT Code"
            value={form.swift}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="label">Branch Name</label>
          <input
            name="branch_name"
            className="input"
            placeholder="Branch Name"
            value={form.branch_name}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="label">Branch Address</label>
          <textarea
            name="branch_address"
            className="input h-20 resize-none"
            placeholder="Branch Address"
            value={form.branch_address}
            onChange={handleChange}
          />
        </div>

        <div className="space-y-2 pt-2">
          <label className="flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              name="is_primary"
              checked={form.is_primary}
              onChange={handleChange}
            />
            Set as Primary Account
          </label>
          <label className="flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              name="is_default"
              checked={form.is_default}
              onChange={handleChange}
            />
            Set as Default in Invoice Print
          </label>
        </div>
      </div>
    </div>
  );
}
