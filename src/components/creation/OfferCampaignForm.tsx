import { useEffect, useState } from "react";
import Select from "../common/Select";

interface OfferCampaignFormProps {
  mode?: "create" | "edit";
  initialData?: any;
  setFormData?: (data: any) => void;
  onStatusChange?: (status: string) => void;
  /** Required fields + invalid date/rate/quantity combinations are checked
   * here so the drawer's Create/Update button can be disabled before the
   * request ever reaches the backend -- same submitDisabled wiring
   * TaxForm.tsx uses (RightDrawer's submitDisabled prop). The backend
   * (repository/creations/offerRepository.py) remains the final authority
   * either way -- this is a UX convenience, not a replacement. */
  onValidityChange?: (valid: boolean) => void;
}

const emptyOfferCampaignForm = {
  name: "",
  description: "",
  scope: "ALL_PRODUCTS" as "ALL_PRODUCTS" | "SELECTED_PRODUCTS",
  start_date: "",
  end_date: "",
  status: "Active",
  default_discount_type: "PERCENTAGE" as "PERCENTAGE" | "RATE",
  default_discount_value: "0",
  default_max_qty_per_customer: "",
};

// Campaign dates are stored as full datetimes on the backend (start_at /
// end_at -- see models/creations/offer_model.py), but the UI only asks for
// a day (per the frozen design spec's field list). A picked day is
// widened to cover the full day: the start day begins at 00:00:00 and the
// end day runs through 23:59:59, so a campaign created for "today through
// today" is actually eligible all of today rather than expiring instantly
// at midnight.
const toStartOfDayIso = (dateStr: string) => (dateStr ? `${dateStr}T00:00:00` : "");
const toEndOfDayIso = (dateStr: string) => (dateStr ? `${dateStr}T23:59:59` : "");
const toDateInput = (value?: string) => (value ? String(value).slice(0, 10) : "");

export default function OfferCampaignForm({
  mode,
  initialData,
  setFormData,
  onStatusChange,
  onValidityChange,
}: OfferCampaignFormProps) {
  const [formData, setForm] = useState(emptyOfferCampaignForm);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  useEffect(() => {
    if (mode === "create") {
      setForm(emptyOfferCampaignForm);
      return;
    }
    if (mode === "edit" && initialData) {
      setForm({
        ...emptyOfferCampaignForm,
        ...initialData,
        // description is the one nullable string field on
        // OfferCampaignResponse (schemas/creations/offerSchema.py --
        // Column(Text, nullable=True)) -- every other spread-in field
        // above (name/scope/status/default_discount_type) is a required
        // non-null string on the backend, so this is the only one that
        // needs the same never-null-into-a-controlled-input treatment
        // already given to the fields below.
        description: initialData.description ?? "",
        start_date: toDateInput(initialData.start_at),
        end_date: toDateInput(initialData.end_at),
        default_discount_type: initialData.default_discount_type ?? "PERCENTAGE",
        default_discount_value: String(initialData.default_discount_value ?? 0),
        default_max_qty_per_customer:
          initialData.default_max_qty_per_customer == null
            ? ""
            : String(initialData.default_max_qty_per_customer),
      });
    }
  }, [mode, initialData]);

  // ── Validation ────────────────────────────────────────────────────────
  const nameMissing = !formData.name.trim();
  const datesMissing = !formData.start_date || !formData.end_date;
  const endBeforeStart =
    !datesMissing && new Date(formData.end_date) < new Date(formData.start_date);

  const discountValueNum = Number(formData.default_discount_value);
  const discountValueInvalid =
    formData.default_discount_value === "" ||
    Number.isNaN(discountValueNum) ||
    discountValueNum < 0 ||
    (formData.default_discount_type === "PERCENTAGE" && discountValueNum > 100);

  const maxQtyInvalid =
    formData.default_max_qty_per_customer !== "" &&
    (Number.isNaN(Number(formData.default_max_qty_per_customer)) ||
      Number(formData.default_max_qty_per_customer) <= 0);

  const isValid =
    !nameMissing && !datesMissing && !endBeforeStart && !discountValueInvalid && !maxQtyInvalid;

  useEffect(() => {
    onValidityChange?.(isValid);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isValid]);

  useEffect(() => {
    setFormData?.({
      name: formData.name.trim(),
      description: formData.description.trim() || null,
      scope: formData.scope,
      start_at: toStartOfDayIso(formData.start_date),
      end_at: toEndOfDayIso(formData.end_date),
      status: formData.status,
      default_discount_type: formData.default_discount_type,
      default_discount_value: discountValueNum || 0,
      default_max_qty_per_customer:
        formData.default_max_qty_per_customer === ""
          ? null
          : Number(formData.default_max_qty_per_customer),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formData, setFormData]);

  return (
    <div className="space-y-4 text-sm">
      <div>
        <label className="label">Campaign Name *</label>
        <input
          className={`input ${nameMissing ? "border-red-300" : ""}`}
          name="name"
          value={formData.name}
          onChange={handleChange}
          placeholder="e.g. Onam 2026, Weekend Egg Offer"
        />
      </div>

      <div>
        <label className="label">Description</label>
        <textarea
          className="input"
          name="description"
          value={formData.description}
          onChange={handleChange}
          rows={2}
          placeholder="Optional notes about this campaign"
        />
      </div>

      <div className="flex gap-4">
        <div className="w-1/2">
          <label className="label">Start Date *</label>
          <input
            className={`input ${datesMissing && !formData.start_date ? "border-red-300" : ""}`}
            type="date"
            name="start_date"
            value={formData.start_date}
            onChange={handleChange}
          />
        </div>
        <div className="w-1/2">
          <label className="label">End Date *</label>
          <input
            className={`input ${(datesMissing && !formData.end_date) || endBeforeStart ? "border-red-300" : ""}`}
            type="date"
            name="end_date"
            value={formData.end_date}
            onChange={handleChange}
          />
        </div>
      </div>
      {endBeforeStart && (
        <p className="text-xs text-red-600">End date must be on or after the start date.</p>
      )}

      <div>
        <label className="label">Scope</label>
        <Select
          className="input"
          name="scope"
          value={formData.scope}
          onChange={handleChange}
        >
          <option value="ALL_PRODUCTS">All Products</option>
          <option value="SELECTED_PRODUCTS">Selected Products</option>
        </Select>
        <p className="mt-1 text-xs text-gray-500">
          {formData.scope === "ALL_PRODUCTS"
            ? "Applies to every product by default. Add per-product overrides from the campaign details page."
            : "Applies only to the products you add from the campaign details page."}
        </p>
      </div>

      <div className="flex gap-4">
        <div className="w-1/2">
          <label className="label">Default Discount Type</label>
          <Select
            className="input"
            name="default_discount_type"
            value={formData.default_discount_type}
            onChange={handleChange}
          >
            <option value="PERCENTAGE">Percentage</option>
            <option value="RATE">Fixed Rate</option>
          </Select>
        </div>
        <div className="w-1/2">
          <label className="label">
            Default Discount {formData.default_discount_type === "PERCENTAGE" ? "% " : "Rate "}*
          </label>
          <input
            className={`input ${discountValueInvalid ? "border-red-300" : ""}`}
            type="number"
            step="0.01"
            min="0"
            max={formData.default_discount_type === "PERCENTAGE" ? 100 : undefined}
            name="default_discount_value"
            value={formData.default_discount_value}
            onChange={handleChange}
          />
        </div>
      </div>
      {discountValueInvalid && (
        <p className="text-xs text-red-600">
          {formData.default_discount_type === "PERCENTAGE"
            ? "Enter a percentage between 0 and 100."
            : "Enter a discount rate of 0 or more."}
        </p>
      )}

      <div>
        <label className="label">Maximum Quantity per Customer</label>
        <input
          className={`input ${maxQtyInvalid ? "border-red-300" : ""}`}
          type="number"
          step="0.01"
          min="0"
          name="default_max_qty_per_customer"
          value={formData.default_max_qty_per_customer}
          onChange={handleChange}
          placeholder="Leave blank for unlimited"
        />
        {maxQtyInvalid && (
          <p className="mt-1 text-xs text-red-600">
            Must be greater than zero, or left blank for unlimited.
          </p>
        )}
      </div>

      {mode === "edit" && (
        <div className="border-t pt-4">
          {formData.status === "Active" ? (
            <button
              type="button"
              className="w-full rounded-lg bg-red-600 py-2 text-white"
              onClick={() => onStatusChange?.("Inactive")}
            >
              Deactivate Campaign
            </button>
          ) : (
            <button
              type="button"
              className="w-full rounded-lg bg-green-600 py-2 text-white"
              onClick={() => onStatusChange?.("Active")}
            >
              Activate Campaign
            </button>
          )}
        </div>
      )}
    </div>
  );
}
