import { useEffect, useState } from "react";
import type { OfferPreview } from "../../../services/billing/offerResolutionService";
import CommonModal from "../../../components/POS/CommonModal";
import Select from "../../../components/common/Select";
import { formatMoney } from "../../../utils/currency";
import { currencyDecimals, moneyStep } from "../../../utils/money";

export default function CartItemEditModal({
  item,
  offerPreview,
  onClose,
  onDone,
}: {
  item: any | null;
  offerPreview?: OfferPreview;
  onClose: () => void;
  onDone: (item: any) => void;
}) {
  const [form, setForm] = useState({
    price: "0",
    qty: "1",
    unit: "Nos",
    discountPct: "0",
    discountAmount: "0.00",
    specification: "",
  });

  useEffect(() => {
    if (!item) return;
    const price = Number(item.price || item.rate || 0);
    const qty = Number(item.qty || 0);
    const discountPct = Number(item.discount_pct || 0);
    const amount = price * qty;

    setForm({
      price: String(price),
      qty: String(qty),
      unit: item.unit || "Nos",
      discountPct: String(discountPct),
      discountAmount: ((amount * discountPct) / 100).toFixed(currencyDecimals()),
      specification: item.specification || "",
    });
  }, [item]);

  const safePriceNum = Math.max(Number(form.price || 0) || 0, 0);
  const safeQtyNum = Math.max(Number(form.qty || 0) || 0, 0);
  const amount = safePriceNum * safeQtyNum;
  const itemName = item?.name || item?.product_name || "Item";
  // While an offer is on the line its price and discount come from the offer: what is typed here would not be used.
  const offerOn = Boolean(offerPreview?.applies);
  const priceLocked = offerOn || Boolean(offerPreview?.price_fixed);
  const lockedCls = "disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500";

  const recalcDiscountAmount = (priceVal: string, qtyVal: string, pctVal: string) => {
    const lineAmt = Math.max(Number(priceVal || 0) || 0, 0) * Math.max(Number(qtyVal || 0) || 0, 0);
    const pct = Math.min(Math.max(Number(pctVal || 0) || 0, 0), 100);
    return ((lineAmt * pct) / 100).toFixed(currencyDecimals());
  };

  const updateDiscountPct = (value: string) => {
    if (value === "") {
      setForm((prev) => ({ ...prev, discountPct: "", discountAmount: (0).toFixed(currencyDecimals()) }));
      return;
    }
    const raw = Number(value);
    if (Number.isNaN(raw)) return;
    const pct = Math.min(Math.max(raw, 0), 100);
    setForm((prev) => ({
      ...prev,
      discountPct: raw !== pct ? String(pct) : value,
      discountAmount: ((amount * pct) / 100).toFixed(currencyDecimals()),
    }));
  };

  const updateDiscountAmount = (value: string) => {
    if (value === "") {
      setForm((prev) => ({ ...prev, discountAmount: "", discountPct: "0" }));
      return;
    }
    const raw = Number(value);
    if (Number.isNaN(raw)) return;
    const clampedAmt = Math.min(Math.max(raw, 0), amount);
    const pct = amount > 0 ? (clampedAmt / amount) * 100 : 0;
    setForm((prev) => ({
      ...prev,
      discountAmount: raw !== clampedAmt ? clampedAmt.toFixed(currencyDecimals()) : value,
      discountPct: pct.toFixed(2),
    }));
  };

  const handleDone = () => {
    if (!item) return;
    const editedPrice = Math.max(Number(form.price || 0) || 0, 0);
    const editedQty = Math.max(Number(form.qty || 0) || 0, 0);
    const editedPct = Math.min(Math.max(Number(form.discountPct || 0) || 0, 0), 100);

    onDone({
      ...item,
      price: editedPrice,
      rate: editedPrice,
      qty: editedQty,
      unit: form.unit || "Nos",
      discount_pct: editedPct,
      specification: form.specification,
    });
  };

  const fieldCls =
    "h-9 w-full rounded-md border border-slate-300 px-3 text-sm text-[#081b3f] outline-none focus:border-[#0146AD] focus:ring-1 focus:ring-[#0146AD]";
  const labelCls = "text-xs font-semibold text-[#081b3f]";

  return (
    <CommonModal
      open={Boolean(item)}
      onClose={onClose}
      title="Edit"
      width="max-w-md"
    >
      <div className="space-y-3">
        <div className="rounded-md bg-slate-50 px-3 py-2 text-sm">
          <p className="font-semibold text-[#081b3f]">{itemName}</p>
          {item?.batch_no ? (
            <p className="mt-0.5 text-xs text-slate-500">
              Batch:{" "}
              <span className="font-medium text-[#0146AD]">
                {item.batch_no}
              </span>
              {item?.expiry_date ? ` · Expiry: ${item.expiry_date}` : ""}
            </p>
          ) : (
            <p className="mt-0.5 text-xs text-slate-400">
              No batch (not batch-tracked)
            </p>
          )}
        </div>

        {offerPreview?.applies ? (
          <div className="rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
            <p className="font-semibold">
              Offer: {offerPreview.campaign_name || item?.bundle_name || "Campaign"} — Normal {formatMoney(offerPreview.normal_rate)} to Rate {offerPreview.offer_rate ?? "-"}
              {offerPreview.offer_percent != null ? ` (${offerPreview.offer_percent}% off)` : ""}
            </p>
            {offerPreview.offer_rate != null && (
              <p className="mt-0.5">
                Discount: {formatMoney(offerPreview.normal_rate - offerPreview.offer_rate)}/unit
              </p>
            )}
            {offerPreview.normal_qty > 0 ? (
              <p className="mt-0.5">
                Partial: {offerPreview.eligible_qty} qty at offer rate, {offerPreview.normal_qty} qty at normal rate
                (cap reached).
              </p>
            ) : (
              <p className="mt-0.5">Eligible qty: {offerPreview.eligible_qty}</p>
            )}
          </div>
        ) : offerPreview && offerPreview.reason === "limit_exhausted" ? (
          <div className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            Offer cap already used for this customer. Normal rate applies.
          </div>
        ) : null}

        {offerOn ? (
          <p className="text-xs text-slate-600">
            The price and discount come from the offer. Remove the offer to change them.
            {Number(form.discountPct || 0) > 0
              ? ` Your ${Number(form.discountPct)}% discount is not used while the offer is on.` : ""}
          </p>
        ) : offerPreview?.price_fixed ? (
          <p className="text-xs text-slate-600">
            This product has an offer, so it is sold at its normal price. Remove the offer to change the price.
          </p>
        ) : null}

        <label className="block space-y-2">
          <span className={labelCls}>Rate (Exc Rate)</span>
          <input
            type="number"
            min="0"
            step={moneyStep()}
            value={priceLocked && offerPreview?.normal_rate != null ? String(offerPreview.normal_rate) : form.price}
            disabled={priceLocked}
            onChange={(event) => {
              const raw = event.target.value;
              const nextPrice = raw !== "" && Number(raw) < 0 ? "0" : raw;
              setForm((prev) => ({
                ...prev,
                price: nextPrice,
                discountAmount: recalcDiscountAmount(nextPrice, prev.qty, prev.discountPct),
              }));
            }}
            className={`${fieldCls} ${lockedCls}`}
          />
        </label>

        <div className="grid grid-cols-2 gap-4">
          <label className="block space-y-2">
            <span className={labelCls}>Quantity</span>
            <input
              type="number"
              min="0"
              step="0.01"
              value={form.qty}
              onChange={(event) => {
                const raw = event.target.value;
                const nextQty = raw !== "" && Number(raw) < 0 ? "0" : raw;
                setForm((prev) => ({
                  ...prev,
                  qty: nextQty,
                  discountAmount: recalcDiscountAmount(prev.price, nextQty, prev.discountPct),
                }));
              }}
              className={fieldCls}
            />
          </label>

          <label className="block space-y-2">
            <span className={labelCls}>Unit</span>
            <Select
              value={form.unit}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, unit: event.target.value }))
              }
              className={fieldCls}
            >
              {[form.unit, "Nos", "Pcs", "Kg", "Ltr", "Cm", "Sq.Cm"]
                .filter(Boolean)
                .filter((unit, index, units) => units.indexOf(unit) === index)
                .map((unit) => (
                  <option key={unit} value={unit}>
                    {unit}
                  </option>
                ))}
            </Select>
          </label>
        </div>

        <label className="block space-y-2">
          <span className={labelCls}>Discount Percentage</span>
          <input
            type="number"
            min="0"
            step="0.01"
            value={form.discountPct}
            disabled={offerOn}
            onChange={(event) => updateDiscountPct(event.target.value)}
            className={`${fieldCls} ${lockedCls}`}
          />
        </label>

        <label className="block space-y-2">
          <span className={labelCls}>Discount Amount</span>
          <input
            type="number"
            min="0"
            step={moneyStep()}
            value={form.discountAmount}
            disabled={offerOn}
            onChange={(event) => updateDiscountAmount(event.target.value)}
            className={`${fieldCls} ${lockedCls}`}
          />
        </label>

        <label className="block space-y-2">
          <span className={labelCls}>Specification</span>
          <textarea
            value={form.specification}
            onChange={(event) =>
              setForm((prev) => ({
                ...prev,
                specification: event.target.value,
              }))
            }
            placeholder="Specification"
            className={`${fieldCls} min-h-14 resize-none py-2`}
          />
        </label>
      </div>

      <div className="-mx-5 -mb-5 mt-4 flex justify-end gap-3 border-t border-slate-200 bg-slate-50 px-5 py-3">
        <button
          type="button"
          onClick={onClose}
          className="h-9 rounded-md bg-red-500 px-5 text-sm font-bold text-white transition hover:bg-red-600"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleDone}
          className="h-9 rounded-md bg-[#0146AD] px-7 text-sm font-bold text-white transition hover:bg-[#003f98]"
        >
          Done
        </button>
      </div>
    </CommonModal>
  );
}
