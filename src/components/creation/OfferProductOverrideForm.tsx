import { useEffect, useState } from "react";
import ProductSearchInput from "../common/ProductSearchInput";
import type { OfferCampaign, OfferCampaignProduct } from "../../types/creationTable";
import { numberLocale } from "../../utils/currency";
import { moneyDigits, moneyStep } from "../../utils/money";

interface OfferProductOverrideFormProps {
  mode?: "create" | "edit";
  /** The resolved product row being edited (from get_campaign_products --
   * see OfferCampaignDetailsPage.tsx). Undefined/null in create mode,
   * where the product is picked here instead. */
  initialData?: OfferCampaignProduct | null;
  campaign: OfferCampaign | null;
  setFormData?: (data: any) => void;
  onValidityChange?: (valid: boolean) => void;
}

// Two-way % <-> rate calculator -- mirrors
// services/billing/offerResolutionService.py::_rate_from_percent /
// _percent_from_rate EXACTLY (same formula, 4dp round-half-up), per the
// frozen design spec's instruction not to invent a separate convention.
// The backend uses Decimal for exactness; this is a floating-point
// approximation good enough for live UI feedback -- the backend
// re-derives and validates the authoritative value on save regardless
// (repository/creations/offerRepository.py::_validate_discount).
const round4 = (n: number) => Math.round((n + Number.EPSILON) * 10000) / 10000;
const rateFromPercent = (normalRate: number, percent: number) =>
  round4(normalRate * (1 - percent / 100));
const percentFromRate = (normalRate: number, rate: number) =>
  normalRate > 0 ? round4((1 - rate / normalRate) * 100) : 0;

export default function OfferProductOverrideForm({
  mode = "create",
  initialData,
  campaign,
  setFormData,
  onValidityChange,
}: OfferProductOverrideFormProps) {
  const [productId, setProductId] = useState<number | null>(null);
  const [productName, setProductName] = useState("");
  const [normalRate, setNormalRate] = useState(0);
  const [offerRate, setOfferRate] = useState("0");
  const [offerPercent, setOfferPercent] = useState("0");
  const [maxQty, setMaxQty] = useState("");
  // Whichever field the user last edited is the one submitted as
  // discount_type/discount_value (PERCENTAGE or RATE) -- the other is
  // always just the derived display value, same single-source-of-truth
  // convention the backend itself uses (an OfferCampaignItem stores only
  // ONE of the two as authoritative).
  const [lastEdited, setLastEdited] = useState<"percent" | "rate">("percent");

  useEffect(() => {
    if (mode === "edit" && initialData) {
      setProductId(initialData.product_id);
      setProductName(initialData.product_name);
      setNormalRate(Number(initialData.normal_rate) || 0);
      setOfferRate(String(initialData.offer_rate ?? 0));
      setOfferPercent(String(initialData.offer_percent ?? 0));
      setMaxQty(
        initialData.max_qty_per_customer == null ? "" : String(initialData.max_qty_per_customer),
      );
      setLastEdited("percent");
      return;
    }
    // create mode -- blank slate, product picked below. Pre-fill the
    // discount fields from the campaign's own default so the form isn't
    // just zeros (still fully editable before saving).
    setProductId(null);
    setProductName("");
    setNormalRate(0);
    setOfferPercent(
      campaign?.default_discount_type === "PERCENTAGE"
        ? String(campaign.default_discount_value ?? 0)
        : "0",
    );
    setOfferRate("0");
    setMaxQty(
      campaign?.default_max_qty_per_customer == null
        ? ""
        : String(campaign.default_max_qty_per_customer),
    );
    setLastEdited("percent");
  }, [mode, initialData, campaign]);

  const handleSelectProduct = (product: any) => {
    const rate = Number(product.selling_price_exc_tax) || 0;
    setProductId(product.id);
    setProductName(product.name ?? product.product_name ?? "");
    setNormalRate(rate);
    // Re-derive from whichever side was already authoritative so picking
    // a product doesn't silently discard a percent the user already typed.
    if (lastEdited === "percent") {
      setOfferRate(String(rateFromPercent(rate, Number(offerPercent) || 0)));
    } else {
      setOfferPercent(String(percentFromRate(rate, Number(offerRate) || 0)));
    }
  };

  const handlePercentChange = (value: string) => {
    setOfferPercent(value);
    setLastEdited("percent");
    const pct = Number(value) || 0;
    setOfferRate(String(rateFromPercent(normalRate, pct)));
  };

  const handleRateChange = (value: string) => {
    setOfferRate(value);
    setLastEdited("rate");
    const rate = Number(value) || 0;
    setOfferPercent(String(percentFromRate(normalRate, rate)));
  };

  // ── Validation ────────────────────────────────────────────────────────
  const productMissing = !productId;
  const percentNum = Number(offerPercent);
  const rateNum = Number(offerRate);
  const percentInvalid =
    lastEdited === "percent" && (Number.isNaN(percentNum) || percentNum < 0 || percentNum > 100);
  const rateInvalid =
    lastEdited === "rate" &&
    (Number.isNaN(rateNum) || rateNum < 0 || (normalRate > 0 && rateNum > normalRate));
  const maxQtyInvalid = maxQty !== "" && (Number.isNaN(Number(maxQty)) || Number(maxQty) <= 0);

  const isValid = !productMissing && !percentInvalid && !rateInvalid && !maxQtyInvalid;

  useEffect(() => {
    onValidityChange?.(isValid);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isValid]);

  useEffect(() => {
    setFormData?.({
      product_id: productId,
      discount_type: lastEdited === "percent" ? "PERCENTAGE" : "RATE",
      discount_value: lastEdited === "percent" ? percentNum || 0 : rateNum || 0,
      max_qty_per_customer: maxQty === "" ? null : Number(maxQty),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId, lastEdited, offerPercent, offerRate, maxQty, setFormData]);

  return (
    <div className="space-y-4 text-sm">
      <div>
        <label className="label">Product *</label>
        {mode === "edit" ? (
          <div className="rounded border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600">
            {productName}
            <span className="ml-2 text-xs text-slate-400">(cannot be changed)</span>
          </div>
        ) : (
          <div className={`rounded border ${productMissing ? "border-red-300" : "border-gray-200"}`}>
            <ProductSearchInput value={productName} onSelect={handleSelectProduct} />
          </div>
        )}
      </div>

      <div className="rounded-md bg-slate-50 px-3 py-2 text-sm">
        <p className="flex justify-between text-slate-600">
          <span>Normal Rate</span>
          <span className="font-semibold text-[#081b3f]">
            {normalRate.toLocaleString(numberLocale(), moneyDigits())}
          </span>
        </p>
      </div>

      <div className="flex gap-4">
        <div className="w-1/2">
          <label className="label">Offer %</label>
          <input
            className={`input ${percentInvalid ? "border-red-300" : ""}`}
            type="number"
            step="0.01"
            min="0"
            max="100"
            value={offerPercent}
            onChange={(e) => handlePercentChange(e.target.value)}
          />
        </div>
        <div className="w-1/2">
          <label className="label">Offer Rate</label>
          <input
            className={`input ${rateInvalid ? "border-red-300" : ""}`}
            type="number"
            step={moneyStep()}
            min="0"
            value={offerRate}
            onChange={(e) => handleRateChange(e.target.value)}
          />
        </div>
      </div>
      {rateInvalid && (
        <p className="text-xs text-red-600">
          Offer rate cannot exceed the normal rate ({normalRate.toLocaleString(numberLocale(), moneyDigits())}).
        </p>
      )}

      <div>
        <label className="label">Maximum Quantity per Customer</label>
        <input
          className={`input ${maxQtyInvalid ? "border-red-300" : ""}`}
          type="number"
          step="0.01"
          min="0"
          value={maxQty}
          onChange={(e) => setMaxQty(e.target.value)}
          placeholder="Leave blank for unlimited"
        />
        {maxQtyInvalid && (
          <p className="mt-1 text-xs text-red-600">
            Must be greater than zero, or left blank for unlimited.
          </p>
        )}
      </div>
    </div>
  );
}
