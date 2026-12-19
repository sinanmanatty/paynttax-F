import { useEffect, useMemo, useState } from "react";
import Select from "../common/Select";
import SearchableSelect from "../common/SearchableSelect";
import OfferProductMultiSelect, { type OfferProductOption } from "./OfferProductMultiSelect";
import { getProducts } from "../../services/creations/productService";
import { getAllLedgers } from "../../services/creations/ledgerService";
import { getResponseList } from "../../utils/apiResponse";
import { moneyStep } from "../../utils/money";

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

type OfferLedgerOption = { id: number; ledger_name: string };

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
  promotion_type: "PRICE_DISCOUNT" as "PRICE_DISCOUNT" | "BUY_X_GET_Y" | "BILL_VALUE_DISCOUNT",
  buy_quantity: "2",
  reward_quantity: "1",
  repeatable: false,
  max_applications: "",
  qualifying_product_ids: [] as number[],
  reward_product_ids: [] as number[],
  reward_discount_type: "PERCENTAGE" as "PERCENTAGE" | "RATE",
  reward_discount_value: "100",
  minimum_bill_amount: "",
  bill_discount_type: "RATE" as "PERCENTAGE" | "RATE",
  bill_discount_value: "",
  discount_ledger_id: "",
  return_note_available: true,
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
  const [products, setProducts] = useState<OfferProductOption[]>([]);
  const [ledgers, setLedgers] = useState<OfferLedgerOption[]>([]);

  useEffect(() => {
    getProducts().then((res) => {
      const rows = res?.data?.data ?? res?.data ?? [];
      setProducts(
        Array.isArray(rows)
          ? rows.filter((row): row is OfferProductOption =>
              Number.isFinite(Number(row?.id)) && typeof row?.name === "string")
          : [],
      );
    }).catch(() => setProducts([]));
  }, []);

  useEffect(() => {
    getAllLedgers()
      .then((res) => {
        const rows = getResponseList<OfferLedgerOption>(res);
        setLedgers(rows);
        if (mode === "create") {
          const defaultLedger = rows.find(
            (row) => String(row.ledger_name || "").trim().toLowerCase() === "discount allowed",
          );
          if (defaultLedger) {
            setForm((prev) => ({ ...prev, discount_ledger_id: String(defaultLedger.id) }));
          }
        }
      })
      .catch(() => setLedgers([]));
  }, [mode]);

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
        buy_quantity: String(initialData.buy_quantity ?? 2),
        reward_quantity: String(initialData.reward_quantity ?? 1),
        repeatable: Boolean(initialData.repeatable),
        max_applications: initialData.max_applications == null ? "" : String(initialData.max_applications),
        qualifying_product_ids: initialData.qualifying_product_ids ?? [],
        reward_product_ids: initialData.reward_product_ids ?? [],
        reward_discount_value: String(initialData.reward_discount_value ?? 100),
        minimum_bill_amount: initialData.minimum_bill_amount == null ? "" : String(initialData.minimum_bill_amount),
        bill_discount_value: initialData.bill_discount_value == null ? "" : String(initialData.bill_discount_value),
        discount_ledger_id: String(initialData.discount_ledger_id ?? ""),
        return_note_available: initialData.return_note_available ?? true,
      });
    }
  }, [mode, initialData]);

  const ledgerOptions = useMemo(
    () => ledgers
      .filter((ledger) => String(ledger.ledger_name || "").trim().toLowerCase() !== "discount received")
      .map((ledger) => ({ value: String(ledger.id), label: ledger.ledger_name })),
    [ledgers],
  );

  // ── Validation ────────────────────────────────────────────────────────
  const nameMissing = !formData.name.trim();
  const datesMissing = !formData.start_date || !formData.end_date;
  // A new campaign cannot already be over (backend rejects it too). Compare calendar days.
  const todayStr = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const endInPast = mode === "create" && !!formData.end_date && formData.end_date < todayStr;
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
    !nameMissing && !datesMissing && !endBeforeStart && !endInPast &&
    (formData.promotion_type !== "PRICE_DISCOUNT" || (!discountValueInvalid && !maxQtyInvalid)) &&
    (formData.promotion_type !== "BUY_X_GET_Y" ||
      (Number.isFinite(Number(formData.buy_quantity)) && Number(formData.buy_quantity) > 0 &&
       Number.isFinite(Number(formData.reward_quantity)) && Number(formData.reward_quantity) > 0 &&
       formData.qualifying_product_ids.length > 0 && formData.reward_product_ids.length > 0 &&
       formData.reward_discount_value !== "" && Number(formData.reward_discount_value) >= 0 &&
       (formData.reward_discount_type !== "PERCENTAGE" || Number(formData.reward_discount_value) <= 100) &&
       (formData.max_applications === "" || (Number.isInteger(Number(formData.max_applications)) && Number(formData.max_applications) > 0)))) &&
    (formData.promotion_type !== "BILL_VALUE_DISCOUNT" ||
      (Number(formData.minimum_bill_amount) > 0 && Number(formData.bill_discount_value) > 0));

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
      promotion_type: formData.promotion_type,
      buy_quantity: formData.promotion_type === "BUY_X_GET_Y" ? Number(formData.buy_quantity) : null,
      reward_quantity: formData.promotion_type === "BUY_X_GET_Y" ? Number(formData.reward_quantity) : null,
      repeatable: formData.repeatable,
      max_applications: formData.max_applications === "" ? null : Number(formData.max_applications),
      qualifying_product_ids: formData.promotion_type === "BUY_X_GET_Y" ? formData.qualifying_product_ids : null,
      reward_product_ids: formData.promotion_type === "BUY_X_GET_Y" ? formData.reward_product_ids : null,
      reward_discount_type: formData.promotion_type === "BUY_X_GET_Y" ? formData.reward_discount_type : null,
      reward_discount_value: formData.promotion_type === "BUY_X_GET_Y" ? Number(formData.reward_discount_value) : null,
      minimum_bill_amount: formData.promotion_type === "BILL_VALUE_DISCOUNT" ? Number(formData.minimum_bill_amount) : null,
      bill_discount_type: formData.promotion_type === "BILL_VALUE_DISCOUNT" ? formData.bill_discount_type : null,
      bill_discount_value: formData.promotion_type === "BILL_VALUE_DISCOUNT" ? Number(formData.bill_discount_value) : null,
      discount_ledger_id: formData.discount_ledger_id ? Number(formData.discount_ledger_id) : null,
      return_note_available: formData.return_note_available,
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
            className={`input ${(datesMissing && !formData.end_date) || endBeforeStart || endInPast ? "border-red-300" : ""}`}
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
      {endInPast && !endBeforeStart && (
        <p className="text-xs text-red-600">End date is already in the past. Pick today or a later date.</p>
      )}

      <div>
        <label className="label">Offer Type</label>
        <Select className="input" name="promotion_type" value={formData.promotion_type} onChange={handleChange}>
          <option value="PRICE_DISCOUNT">Price Discount</option>
          <option value="BUY_X_GET_Y">Buy X Get Y</option>
          <option value="BILL_VALUE_DISCOUNT">Bill Value Discount</option>
        </Select>
      </div>

      {formData.promotion_type === "PRICE_DISCOUNT" && <div>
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
      </div>}

      <div>
        <label className="label">Discount Ledger</label>
        <SearchableSelect
          options={ledgerOptions}
          value={formData.discount_ledger_id}
          onChange={(value) => setForm((prev) => ({ ...prev, discount_ledger_id: String(value ?? "") }))}
          placeholder="Discount Allowed"
          showScrollbar
        />
        <p className="mt-1 text-xs text-gray-500">
          Ledger used to record the discount given to customers through this offer.
        </p>
      </div>

      <div>
        <label className="flex items-center gap-2 text-sm text-[#0d254b]">
          <input
            type="checkbox"
            checked={formData.return_note_available}
            onChange={(event) => setForm((prev) => ({ ...prev, return_note_available: event.target.checked }))}
          />
          Block Returns for Promotional / Combo Items
        </label>
        <p className="mt-1 text-xs text-gray-500">
          When checked, items sold under this promotion or combo cannot be returned on a Sales Return. Uncheck to allow returns (other return rules still apply).
        </p>
      </div>

      {formData.promotion_type === "PRICE_DISCOUNT" && <><div className="flex gap-4">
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
            step={formData.default_discount_type === "PERCENTAGE" ? "0.01" : moneyStep()}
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
      </div></>}

      {formData.promotion_type === "BUY_X_GET_Y" && (
        <div className="space-y-4 rounded-lg border border-gray-200 p-3 sm:p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="label">Buy Quantity<input className="input" type="number" min="0.01" step="any" name="buy_quantity" value={formData.buy_quantity} onChange={handleChange} /></label>
            <label className="label">Reward Quantity<input className="input" type="number" min="0.01" step="any" name="reward_quantity" value={formData.reward_quantity} onChange={handleChange} /></label>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <OfferProductMultiSelect
              label="Buy Products"
              help="Products the customer must buy."
              products={products}
              selectedIds={formData.qualifying_product_ids}
              onChange={(ids) => setForm((prev) => ({ ...prev, qualifying_product_ids: ids }))}
            />
            <OfferProductMultiSelect
              label="Free Products"
              help="Products the customer gets free or at the configured reward discount."
              products={products}
              selectedIds={formData.reward_product_ids}
              onChange={(ids) => setForm((prev) => ({ ...prev, reward_product_ids: ids }))}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="label">Reward Discount Type<Select className="input" name="reward_discount_type" value={formData.reward_discount_type} onChange={handleChange}><option value="PERCENTAGE">Percentage</option><option value="RATE">Fixed Rate</option></Select></label>
            <label className="label">Reward Discount<input className="input" type="number" min="0" max={formData.reward_discount_type === "PERCENTAGE" ? 100 : undefined} step="any" name="reward_discount_value" value={formData.reward_discount_value} onChange={handleChange} /></label>
          </div>
          <label className="flex items-center gap-2"><input type="checkbox" checked={formData.repeatable} onChange={(e) => setForm((p) => ({ ...p, repeatable: e.target.checked }))} /> Repeatable</label>
          {formData.repeatable && <label className="label">Maximum Applications<input className="input" type="number" min="1" step="1" name="max_applications" value={formData.max_applications} onChange={handleChange} placeholder="Unlimited" /></label>}
        </div>
      )}

      {formData.promotion_type === "BILL_VALUE_DISCOUNT" && (
        <div className="space-y-3 rounded border p-3">
          <label className="label">Minimum Bill Amount<input className="input" type="number" min="0.01" name="minimum_bill_amount" value={formData.minimum_bill_amount} onChange={handleChange} /></label>
          <div className="grid grid-cols-2 gap-3">
            <label className="label">Discount Type<Select className="input" name="bill_discount_type" value={formData.bill_discount_type} onChange={handleChange}><option value="RATE">Fixed Amount</option><option value="PERCENTAGE">Percentage</option></Select></label>
            <label className="label">Discount Value<input className="input" type="number" min="0" name="bill_discount_value" value={formData.bill_discount_value} onChange={handleChange} /></label>
          </div>
          <label className="flex items-center gap-2"><input type="checkbox" checked={formData.repeatable} onChange={(e) => setForm((p) => ({ ...p, repeatable: e.target.checked }))} /> Repeatable</label>
          <label className="label">Maximum Applications<input className="input" type="number" min="1" name="max_applications" value={formData.max_applications} onChange={handleChange} placeholder="Unlimited" /></label>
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
