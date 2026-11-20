import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import CountrySelect from "../common/CountrySelect";
import { getAllTaxModels } from "../../services/creations/taxModelService";
import { getAllLedgers } from "../../services/creations/ledgerService";
import { getResponseList } from "../../utils/apiResponse";
import Select from "../common/Select";
import SearchableSelect from "../common/SearchableSelect";
import StateField from "../common/StateField";
import { isStateValidForCountry } from "../../utils/countryStates";

interface TaxFormProps {
  mode?: "create" | "edit";
  initialData?: any;
  setFormData?: (data: any) => void;
  onStatusChange?: (status: string) => void;
  /** Reports whether the current in-progress form (including, for a new
   * Split Tax, its component rows) is complete enough to submit. Only
   * meaningful in create mode — edit mode is always reported valid here;
   * the backend remains the final authority either way. */
  onValidityChange?: (valid: boolean) => void;
}

type ComponentRow = {
  _key: number;
  component_name: string;
  component_code: string;
  purchase_rate: number | string;
  sales_rate: number | string;
  calculation_type: "percentage" | "fixed";
  input_ledger_id: string;
  output_ledger_id: string;
  priority: number | string;
};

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
  tax_category: "",
  purchase_ledger_id: "",
  input_tax_ledger_id: "",
  sales_ledger_id: "",
  output_tax_ledger_id: "",
  rcm_payable_ledger_id: "",
  status: "Active",
};

let componentKeySeq = 0;
const newComponentRow = (priority: number): ComponentRow => ({
  _key: ++componentKeySeq,
  component_name: "",
  component_code: "",
  purchase_rate: 0,
  sales_rate: 0,
  calculation_type: "percentage",
  input_ledger_id: "",
  output_ledger_id: "",
  priority,
});

export default function TaxForm({
  mode,
  initialData,
  setFormData,
  onStatusChange,
  onValidityChange,
}: TaxFormProps) {
  const navigate = useNavigate();
  const [formData, setForm] = useState(emptyTaxForm);
  const [taxModels, setTaxModels] = useState<any[]>([]);
  const [ledgers, setLedgers] = useState<any[]>([]);

  // Split Tax is not a stored column — it's derived from whether Tax
  // Components exist for this Tax (same signal TaxDetailsPage already
  // uses). In create mode it's a plain UI toggle the admin sets before
  // saving; in edit mode it's fixed by what the Tax already is, and this
  // form does not offer a way to convert one into the other (see the
  // edit-mode panel below) — that keeps existing accounting data safe and
  // matches the "reuse TaxDetailsPage, don't duplicate" instruction.
  const [isSplit, setIsSplit] = useState(false);
  const [components, setComponents] = useState<ComponentRow[]>([]);

  const editIsSplit = mode === "edit" && (initialData?.components?.length ?? 0) > 0;
  // Whichever mode we're in, this is the single flag that decides whether
  // the top-level Purchase Rate / Sales Rate / Calculation Type / Mode
  // fields are shown (Part 3): hidden the moment the tax is (or is being
  // created as) a Split Tax.
  const splitActive = mode === "create" ? isSplit : editIsSplit;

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
    if (mode === "create") {
      setForm(emptyTaxForm);
      setIsSplit(false);
      setComponents([]);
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
        rcm_payable_ledger_id: String(initialData.rcm_payable_ledger_id ?? ""),
        components: undefined,
      });
    }
  }, [mode, initialData]);

  const ledgerOptions = useMemo(
    () => ledgers.map((ledger) => ({ value: String(ledger.id), label: ledger.ledger_name })),
    [ledgers],
  );

  // ── Split Tax (create-mode) validation ────────────────────────────────
  // There is no longer a parent rate for components to sum to — each
  // component carries its own Purchase Rate / Sales Rate (Part 3), so
  // validation is purely per-component required-field + no-duplicates,
  // matching the backend's _validate_split_components_for_create.
  const missingName = components.some((c) => !c.component_name.trim());
  const missingCode = components.some((c) => !c.component_code.trim());
  const missingPurchaseRate = components.some(
    (c) => c.purchase_rate === "" || c.purchase_rate === null || c.purchase_rate === undefined,
  );
  const missingSalesRate = components.some(
    (c) => c.sales_rate === "" || c.sales_rate === null || c.sales_rate === undefined,
  );
  const missingInputLedger = components.some((c) => !c.input_ledger_id);
  const missingOutputLedger = components.some((c) => !c.output_ledger_id);

  const duplicateNameError = useMemo(() => {
    const names = components.map((c) => c.component_name.trim().toLowerCase()).filter(Boolean);
    const dupe = names.find((n, i) => names.indexOf(n) !== i);
    return dupe
      ? `Duplicate component name "${dupe}" — component names must be unique within this Tax.`
      : "";
  }, [components]);

  const duplicateCodeError = useMemo(() => {
    const codes = components.map((c) => c.component_code.trim().toLowerCase()).filter(Boolean);
    const dupe = codes.find((c, i) => codes.indexOf(c) !== i);
    return dupe
      ? `Duplicate component code "${dupe}" — component codes must be unique within this Tax.`
      : "";
  }, [components]);

  const isSplitValid =
    components.length > 0 &&
    !missingName &&
    !missingCode &&
    !missingPurchaseRate &&
    !missingSalesRate &&
    !missingInputLedger &&
    !missingOutputLedger &&
    !duplicateNameError &&
    !duplicateCodeError;

  useEffect(() => {
    if (mode !== "create") {
      onValidityChange?.(true);
      return;
    }
    onValidityChange?.(!isSplit || isSplitValid);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, isSplit, isSplitValid]);

  // ── Component row editing (create-mode inline builder) ────────────────
  // Toggling Split Tax on/off never touches `components` itself — flipping
  // the checkbox back on restores whatever rows were already entered
  // rather than re-creating them, so no duplicates are ever produced and
  // no in-progress component data is lost (Part 4).
  const addComponentRow = () =>
    setComponents((prev) => [...prev, newComponentRow(prev.length + 1)]);

  const removeComponentRow = (key: number) =>
    setComponents((prev) => prev.filter((c) => c._key !== key));

  const updateComponentRow = (key: number, field: keyof ComponentRow, value: string) =>
    setComponents((prev) =>
      prev.map((c) => (c._key === key ? { ...c, [field]: value } : c)),
    );

  // ── Emit payload ────────────────────────────────────────────────────────
  useEffect(() => {
    const base: any = {
      ...formData,
      tax_model_id: formData.tax_model_id ? Number(formData.tax_model_id) : null,
      purchase_rate: Number(formData.purchase_rate) || 0,
      sales_rate: Number(formData.sales_rate) || 0,
    };
    delete base.components;

    if (mode === "create" && isSplit) {
      // Split Tax: ledger mapping and rate are handled per-component, not
      // at the parent level — see models/creations/tax_master_model.py,
      // those columns stay 0 / NULL for a split tax.
      base.purchase_rate = 0;
      base.sales_rate = 0;
      base.purchase_ledger_id = null;
      base.input_tax_ledger_id = null;
      base.sales_ledger_id = null;
      base.output_tax_ledger_id = null;
      base.components = components.map((c) => ({
        component_name: c.component_name.trim(),
        component_code: c.component_code.trim(),
        purchase_rate: Number(c.purchase_rate) || 0,
        sales_rate: Number(c.sales_rate) || 0,
        calculation_type: c.calculation_type,
        input_ledger_id: c.input_ledger_id ? Number(c.input_ledger_id) : null,
        output_ledger_id: c.output_ledger_id ? Number(c.output_ledger_id) : null,
        priority: Number(c.priority) || 0,
      }));
    } else if (editIsSplit) {
      // Editing an existing Split Tax: this form only touches parent-level
      // fields (name, code, mode, country/state). Omit the rate/ledger
      // mapping keys entirely rather than sending 0/null, so the PUT body
      // doesn't include them and the backend's exclude_unset leaves
      // whatever is already there untouched. Components (including their
      // own Purchase/Sales Rate and Input/Output Ledger) are managed on
      // the Tax Details page, not here.
      delete base.purchase_rate;
      delete base.sales_rate;
      delete base.purchase_ledger_id;
      delete base.input_tax_ledger_id;
      delete base.sales_ledger_id;
      delete base.output_tax_ledger_id;
    } else {
      base.purchase_ledger_id = formData.purchase_ledger_id ? Number(formData.purchase_ledger_id) : null;
      base.input_tax_ledger_id = formData.input_tax_ledger_id ? Number(formData.input_tax_ledger_id) : null;
      base.sales_ledger_id = formData.sales_ledger_id ? Number(formData.sales_ledger_id) : null;
      base.output_tax_ledger_id = formData.output_tax_ledger_id ? Number(formData.output_tax_ledger_id) : null;
    }

    // Reverse charge payable ledger is a parent-level setting (single and split taxes alike).
    base.rcm_payable_ledger_id = formData.rcm_payable_ledger_id ? Number(formData.rcm_payable_ledger_id) : null;

    setFormData?.(base);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formData, components, isSplit, mode, editIsSplit, setFormData]);

  return (
    <div className="space-y-4 text-sm">
      <div>
        <label className="label">Tax Model</label>
        <Select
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
        </Select>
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

      {/* ── Tax Type — immediately below Tax Code (Part 3) ──────────────── */}
      <div className="border-t pt-4">
        {mode === "create" ? (
          <>
            <label className="flex items-center gap-2 text-sm font-medium text-[#0f2440]">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-gray-300"
                checked={isSplit}
                onChange={(e) => setIsSplit(e.target.checked)}
              />
              Split Tax
            </label>
            <p className="text-xs text-gray-400 mt-1">
              Leave unchecked for a normal single-rate tax like VAT 5%. Check
              this for a tax made up of multiple components that post to
              different ledgers, like GST 18% = CGST 9% + SGST 9%.
            </p>
          </>
        ) : (
          <span
            className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${
              editIsSplit ? "bg-indigo-100 text-indigo-700" : "bg-slate-100 text-slate-600"
            }`}
          >
            Tax Type: {editIsSplit ? "Split Tax" : "Single Tax"}
          </span>
        )}
      </div>

      {/* ── Single Tax only: Purchase Rate / Sales Rate / Calc Type / Mode ─
          Hidden entirely once Split Tax is on — each component carries its
          own rate + calculation type instead (Part 3). ──────────────────── */}
      {!splitActive && (
        <>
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
              <label className="label">Mode</label>
              <Select
                className="input"
                name="is_inclusive"
                value={formData.is_inclusive ? "true" : "false"}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, is_inclusive: e.target.value === "true" }))
                }
              >
                <option value="false">Exclusive</option>
                <option value="true">Inclusive</option>
              </Select>
            </div>
          </div>
        </>
      )}

      <div className="flex gap-2">
        <div className="w-1/2">
          <label className="label">Country</label>
          <CountrySelect
            value={formData.country}
            onChange={(label) =>
              setForm((prev) => ({
                ...prev,
                country: label,
                state: isStateValidForCountry(label, prev.state) ? prev.state : "",
              }))
            }
            isClearable
          />
        </div>
        <div className="w-1/2">
          <label className="label">State (optional)</label>
          <StateField
            country={formData.country}
            value={formData.state}
            placeholder="State / Province"
            onChange={(state) => setForm((prev) => ({ ...prev, state }))}
          />
        </div>
      </div>

      <div className="w-1/2">
        <label className="label">Tax Category</label>
        <Select
          className="input"
          name="tax_category"
          value={formData.tax_category || ""}
          onChange={(e) => setForm((prev) => ({ ...prev, tax_category: e.target.value }))}
        >
          <option value="">Not set (legacy)</option>
          <option value="standard">Standard rated</option>
          <option value="zero_rated">Zero rated</option>
          <option value="exempt">Exempt</option>
          <option value="out_of_scope">Out of scope</option>
        </Select>
        <p className="mt-1 text-xs text-slate-500">Zero rated, exempt and out of scope must have a 0% rate.</p>
      </div>

      {/* ── Single Tax: Ledger Mapping ──────────────────────────────────── */}
      {!splitActive && (
        <div className="border-t pt-4">
          <p className="font-semibold border-l-2 border-blue-600 pl-2 mb-3">
            Ledger Mapping (Accounting Integration)
          </p>
          <p className="text-xs text-gray-400 mb-3">
            Maps this tax to your existing ledgers instead of creating a
            separate ledger per rate.
          </p>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Purchase Ledger</label>
              <SearchableSelect
                options={ledgerOptions}
                placeholder="Select ledger"
                value={formData.purchase_ledger_id}
                onChange={(value) =>
                  setForm((prev) => ({ ...prev, purchase_ledger_id: String(value) }))
                }
                triggerClassName="h-10 rounded-md"
                showScrollbar
              />
            </div>

            <div>
              <label className="label">Input Tax Ledger</label>
              <SearchableSelect
                options={ledgerOptions}
                placeholder="Select ledger"
                value={formData.input_tax_ledger_id}
                onChange={(value) =>
                  setForm((prev) => ({ ...prev, input_tax_ledger_id: String(value) }))
                }
                triggerClassName="h-10 rounded-md"
                showScrollbar
              />
            </div>

            <div>
              <label className="label">Sales Ledger</label>
              <SearchableSelect
                options={ledgerOptions}
                placeholder="Select ledger"
                value={formData.sales_ledger_id}
                onChange={(value) =>
                  setForm((prev) => ({ ...prev, sales_ledger_id: String(value) }))
                }
                triggerClassName="h-10 rounded-md"
                showScrollbar
              />
            </div>

            <div>
              <label className="label">Output Tax Ledger</label>
              <SearchableSelect
                options={ledgerOptions}
                placeholder="Select ledger"
                value={formData.output_tax_ledger_id}
                onChange={(value) =>
                  setForm((prev) => ({ ...prev, output_tax_ledger_id: String(value) }))
                }
                triggerClassName="h-10 rounded-md"
                showScrollbar
              />
            </div>
          </div>
        </div>
      )}

      <div>
        <label className="label">Reverse Charge Payable Ledger</label>
        <SearchableSelect
          options={ledgerOptions}
          placeholder="Default: REVERSE CHARGE TAX PAYABLE"
          value={formData.rcm_payable_ledger_id}
          onChange={(value) => setForm((prev) => ({ ...prev, rcm_payable_ledger_id: String(value) }))}
          triggerClassName="h-10 rounded-md"
          showScrollbar
        />
        <p className="mt-1 text-xs text-gray-500">
          Used only for purchases from reverse charge suppliers: the self-assessed tax is credited here.
        </p>
      </div>

      {/* ── Split Tax, create mode: inline component builder ───────────── */}
      {mode === "create" && isSplit && (
        <div className="border-t pt-4">
          <p className="font-semibold border-l-2 border-blue-600 pl-2 mb-3">Tax Components</p>

          {components.length === 0 && (
            <p className="text-xs text-gray-400 mb-3">
              No components yet — add at least one, e.g. CGST + SGST for GST 18%.
            </p>
          )}

          <div className="space-y-3">
            {components.map((c, idx) => (
              <div key={c._key} className="rounded-lg border border-gray-200 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-gray-500">Component {idx + 1}</span>
                  <button
                    type="button"
                    onClick={() => removeComponentRow(c._key)}
                    className="text-xs text-red-600 hover:underline"
                  >
                    Remove
                  </button>
                </div>

                <div className="flex gap-2">
                  <div className="w-1/2">
                    <label className="label">Component Name</label>
                    <input
                      className={`input ${!c.component_name.trim() ? "border-red-300" : ""}`}
                      value={c.component_name}
                      onChange={(e) => updateComponentRow(c._key, "component_name", e.target.value)}
                      placeholder="e.g. CGST"
                    />
                  </div>
                  <div className="w-1/2">
                    <label className="label">Component Code *</label>
                    <input
                      className={`input ${!c.component_code.trim() ? "border-red-300" : ""}`}
                      value={c.component_code}
                      onChange={(e) => updateComponentRow(c._key, "component_code", e.target.value)}
                      placeholder="e.g. CGST9"
                    />
                  </div>
                </div>

                <div className="flex gap-2">
                  <div className="w-1/2">
                    <label className="label">Purchase Rate</label>
                    <input
                      className="input"
                      type="number"
                      step="0.01"
                      value={c.purchase_rate}
                      onChange={(e) => updateComponentRow(c._key, "purchase_rate", e.target.value)}
                    />
                  </div>
                  <div className="w-1/2">
                    <label className="label">Sales Rate</label>
                    <input
                      className="input"
                      type="number"
                      step="0.01"
                      value={c.sales_rate}
                      onChange={(e) => updateComponentRow(c._key, "sales_rate", e.target.value)}
                    />
                  </div>
                </div>

                <div className="flex gap-2">
                  <div className="w-1/2">
                    <label className="label">Calc. Type</label>
                    <Select
                      className="input"
                      value={c.calculation_type}
                      onChange={(e) => updateComponentRow(c._key, "calculation_type", e.target.value)}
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
                      value={c.priority}
                      onChange={(e) => updateComponentRow(c._key, "priority", e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div className="min-w-0">
                    <label className="label">Input Ledger *</label>
                    <SearchableSelect
                      options={ledgerOptions}
                      placeholder="Select Input Ledger"
                      value={c.input_ledger_id}
                      onChange={(value) => updateComponentRow(c._key, "input_ledger_id", String(value))}
                      triggerClassName={`h-10 rounded-md ${!c.input_ledger_id ? "border-red-300" : ""}`}
                      showScrollbar
                    />
                    <p className="mt-1 text-[11px] text-gray-400">Purchase &amp; Purchase Return.</p>
                  </div>
                  <div className="min-w-0">
                    <label className="label">Output Ledger *</label>
                    <SearchableSelect
                      options={ledgerOptions}
                      placeholder="Select Output Ledger"
                      value={c.output_ledger_id}
                      onChange={(value) => updateComponentRow(c._key, "output_ledger_id", String(value))}
                      triggerClassName={`h-10 rounded-md ${!c.output_ledger_id ? "border-red-300" : ""}`}
                      showScrollbar
                    />
                    <p className="mt-1 text-[11px] text-gray-400">Sales &amp; Sales Return / Credit Note.</p>
                  </div>
                </div>
                {(!c.input_ledger_id || !c.output_ledger_id) && (
                  <p className="text-xs text-red-500">
                    Both Input Ledger and Output Ledger are required for every component.
                  </p>
                )}
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={addComponentRow}
            className="mt-3 w-full rounded-lg border border-dashed border-blue-400 py-2 text-sm text-blue-600 hover:bg-blue-50"
          >
            + Add Component
          </button>

          {duplicateNameError && <p className="text-xs text-red-600 mt-2">{duplicateNameError}</p>}
          {duplicateCodeError && <p className="text-xs text-red-600 mt-2">{duplicateCodeError}</p>}
        </div>
      )}

      {/* ── Split Tax, edit mode: point to the existing component manager ── */}
      {mode === "edit" && editIsSplit && (
        <div className="border-t pt-4">
          <p className="font-semibold border-l-2 border-blue-600 pl-2 mb-2">Tax Components</p>
          <p className="text-xs text-gray-500 mb-3">
            This Split Tax has {initialData?.components?.length ?? 0} component(s). Add,
            edit, or remove components — including their Purchase/Sales Rate
            and Input/Output Ledger — from the Tax Details page.
          </p>
          <button
            type="button"
            onClick={() => navigate(`/creation/tax/${initialData?.id}`)}
            className="w-full rounded-lg border border-blue-400 py-2 text-sm text-blue-600 hover:bg-blue-50"
          >
            Open Tax Details →
          </button>
        </div>
      )}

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
