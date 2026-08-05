import { useEffect, useState } from "react";
import { getNames } from "country-list";
import Select from "react-select";
import { getAllTaxModels } from "../../services/creations/taxModelService";
import { getAllLedgers } from "../../services/creations/ledgerService";
import { getResponseList } from "../../utils/apiResponse";

interface TaxFormProps {
  mode?: "create" | "edit";
  initialData?: any;
  setFormData?: (data: any) => void;
  onStatusChange?: (status: string) => void;
}

const emptyTaxForm = {
  tax_model_id: "",
  tax_name: "",
  tax_code: "",
  purchase_rate: 0,
  sales_rate: 0,
  calculation_type: "percentage",
  is_inclusive: false,
  country: "",
  state: "",
  purchase_ledger_id: "",
  input_tax_ledger_id: "",
  sales_ledger_id: "",
  output_tax_ledger_id: "",
  status: "Active",
};

export default function TaxForm({
  mode,
  initialData,
  setFormData,
  onStatusChange,
}: TaxFormProps) {
  const [formData, setForm] = useState(emptyTaxForm);
  const [taxModels, setTaxModels] = useState<any[]>([]);
  const [ledgers, setLedgers] = useState<any[]>([]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value, type } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]:
        type === "checkbox" ? (e.target as HTMLInputElement).checked : value,
    }));
  };

  useEffect(() => {
    getAllTaxModels()
      .then((res) => setTaxModels(getResponseList<any>(res)))
      .catch(() => setTaxModels([]));

    getAllLedgers()
      .then((res) => setLedgers(getResponseList<any>(res)))
      .catch(() => setLedgers([]));
  }, []);

  useEffect(() => {
    setFormData?.({
      ...formData,
      tax_model_id: formData.tax_model_id ? Number(formData.tax_model_id) : null,
      purchase_rate: Number(formData.purchase_rate) || 0,
      sales_rate: Number(formData.sales_rate) || 0,
      purchase_ledger_id: formData.purchase_ledger_id ? Number(formData.purchase_ledger_id) : null,
      input_tax_ledger_id: formData.input_tax_ledger_id ? Number(formData.input_tax_ledger_id) : null,
      sales_ledger_id: formData.sales_ledger_id ? Number(formData.sales_ledger_id) : null,
      output_tax_ledger_id: formData.output_tax_ledger_id ? Number(formData.output_tax_ledger_id) : null,
    });
  }, [formData, setFormData]);

  useEffect(() => {
    if (mode === "create") {
      setForm(emptyTaxForm);
      return;
    }
    if (mode === "edit" && initialData) {
      setForm({
        ...emptyTaxForm,
        ...initialData,
        tax_model_id: String(initialData.tax_model_id ?? ""),
        purchase_ledger_id: String(initialData.purchase_ledger_id ?? ""),
        input_tax_ledger_id: String(initialData.input_tax_ledger_id ?? ""),
        sales_ledger_id: String(initialData.sales_ledger_id ?? ""),
        output_tax_ledger_id: String(initialData.output_tax_ledger_id ?? ""),
      });
    }
  }, [mode, initialData]);

  const countries = getNames().map((country) => ({
    value: country,
    label: country,
  }));

  const ledgerOptions = ledgers.map((l) => ({ id: l.id, name: l.ledger_name }));

  return (
    <div className="space-y-4 text-sm">
      <div>
        <label className="label">Tax Model</label>
        <select
          className="input"
          name="tax_model_id"
          value={formData.tax_model_id}
          onChange={handleChange}
        >
          <option value="">Select tax model</option>
          {taxModels.map((tm) => (
            <option key={tm.id} value={tm.id}>
              {tm.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="label">Tax Name</label>
        <input
          className="input"
          name="tax_name"
          value={formData.tax_name}
          onChange={handleChange}
          placeholder="e.g. VAT 5%, GST 18%"
        />
      </div>

      <div>
        <label className="label">Tax Code</label>
        <input
          className="input"
          name="tax_code"
          value={formData.tax_code}
          onChange={handleChange}
          placeholder="e.g. VAT5"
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
        <div className="w-1/2">
          <label className="label">Mode</label>
          <select
            className="input"
            name="is_inclusive"
            value={formData.is_inclusive ? "true" : "false"}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, is_inclusive: e.target.value === "true" }))
            }
          >
            <option value="false">Exclusive</option>
            <option value="true">Inclusive</option>
          </select>
        </div>
      </div>

      <div className="flex gap-2">
        <div className="w-1/2">
          <label className="label">Country</label>
          <Select
            options={countries}
            value={countries.find((c) => c.value === formData.country) || null}
            onChange={(selected) =>
              setForm((prev) => ({ ...prev, country: selected?.value || "" }))
            }
            placeholder="Search country..."
            isClearable
            isSearchable
          />
        </div>
        <div className="w-1/2">
          <label className="label">State (optional)</label>
          <input
            className="input"
            name="state"
            value={formData.state}
            onChange={handleChange}
            placeholder="State / Province"
          />
        </div>
      </div>

      <div className="border-t pt-4">
        <p className="font-semibold border-l-2 border-blue-600 pl-2 mb-3">
          Ledger Mapping (Accounting Integration)
        </p>
        <p className="text-xs text-gray-400 mb-3">
          Maps this tax to your existing ledgers instead of creating a
          separate ledger per rate.
        </p>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Purchase Ledger</label>
            <select
              className="input"
              name="purchase_ledger_id"
              value={formData.purchase_ledger_id}
              onChange={handleChange}
            >
              <option value="">Select ledger</option>
              {ledgerOptions.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label">Input Tax Ledger</label>
            <select
              className="input"
              name="input_tax_ledger_id"
              value={formData.input_tax_ledger_id}
              onChange={handleChange}
            >
              <option value="">Select ledger</option>
              {ledgerOptions.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label">Sales Ledger</label>
            <select
              className="input"
              name="sales_ledger_id"
              value={formData.sales_ledger_id}
              onChange={handleChange}
            >
              <option value="">Select ledger</option>
              {ledgerOptions.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label">Output Tax Ledger</label>
            <select
              className="input"
              name="output_tax_ledger_id"
              value={formData.output_tax_ledger_id}
              onChange={handleChange}
            >
              <option value="">Select ledger</option>
              {ledgerOptions.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>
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
              Deactivate Tax
            </button>
          ) : (
            <button
              type="button"
              className="w-full rounded-lg bg-green-600 py-2 text-white"
              onClick={() => onStatusChange?.("Active")}
            >
              Activate Tax
            </button>
          )}
        </div>
      )}
    </div>
  );
}
