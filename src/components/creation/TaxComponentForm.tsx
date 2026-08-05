import { useEffect, useState } from "react";
import { getAllLedgers } from "../../services/creations/ledgerService";
import { getResponseList } from "../../utils/apiResponse";
import type { Tax } from "../../types/creationTable";

interface TaxComponentFormProps {
  mode?: "create" | "edit";
  initialData?: any;
  tax: Tax | null;
  /** Sum of rates of the tax's OTHER active components (excludes the one being edited). */
  otherComponentsTotal?: number;
  setFormData?: (data: any) => void;
  onStatusChange?: (status: string) => void;
}

const emptyComponentForm = {
  component_name: "",
  component_code: "",
  rate: 0,
  calculation_type: "percentage",
  ledger_id: "",
  priority: 0,
  status: "Active",
};

export default function TaxComponentForm({
  mode,
  initialData,
  tax,
  otherComponentsTotal = 0,
  setFormData,
  onStatusChange,
}: TaxComponentFormProps) {
  const [formData, setForm] = useState(emptyComponentForm);
  const [ledgers, setLedgers] = useState<any[]>([]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  useEffect(() => {
    getAllLedgers()
      .then((res) => setLedgers(getResponseList<any>(res)))
      .catch(() => setLedgers([]));
  }, []);

  useEffect(() => {
    setFormData?.({
      ...formData,
      tax_id: tax?.id ?? null,
      rate: Number(formData.rate) || 0,
      ledger_id: formData.ledger_id ? Number(formData.ledger_id) : null,
      priority: Number(formData.priority) || 0,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formData, tax, setFormData]);

  useEffect(() => {
    if (mode === "create") {
      setForm(emptyComponentForm);
      return;
    }
    if (mode === "edit" && initialData) {
      setForm({
        ...emptyComponentForm,
        ...initialData,
        ledger_id: String(initialData.ledger_id ?? ""),
      });
    }
  }, [mode, initialData]);

  const taxRate = tax ? (tax.sales_rate || tax.purchase_rate || 0) : 0;
  const enteredRate = Number(formData.rate) || 0;
  const allocatedAfter = round2(otherComponentsTotal + enteredRate);
  const remaining = round2(taxRate - allocatedAfter);
  const exceeds = taxRate > 0 && allocatedAfter - taxRate > 0.01;

  return (
    <div className="space-y-4 text-sm">
      {tax && (
        <div className="rounded-lg bg-blue-50 px-3 py-2 text-xs text-blue-800">
          <span className="font-semibold">{tax.tax_name}</span> — Tax Rate: {taxRate}%
        </div>
      )}

      <div>
        <label className="label">Component Name</label>
        <input
          className="input"
          name="component_name"
          value={formData.component_name}
          onChange={handleChange}
          placeholder="e.g. CGST, SGST, IGST"
        />
      </div>

      <div>
        <label className="label">Component Code</label>
        <input
          className="input"
          name="component_code"
          value={formData.component_code}
          onChange={handleChange}
          placeholder="e.g. CGST9"
        />
      </div>

      <div className="flex gap-4">
        <div className="w-1/2">
          <label className="label">Rate</label>
          <input
            className={`input ${exceeds ? "border-red-500" : ""}`}
            type="number"
            step="0.01"
            name="rate"
            value={formData.rate}
            onChange={handleChange}
          />
        </div>
        <div className="w-1/2">
          <label className="label">Calculation Type</label>
          <select
            className="input"
            name="calculation_type"
            value={formData.calculation_type}
            onChange={handleChange}
          >
            <option value="percentage">Percentage</option>
            <option value="fixed">Fixed Amount</option>
          </select>
        </div>
      </div>

      {/* ── Inline validation: Total Component Rate must equal Tax Rate ── */}
      {taxRate > 0 && (
        <p className={`text-xs ${exceeds ? "text-red-600" : "text-gray-500"}`}>
          {exceeds
            ? `Total allocated (${allocatedAfter}%) exceeds the Tax Rate (${taxRate}%). Reduce this rate by ${Math.abs(remaining)}%.`
            : remaining === 0
              ? `Fully allocated — components sum to the Tax Rate (${taxRate}%).`
              : `Allocated so far: ${allocatedAfter}% of ${taxRate}%. Remaining: ${remaining}%.`}
        </p>
      )}

      <div className="flex gap-4">
        <div className="w-1/2">
          <label className="label">Ledger</label>
          <select
            className="input"
            name="ledger_id"
            value={formData.ledger_id}
            onChange={handleChange}
          >
            <option value="">Select ledger</option>
            {ledgers.map((l) => (
              <option key={l.id} value={l.id}>
                {l.ledger_name}
              </option>
            ))}
          </select>
        </div>
        <div className="w-1/2">
          <label className="label">Priority</label>
          <input
            className="input"
            type="number"
            name="priority"
            value={formData.priority}
            onChange={handleChange}
            placeholder="Calculation / display order"
          />
        </div>
      </div>

      {mode === "edit" && (
        <div className="border-t pt-4">
          {formData.status === "Active" ? (
            <button
              type="button"
              className="w-full rounded-lg bg-red-600 py-2 text-white"
              onClick={() => onStatusChange?.("Inactive")}
            >
              Deactivate Component
            </button>
          ) : (
            <button
              type="button"
              className="w-full rounded-lg bg-green-600 py-2 text-white"
              onClick={() => onStatusChange?.("Active")}
            >
              Activate Component
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function round2(value: number) {
  return Math.round(value * 100) / 100;
}
