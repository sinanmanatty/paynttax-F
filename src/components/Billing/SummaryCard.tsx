import { useEffect, useRef, useState, type ReactNode } from "react";
import type { PageType } from "../../types/pageTypes";
import { summaryData } from "../../data/Billing/summaryData";
import { DiscountModal } from "../POS/DiscountModal";
import { AdditionalChargeModal, type ChargeEntry } from "../POS/AdditionalChargeModal";
import { CirclePlus } from "lucide-react";
import { roundMoney } from "../../utils/money";
import { roundOffFor, type RoundingMode } from "../../hooks/useTotalRoundingStep";
import Select from "../common/Select";
import {
  printTaxableAmountLabel,
  printTaxAmountLabel,
} from "../../utils/taxLabels";
import { formatMoney } from "../../utils/currency";
import { allocateComponentDisplay } from "./taxComponentPreview";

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
  // Tenant/document country -- drives India (GST)/UAE (VAT)/generic
  // (Tax) terminology on the Taxable Amount and Tax Amount rows via
  // utils/taxLabels.ts, same convention as ProductTable's own `country`
  // prop. Omitted (undefined) renders the old static English labels
  // byte-identical to before -- getTaxProfile(undefined) already
  // resolves to the generic profile, so Purchase-side callers that
  // never pass this see no change.
  country?: string | null;
  // Single shared tax rate across all active taxable rows, from
  // ProductTable's onTaxRateChange -- number when one reliable rate
  // applies, "multiple" when 2+ distinct rates are present (never
  // collapsed to one), null/undefined when not wired or no tax yet.
  taxRate?: number | "multiple" | null;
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
  offerDiscountIncludedInItems?: boolean;
  // Company Round Off step (0 / undefined = off). When > 0 the Round Off (adjustment) is prefilled so the
  // total lands on a multiple of the step; a manually entered adjustment is never overwritten.
  roundingStep?: number;
  // Direction of that Round Off (sales only; purchase pages leave it at nearest).
  roundingMode?: RoundingMode;
  // Reverse charge purchase/return: tax is self-assessed, so the payable excludes it.
  reverseCharge?: boolean;
  // Purchase landed cost (freight on the same supplier bill). Optional and display only: when
  // `onLandedCostClick` is given a "Landed cost" row follows Adjustment Entry and Grand Total shows the amount
  // added; the page adds the same amount to the payable itself. Omitted => nothing changes anywhere else.
  landedCostAmount?: number;
  onLandedCostClick?: () => void;
  // The charge editor, shown inside the box under the Landed cost row. It stays mounted in one place whether
  // or not the row is there, so it can report availability and keep its preview.
  landedCostPanel?: ReactNode;
  // Purchase Adjustment Entry ledger lines. When `onAdjustmentLinesChange` is given, the Adjustment Entry box
  // needs a ledger on every line, offers only expense / income ledgers, shows the saved lines when it opens and
  // reports them here (the server posts each line to its own ledger). Omitted => unchanged (Sales, other pages).
  adjustmentLines?: AdjustmentLine[];
  onAdjustmentLinesChange?: (lines: AdjustmentLine[]) => void;
}

export interface AdjustmentLine {
  ledger_id: number;
  ledger_name: string;
  side: "DEBIT" | "CREDIT";
  amount: number;
}

const ROUNDED_PAYABLE = new Set([
  "billing", "sales_return", "service_invoice", "purchase", "purchase_return", "purchase_order",
]);

export default function SummaryCard({
  type = "billing",
  subTotal = 0,
  taxableAmount,
  taxAmount = 0,
  itemsTotal = 0,
  taxMode = "exclusive",
  taxComponents = [],
  country,
  taxRate,
  discountAmount,
  onDiscountChange,
  adjustmentAmount,
  onAdjustmentChange,
  onGrandTotalChange,
  offerDiscountAmount = 0,
  offerDiscountIncludedInItems = false,
  roundingStep = 0,
  roundingMode = "nearest",
  reverseCharge = false,
  landedCostAmount = 0,
  onLandedCostClick,
  landedCostPanel,
  adjustmentLines,
  onAdjustmentLinesChange,
}: SummaryProps) {
  const baseData = summaryData[type];

  const [showDiscount, setShowDiscount] = useState(false);
  const [showAdjustment, setShowAdjustment] = useState(false);
  const [discountPct, setDiscountPct] = useState(0);
  const lastAutoRoundOff = useRef(0);
  // Set once the user commits an adjustment by hand (even 0) so auto round-off never overrides it.
  const manualAdjustment = useRef(false);

  // Auto Round Off: only while the adjustment is empty or still our own last automatic value.
  useEffect(() => {
    if (!itemsTotal) manualAdjustment.current = false; // form cleared: auto round-off active again
    if (!roundingStep || roundingStep <= 0) return;
    if (manualAdjustment.current) return;
    const base = itemsTotal - (reverseCharge ? taxAmount : 0) - discountAmount - (offerDiscountIncludedInItems ? 0 : offerDiscountAmount);
    const next = roundOffFor(base, roundingStep, roundingMode);
    const mayAuto = adjustmentAmount === 0 || adjustmentAmount === lastAutoRoundOff.current;
    if (mayAuto && next !== adjustmentAmount) {
      lastAutoRoundOff.current = next;
      onAdjustmentChange(next);
    }
  }, [roundingStep, roundingMode, reverseCharge, taxAmount, itemsTotal, discountAmount, offerDiscountAmount, offerDiscountIncludedInItems, adjustmentAmount, onAdjustmentChange]);

  if (!baseData) return null;

  // Offer Discount row: spliced in only when offerDiscountAmount > 0, right
  // after the Sub Total row (falls back to the front if a config has no
  // subTotal row). No page's static summaryData.ts config carries this row,
  // so any page that never passes offerDiscountAmount renders exactly as
  // before this feature existed.
  const showOfferRow = offerDiscountAmount > 0;
  const offerAdjustment = offerDiscountIncludedInItems ? 0 : offerDiscountAmount;
  const data = showOfferRow
    ? (() => {
        const rows = [...baseData.rows];
        const insertAt = rows.findIndex((r) => r.type === "subTotal");
        const offerRow = { label: "Offer Discount", type: "offerDiscount" as const };
        rows.splice(insertAt >= 0 ? insertAt + 1 : 0, 0, offerRow);
        return { ...baseData, rows };
      })()
    : baseData;

  const withLanded = onLandedCostClick
    ? (() => {
        const rows = [...data.rows];
        const at = rows.findIndex((r) => r.type === "adjustment");
        if (at < 0) return data;
        rows.splice(at + 1, 0, { label: "Landed cost", type: "landedCost" as const });
        return { ...data, rows };
      })()
    : data;

  const fmt = (n: number) => formatMoney(n);

  // Sales and purchase documents that move money store the payable at currency
  // precision (backend round_money, ROUND_HALF_UP) and payments must equal it
  // exactly -- round the same way here. Quotation, sales order, delivery note
  // and proforma keep 4dp.
  const toPayable = (v: number) => (ROUNDED_PAYABLE.has(type) ? roundMoney(v) : v);
  const rcmTax = reverseCharge ? taxAmount : 0;
  const grandTotal = toPayable(
    itemsTotal - rcmTax - discountAmount + adjustmentAmount - offerAdjustment,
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
      case "landedCost":
        return fmt(landedCostAmount);
      case "grandTotal":
        return fmt(grandTotal + (onLandedCostClick ? landedCostAmount : 0));
      default:
        return fmt(0);
    }
  };

  // Country-aware label for a row, with the real single tax rate
  // appended to the Tax Amount row when exactly one applies (e.g.
  // "GST Amount (18%)") -- never shown for "multiple"/null/undefined.
  const resolveLabel = (row: { label: string; type?: string }): string => {
    // Only override when a caller actually wires `country` -- leaves
    // every Purchase-side page (which never passes this prop) on the
    // old static row.label, byte-identical to before this change.
    if (country === undefined) return row.label;
    if (row.type === "taxableAmount") return printTaxableAmountLabel(country);
    if (row.type === "taxAmt") {
      const base = printTaxAmountLabel(country);
      return typeof taxRate === "number"
        ? `${base} (${taxRate % 1 === 0 ? taxRate : taxRate.toFixed(2)}%)`
        : base;
    }
    return row.label;
  };

  const shownComponents = allocateComponentDisplay(taxComponents);

  const handleDiscountDone = (pct: number, amt: number) => {
    setDiscountPct(pct);
    onDiscountChange(pct, amt);
    onGrandTotalChange(toPayable(itemsTotal - rcmTax - amt + adjustmentAmount - offerAdjustment));
  };

  const handleAdjustmentDone = (charges: ChargeEntry[]) => {
    const total = charges.reduce(
      (sum, c) =>
        sum + (c.type === "Credit" ? -c.amount : c.amount),
      0,
    );
    manualAdjustment.current = true;
    onAdjustmentLinesChange?.(
      charges
        .filter((c) => c.ledger_id)
        .map((c) => ({
          ledger_id: Number(c.ledger_id),
          ledger_name: c.ledger,
          side: c.type === "Credit" ? "CREDIT" : "DEBIT",
          amount: c.amount,
        })),
    );
    onAdjustmentChange(total);
    onGrandTotalChange(toPayable(itemsTotal - rcmTax - discountAmount + total - offerAdjustment));
  };

  const rowNodes = withLanded.rows.map((row, index) => (
          <div
            key={row.type ?? index}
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
              ) : row.type === "landedCost" ? (
                <button
                  onClick={onLandedCostClick}
                  className="flex items-center gap-3 text-[#1b2b52] text-[15px]"
                >
                  <CirclePlus size={22} strokeWidth={1.7} />
                  Landed cost (freight)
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
                <span className="text-[#1b2b52] text-[16px]">{resolveLabel(row)}</span>
              )}
            </div>

            {/* RIGHT */}
            <div className="px-5 flex items-center justify-end">
              {row.type === "tax" ? (
                taxComponents.length > 0 ? (
                  <div className="w-full py-1 text-right">
                    {shownComponents.map((c, i) => (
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
                  <Select className="w-full border-none focus:outline-none text-gray-400 bg-transparent">
                    <option> </option>
                  </Select>
                )
              ) : row.type === "grandTotal" ? (
                <span className="text-[16px] font-bold text-[#1b2b52]">
                  {fmt(grandTotal + (onLandedCostClick ? landedCostAmount : 0))}
                </span>
              ) : row.type === "taxAmt" && taxComponents.length > 0 ? (
                <div className="text-right">
                  <span
                    className={`text-[15px] ${row.className || "text-[#1b2b52]"}`}
                  >
                    {liveValue(row.type ?? "")}
                  </span>
                  {shownComponents.map((c, i) => (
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
  ));
  if (landedCostPanel) {
    const rows = withLanded.rows;
    const landedAt = rows.findIndex((r) => r.type === "landedCost");
    const at = landedAt >= 0 ? landedAt : rows.findIndex((r) => r.type === "adjustment");
    rowNodes.splice(at < 0 ? rows.length : at + 1, 0, <div key="landed-panel">{landedCostPanel}</div>);
  }

  return (
    <div className="bg-white rounded-xl overflow-hidden border border-gray-300">
      <div>{rowNodes}</div>
      {reverseCharge && taxAmount > 0 && (
        <p role="note" className="border-t border-gray-200 px-4 py-2 text-xs text-amber-800 bg-amber-50">
          Reverse charge: tax {fmt(taxAmount)} is not paid to the supplier. It is booked as input tax and
          reverse charge payable.
        </p>
      )}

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
        {...(onAdjustmentLinesChange
          ? {
              initialCharges: (adjustmentLines ?? []).map((l, i) => ({
                id: i + 1,
                ledger: l.ledger_name,
                ledger_id: l.ledger_id,
                type: l.side === "CREDIT" ? "Credit" : "Debit",
                amount: l.amount,
              })),
              requireLedger: true,
              ledgerPurpose: "purchase_adjustment",
            }
          : {})}
      />
    </div>
  );
}
