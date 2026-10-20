import { useEffect, useState } from "react";
import { getAllLedgers } from "../../services/creations/ledgerService";
import { getResponseList } from "../../utils/apiResponse";
import type { Tax } from "../../types/creationTable";
import Select from "../common/Select";
import SearchableSelect from "../common/SearchableSelect";

interface TaxComponentFormProps {
  mode?: "create" | "edit";
  initialData?: any;
  tax: Tax | null;
  setFormData?: (data: any) => void;
  onStatusChange?: (status: string) => void;
}

const emptyComponentForm = {
  component_name: "",
  component_code: "",
  purchase_rate: 0,
  sales_rate: 0,
  calculation_type: "percentage",
  input_ledger_id: "",
  output_ledger_id: "",
  priority: 0,
  status: "Active",
};

export default function TaxComponentForm({
  mode,
  initialData,
  tax,
  setFormData,
  onStatusChange,
}: TaxComponentFormProps) {
  const [formData, setForm] = useState(emptyComponentForm);
  const [ledgers, setLedgers] = useState<any[]>([]);
  const ledgerOptions = ledgers.map((ledger) => ({
    value: String(ledger.id),
    label: ledger.ledger_name,
  }));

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
      purchase_rate: Number(formData.purchase_rate) || 0,
      sales_rate: Number(formData.sales_rate) || 0,
      input_ledger_id: formData.input_ledger_id ? Number(formData.input_ledger_id) : null,
      output_ledger_id: formData.output_ledger_id ? Number(formData.output_ledger_id) : null,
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
        purchase_rate: initialData.purchase_rate ?? initialData.rate ?? 0,
        sales_rate: initialData.sales_rate ?? initialData.rate ?? 0,
        input_ledger_id: String(initialData.input_ledger_id ?? initialData.ledger_id ?? ""),
        output_ledger_id: String(initialData.output_ledger_id ?? initialData.ledger_id ?? ""),
      });
    }
  }, [mode, initialData]);

  return (
    <div className="space-y-4 text-sm">
      {tax && (
        <div className="rounded-lg bg-blue-50 px-3 py-2 text-xs text-blue-800">
          <span className="font-semibold">{tax.tax_name}</span> — Split Tax Component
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
        <label className="label">Component Code *</label>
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
          <label className="label">Purchase Rate</label>
          <input
            className="input"
            type="number"
            step="0.01"
            name="purchase_rate"
            value={formData.purchase_rate}
            onChange={handleChange}
          />
        </div>
        <div className="w-1/2">
          <label className="label">Sales Rate</label>
          <input
            className="input"
            type="number"
            step="0.01"
            name="sales_rate"
            value={formData.sales_rate}
            onChange={handleChange}
          />
        </div>
      </div>

      <div className="flex gap-4">
        <div className="w-1/2">
          <label className="label">Calculation Type</label>
          <Select
            className="input"
            name="calculation_type"
            value={formData.calculation_type}
            onChange={handleChange}
          >
            <option value="percentage">Percentage</option>
            <option value="fixed">Fixed Amount</option>
          </Select>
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

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="min-w-0">
          <label className="label">Input Ledger *</label>
          <SearchableSelect
            options={ledgerOptions}
            placeholder="Select Input Ledger"
            value={formData.input_ledger_id}
            onChange={(value) =>
              setForm((prev) => ({ ...prev, input_ledger_id: String(value) }))
            }
            triggerClassName="h-10 rounded-md"
            showScrollbar
          />
          <p className="mt-1 text-xs text-gray-500">Used by Purchase &amp; Purchase Return.</p>
        </div>
        <div className="min-w-0">
          <label className="label">Output Ledger *</label>
          <SearchableSelect
            options={ledgerOptions}
            placeholder="Select Output Ledger"
            value={formData.output_ledger_id}
            onChange={(value) =>
              setForm((prev) => ({ ...prev, output_ledger_id: String(value) }))
            }
            triggerClassName="h-10 rounded-md"
            showScrollbar
          />
          <p className="mt-1 text-xs text-gray-500">Used by Sales &amp; Sales Return / Credit Note.</p>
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
