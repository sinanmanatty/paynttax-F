import { useEffect, useState } from "react";
import { getBanks } from "../../services/creations/bankService";
import { getAllLedgers } from "../../services/creations/ledgerService";
import { getResponseList } from "../../utils/apiResponse";

interface PaymentModeFormProps {
  mode?: "create" | "edit";
  initialData?: any;
  setFormData?: (data: any) => void;
}

const MODE_TYPES = [
  { value: "UPI", label: "UPI (GPay / PhonePe / Paytm)" },
  { value: "CARD", label: "Card" },
  { value: "BANK_TRANSFER", label: "Bank Transfer (NEFT / IMPS)" },
  { value: "WALLET", label: "Wallet" },
  { value: "OTHER", label: "Other" },
];

const QUICK_PRESETS = [
  { name: "Card", mode_type: "CARD" },
  { name: "UPI", mode_type: "UPI" },
  { name: "GPay", mode_type: "UPI" },
  { name: "Wallet", mode_type: "WALLET" },
  { name: "Bank Transfer", mode_type: "BANK_TRANSFER" },
];

const emptyForm = {
  name: "",
  mode_type: "UPI",
  target_kind: "bank" as "bank" | "ledger",
  bank_id: "" as string,
  ledger_id: "" as string,
  is_active: true,
};

export default function PaymentModeForm({
  mode = "create",
  initialData,
  setFormData,
}: PaymentModeFormProps) {
  const [form, setForm] = useState(emptyForm);
  const [banks, setBanks] = useState<{ id: number; name: string; is_primary?: boolean; payment_eligible?: boolean }[]>([]);
  const [ledgers, setLedgers] = useState<{ id: number; ledger_name: string; account_group?: string }[]>([]);

  useEffect(() => {
    Promise.all([
      getBanks().catch(() => ({ data: { data: [] } })),
      getAllLedgers().catch(() => ({ data: { data: [] } })),
    ]).then(([bankRes, ledgerRes]) => {
      const bankList = getResponseList<any>(bankRes).map((b) => ({
        id: Number(b.id),
        name: b.name,
        is_primary: Boolean(b.is_primary),
        payment_eligible: b.payment_eligible !== false,
      }));
      setBanks(bankList);
      setLedgers(
        getResponseList<any>(ledgerRes)
          .filter((l) => l.status !== "Suspended")
          .map((l) => ({
            id: Number(l.id),
            ledger_name: l.ledger_name ?? l.name ?? `Ledger #${l.id}`,
            account_group: l.account_group,
          })),
      );
      if (mode === "create") {
        const eligible = bankList.filter((b) => b.payment_eligible);
        const defaultBank = eligible.find((b) => b.is_primary) ?? (eligible.length === 1 ? eligible[0] : undefined);
        if (defaultBank) {
          setForm((prev) => (prev.bank_id ? prev : { ...prev, bank_id: String(defaultBank.id) }));
        }
      }
    });
  }, [mode]);

  useEffect(() => {
    if (mode === "create") {
      setForm(emptyForm);
      return;
    }
    if (mode === "edit" && initialData) {
      const targetKind = initialData.bank_id ? "bank" : initialData.ledger_id ? "ledger" : "bank";
      setForm({
        name: initialData.name ?? "",
        mode_type: initialData.mode_type ?? "UPI",
        target_kind: targetKind,
        bank_id: initialData.bank_id ? String(initialData.bank_id) : "",
        ledger_id: initialData.ledger_id ? String(initialData.ledger_id) : "",
        is_active: initialData.is_active ?? true,
      });
    }
  }, [mode, initialData]);

  useEffect(() => {
    setFormData?.({
      name: form.name,
      mode_type: form.mode_type,
      bank_id: form.target_kind === "bank" && form.bank_id ? Number(form.bank_id) : null,
      ledger_id: form.target_kind === "ledger" && form.ledger_id ? Number(form.ledger_id) : null,
      is_active: form.is_active,
    });
  }, [form, setFormData]);

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 p-4 overflow-y-auto space-y-4 text-sm">
        {mode === "create" && (
          <div>
            <span className="label block mb-1.5">Quick presets</span>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_PRESETS.map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      name: preset.name,
                      mode_type: preset.mode_type,
                    }))
                  }
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                    form.name === preset.name && form.mode_type === preset.mode_type
                      ? "border-[#0146AD] bg-blue-50 text-[#0146AD]"
                      : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {preset.name}
                </button>
              ))}
            </div>
          </div>
        )}

        <div>
          <label className="label">Mode Name *</label>
          <input
            name="name"
            className="input"
            placeholder="e.g. GPay, PhonePe, Card"
            value={form.name}
            onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
          />
        </div>

        <div>
          <label className="label">Channel Type</label>
          <select
            name="mode_type"
            className="input"
            value={form.mode_type}
            onChange={(e) => setForm((prev) => ({ ...prev, mode_type: e.target.value }))}
          >
            {MODE_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="label">Settle Directly To</label>
          <div className="flex gap-4 pt-1 text-xs">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="radio"
                name="target_kind"
                checked={form.target_kind === "bank"}
                onChange={() =>
                  setForm((prev) => ({ ...prev, target_kind: "bank", ledger_id: "" }))
                }
              />
              Bank Account
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="radio"
                name="target_kind"
                checked={form.target_kind === "ledger"}
                onChange={() =>
                  setForm((prev) => ({ ...prev, target_kind: "ledger", bank_id: "" }))
                }
              />
              Clearing / Ledger
            </label>
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            Use Bank Account for direct deposits (e.g. GPay/UPI). Use Clearing / Ledger for card machines or gateways that settle in batches.
          </p>
        </div>

        {form.target_kind === "bank" ? (
          <div>
            <label className="label">Linked Bank Account *</label>
            <select
              name="bank_id"
              className="input"
              value={form.bank_id}
              onChange={(e) => setForm((prev) => ({ ...prev, bank_id: e.target.value }))}
            >
              <option value="">Select Bank Account</option>
              {banks.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div>
            <label className="label">Linked Clearing / Ledger *</label>
            <select
              name="ledger_id"
              className="input"
              value={form.ledger_id}
              onChange={(e) => setForm((prev) => ({ ...prev, ledger_id: e.target.value }))}
            >
              <option value="">Select Ledger</option>
              {ledgers.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.ledger_name} ({l.account_group || "General"})
                </option>
              ))}
            </select>
          </div>
        )}

        <label className="flex items-center gap-2 text-xs pt-2">
          <input
            type="checkbox"
            checked={form.is_active}
            onChange={(e) => setForm((prev) => ({ ...prev, is_active: e.target.checked }))}
          />
          Active (show in Payment Mode dropdown)
        </label>
      </div>
    </div>
  );
}
