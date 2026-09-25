import { useEffect, useState } from "react";
import type { PageType } from "../../types/pageTypes";
import { summaryData } from "../../data/Billing/summaryData";
import { DiscountModal } from "../POS/DiscountModal";
import { AdditionalChargeModal } from "../POS/AdditionalChargeModal";
import { CirclePlus } from "lucide-react";
import { round2 } from "../../utils/taxCalculation";

// One row per active Tax Component aggregated across the transaction's
// line items (e.g. CGST 9% / SGST 9% under a GST 18% split tax). Driven
// entirely by Tax Master data via ProductTable's onTaxComponentsChange —
// no component name/rate is ever hardcoded here.
export interface TaxComponentBreakdownRow {
  component_name: string;
  amount: number;
}

interface SummaryProps {
  type?: PageType;
  subTotal?: number;
  /** Taxable value when it differs from Sub Total (Tax-on-Margin rows are
   *  taxed on their margin only). Omitted => Sub Total, as before. */
  taxableAmount?: number;
  taxAmount?: number;
  itemsTotal?: number; // subTotal + tax, from ProductTable, pre discount/adjustment
  taxMode?: "exclusive" | "inclusive" | string;
  // Optional — when provided and non-empty, the existing Tax figure gets a
  // component-wise breakdown (CGST/SGST/...) shown alongside it. Omitted or
  // empty leaves the row exactly as it renders today.
  taxComponents?: TaxComponentBreakdownRow[];
  discountAmount: number;
  onDiscountChange: (pct: number, amt: number) => void;
  adjustmentAmount: number;
  onAdjustmentChange: (amt: number) => void;
  onGrandTotalChange: (total: number) => void;
  // Optional, additive -- aggregate estimated Offer discount for the current
  // lines (sum of normal_rate - offer_rate across offer-priced lines, times
  // eligible qty). Undefined/0 renders byte-identical to before this prop
  // existed: no row appears and grandTotal math is unchanged. Passed only by
  // pages that have wired useOfferPreviews (currently Billing); ProductTable
  // itself is untouched, so this stays purely additive display/estimate --
  // the backend remains the sole source of truth for the actual invoice total.
  offerDiscountAmount?: number;
}

export default function SummaryCard({
  type = "billing",
  subTotal = 0,
  taxableAmount,
  taxAmount = 0,
  itemsTotal = 0,
  taxMode = "exclusive",
  taxComponents = [],
  discountAmount,
  onDiscountChange,
  adjustmentAmount,
  onAdjustmentChange,
  onGrandTotalChange,
  offerDiscountAmount = 0,
}: SummaryProps) {
  const baseData = summaryData[type];

  const [showDiscount, setShowDiscount] = useState(false);
  const [showAdjustment, setShowAdjustment] = useState(false);
  const [discountPct, setDiscountPct] = useState(0);

  if (!baseData) return null;

  // Offer Discount row: spliced in only when offerDiscountAmount > 0, right
  // after the Sub Total row (falls back to the front if a config has no
  // subTotal row). No page's static summaryData.ts config carries this row,
  // so any page that never passes offerDiscountAmount renders exactly as
  // before this feature existed.
  const showOfferRow = offerDiscountAmount > 0;
  const data = showOfferRow
    ? (() => {
        const rows = [...baseData.rows];
        const insertAt = rows.findIndex((r) => r.type === "subTotal");
        const offerRow = { label: "Offer Discount (Estimate)", type: "offerDiscount" as const };
        rows.splice(insertAt >= 0 ? insertAt + 1 : 0, 0, offerRow);
        return { ...baseData, rows };
      })()
    : baseData;

  const fmt = (n: number) => n.toFixed(2);

  // Sales Invoice / Sales Return: the payable is stored at currency
  // precision (backend money2, ROUND_HALF_UP) and payments must equal it
  // exactly -- round the same way here. Other documents keep 4dp.
  const toPayable = (v: number) =>
    type === "billing" || type === "sales_return" ? round2(v) : v;
  const grandTotal = toPayable(
    itemsTotal - discountAmount + adjustmentAmount - offerDiscountAmount,
  );

  useEffect(() => {
    onGrandTotalChange(grandTotal);
  }, [grandTotal, onGrandTotalChange]);

  const liveValue = (rowType: string): string => {
    switch (rowType) {
      case "subTotal":
        return fmt(subTotal);
      // ProductTable already reports `subTotal` net of tax in BOTH
      // exclusive and inclusive mode (see ProductTable.tsx's totals
      // effect: inclusive subtracts tax_amt from each row before
      // summing) -- so "the amount tax is calculated on" and "Sub
      // Total" are already the same figure today. No separate gross
      // value exists to invent a different one from.
      case "taxableAmount":
        return fmt(taxableAmount ?? subTotal);
      case "taxAmt":
        return fmt(taxAmount);
      case "discount":
        return fmt(discountAmount);
      case "offerDiscount":
        return fmt(offerDiscountAmount);
      case "adjustment":
        return fmt(adjustmentAmount);
      case "grandTotal":
        return fmt(grandTotal);
      default:
        return "0.00";
    }
  };

  const handleDiscountDone = (pct: number, amt: number) => {
    setDiscountPct(pct);
    onDiscountChange(pct, amt);
    onGrandTotalChange(toPayable(itemsTotal - amt + adjustmentAmount - offerDiscountAmount));
  };

  const handleAdjustmentDone = (charges: { amount: number; type: string }[]) => {
    const total = charges.reduce(
      (sum, c) =>
        sum + (c.type === "Credit" ? -c.amount : c.amount),
      0,
    );
    onAdjustmentChange(total);
    onGrandTotalChange(toPayable(itemsTotal - discountAmount + total - offerDiscountAmount));
  };

  return (
    <div className="bg-white rounded-xl overflow-hidden border border-gray-300">
      <div>
        {data.rows.map((row, index) => (
          <div
            key={index}
            className="grid grid-cols-2 border-b border-gray-200 min-h-[40px]"
          >
            {/* LEFT */}
            <div className="bg-[#eef3f8] px-5 flex items-center">
              {row.type === "tax" ? (
                <div className="flex items-center gap-2 w-full">
                  <span className="text-[#1b2b52] text-[15px]">
                    Tax ({taxMode === "inclusive" ? "Inc" : "Exc"})
                  </span>
                </div>
              ) : row.type === "adjustment" ? (
                <button
                  onClick={() => setShowAdjustment(true)}
                  className="flex items-center gap-3 text-[#1b2b52] text-[15px]"
                >
                  <CirclePlus size={22} strokeWidth={1.7} />
                  Adjustment Entry
                </button>
              ) : row.type === "discount" ? (
                <button
                  onClick={() => setShowDiscount(true)}
                  className="flex items-center gap-4 w-full"
                >
                  <div className="bg-[#0146AD] text-white rounded-lg w-[36px] h-7 flex items-center justify-center text-lg">
                    +
                  </div>
                  <span className="text-[#1b2b52] text-[15px]">
                    Discount: {fmt(discountPct)} %
                  </span>
                </button>
              ) : row.type === "grandTotal" ? (
                <span className="text-[17px] font-bold text-[#1b2b52]">
                  {row.label}
                </span>
              ) : (
                <span className="text-[#1b2b52] text-[16px]">{row.label}</span>
              )}
            </div>

            {/* RIGHT */}
            <div className="px-5 flex items-center justify-end">
              {row.type === "tax" ? (
                taxComponents.length > 0 ? (
                  <div className="w-full py-1 text-right">
                    {taxComponents.map((c, i) => (
                      <div
                        key={i}
                        className="flex justify-between gap-4 text-[13px] text-[#5b6b8c]"
                      >
                        <span>{c.component_name}</span>
                        <span>{fmt(c.amount)}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <select className="w-full border-none focus:outline-none text-gray-400 bg-transparent">
                    <option> </option>
                  </select>
                )
              ) : row.type === "grandTotal" ? (
                <span className="text-[16px] font-bold text-[#1b2b52]">
                  {fmt(grandTotal)}
                </span>
              ) : row.type === "taxAmt" && taxComponents.length > 0 ? (
                <div className="text-right">
                  <span
                    className={`text-[15px] ${row.className || "text-[#1b2b52]"}`}
                  >
                    {liveValue(row.type ?? "")}
                  </span>
                  {taxComponents.map((c, i) => (
                    <div key={i} className="flex justify-between gap-4 text-[12px] text-[#5b6b8c]">
                      <span>{c.component_name}</span>
                      <span>{fmt(c.amount)}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <span
                  className={`text-[15px] ${row.className || "text-[#1b2b52]"}`}
                >
                  {liveValue(row.type ?? "")}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      <DiscountModal
        open={showDiscount}
        onClose={() => setShowDiscount(false)}
        onDone={handleDiscountDone}
        subTotal={subTotal}
      />

      <AdditionalChargeModal
        open={showAdjustment}
        onClose={() => setShowAdjustment(false)}
        onDone={handleAdjustmentDone}
        typeOptions={["Debit", "Credit"]}
      />
    </div>
  );
}
