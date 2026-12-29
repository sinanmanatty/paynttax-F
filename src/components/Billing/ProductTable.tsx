import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import type { ReactNode } from "react";
import { Trash2, FileText, Layers, Hash, X,
  Bold as BoldIcon, Italic as ItalicIcon,
  Underline as UnderlineIcon, Strikethrough as StrikeIcon,
  List as ListIcon, ListOrdered as ListOrderedIcon,
  AlignLeft as AlignLeftIcon, AlignCenter as AlignCenterIcon, AlignRight as AlignRightIcon,
} from "lucide-react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TiptapUnderline from "@tiptap/extension-underline";
import TextAlign from "@tiptap/extension-text-align";
import type { PageType } from "../../types/pageTypes";
import ProductSearchInput, {
  ensureSharedProducts,
  findProductByBarcode,
  findProductById,
} from "../common/ProductSearchInput";
import { useBarcodeScanner } from "../../hooks/useBarcodeScanner";
import UnitSelect from "../common/UnitSelect";
import { useUnits } from "../common/useUnits";
import type { PurchaseOrderItemCreate } from "../../services/inventory/purchaseOrderService";
import { getAllTaxes } from "../../services/creations/taxService";
import { getPurchaseProductUnits } from "../../services/inventory/purchaseService";
import { getSalesStockAvailability, getStockReport } from "../../services/inventory/StockService";
// @ts-expect-error Existing UOM service is JavaScript; response is narrowed below.
import { getProductUnits } from "../../services/creations/productUomService";
import { getAllTaxComponents } from "../../services/creations/taxComponentService";
import { getResponseList } from "../../utils/apiResponse";
import {
  allocateHeaderDiscount,
  calcSalesInvoiceLines,
  calcSalesInvoiceTotals,
  calcSalesTaxLine,
  headerDiscountBase,
  previewMarginCostBasis,
  round4,
} from "../../utils/taxCalculation";
import { getTaxProfile } from "../../utils/taxLabels";
import { splitComponents } from "./taxComponentPreview";
import BatchPickerModal from "./BatchPickerModal";
import BatchSelectionModal from "./BatchSelectionModal";
import NewBatchModal from "./NewBatchModal";
import NewInventoryUnitsModal, { type InventoryUnitLine } from "./NewInventoryUnitsModal";
import SelectInventoryUnitsModal from "./SelectInventoryUnitsModal";
import type { Batch } from "../../services/inventory/batchService";
import { getBatchByBarcode, resolveBatchForSale } from "../../services/inventory/batchService";
import { getBundleByBarcode } from "../../services/inventory/bundleService";
import { getStockLocationPreference } from "../../services/creations/stockLocationService";
import { changeComboQuantity, comboEndedMessage, comboExtraMessage, comboKey, prepareBundleComponents } from "../../services/inventory/bundleCart";
import { resolveBatchPrice } from "../../utils/batchPricing";
import { isUnmappedTaxLine } from "../../utils/purchaseOrderTaxMapping";
import { backdropDismiss } from "../../utils/backdropDismiss";
import { useAuthStore } from "../../store/authStore";
import { canWrite } from "../../utils/permissionAliases";
import { enteredRate, offerPreviewKey } from "../../services/billing/promotionSelection";
import type { CartPromotionPreview } from "../../services/billing/offerResolutionService";
import { BillingRewardRow, type RewardPreviewDisplay } from "./PromotionRewardPreview";
import ProductOfferIndicator from "./ProductOfferIndicator";
import { offersForProduct } from "./productOfferMatches";
import { SalesReturnQuantityInfo } from "./salesReturnQuantities";
import { clampReturnQuantity } from "../../services/billing/salesReturnQuantities";
import type { InvoiceOut } from "../../services/billing/invoiceService";
import { historicalInvoiceRows } from "../../pages/billing/invoiceEditSafety";
import HistoricalInvoiceRows from "./HistoricalInvoiceRows";
import { previewSourceReturn, type SourceLine } from "../../utils/purchaseReturnSourcePreview";
import { formatMoney } from "../../utils/currency";
import { currencyDecimals } from "../../utils/money";

// Batches originate on the purchase side — only these document types get
// the "Create New Batch" option; everywhere else (sales side) can only
// pick from batches that already exist.
const PURCHASE_SIDE_TYPES = new Set([
  "purchase",
  "purchase_return",
  "purchase_order",
  "debit_note",
]);

// ─── Column config ────────────────────────────────────────────────────────────

type ColDef = {
  key: string;
  label: string;
  width?: string;
  readOnly?: boolean;
  inputType?: "text" | "number" | "select" | "product";
  isAction?: boolean;
  isSelect?: boolean; // checkbox column (preset-items mode only)
};

const standardCols: ColDef[] = [
  {
    key: "code",
    label: "Code Or Item Name",
    width: "w-56",
    inputType: "product",
  },
  { key: "qty", label: "Qty", width: "w-16", inputType: "number" },
  { key: "unit", label: "Unit", width: "w-24", inputType: "select" },
  { key: "rate", label: "Rate", width: "w-20", inputType: "number" },
  { key: "amount", label: "Amount", width: "w-20", readOnly: true },
  { key: "dis_pct", label: "Dis %", width: "w-16", inputType: "number" },
  { key: "dis_amt", label: "Dis Amt", width: "w-20", readOnly: true },
  { key: "tax_pct", label: "Tax %", width: "w-16", inputType: "number" },
  { key: "tax_amt", label: "Tax Amt", width: "w-24", readOnly: true },
  { key: "total", label: "Total", width: "w-24", readOnly: true },
  { key: "_action", label: "", width: "w-14", isAction: true },
];

const serviceCols: ColDef[] = [
  {
    key: "code",
    label: "Code or Item Name",
    width: "w-64",
    inputType: "product",
  },
  { key: "scope", label: "Scope Of Service", width: "w-64", inputType: "text" },
  { key: "qty", label: "Qty", width: "w-16", inputType: "number" },
  { key: "rate", label: "Rate", width: "w-24", inputType: "number" },
  { key: "dis_pct", label: "Dis %", width: "w-16", inputType: "number" },
  { key: "dis_amt", label: "Dis Amt", width: "w-20", readOnly: true },
  { key: "tax_pct", label: "Tax %", width: "w-16", inputType: "number" },
  { key: "tax_amt", label: "Tax Amt", width: "w-24", readOnly: true },
  { key: "total", label: "Total", width: "w-24", readOnly: true },
  { key: "_action", label: "", width: "w-14", isAction: true },
];

// No-discount column set — matches the KOTItem model exactly (kitchen tickets
// don't discount food, so there's no Dis % / Dis Amt column here).
const kotCols: ColDef[] = [
  {
    key: "code",
    label: "Code Or Item Name",
    width: "w-56",
    inputType: "product",
  },
  { key: "qty", label: "Qty", width: "w-16", inputType: "number" },
  { key: "unit", label: "Unit", width: "w-24", inputType: "select" },
  { key: "rate", label: "Rate", width: "w-20", inputType: "number" },
  { key: "amount", label: "Amount", width: "w-20", readOnly: true },
  { key: "tax_pct", label: "Tax %", width: "w-16", inputType: "number" },
  { key: "tax_amt", label: "Tax Amt", width: "w-24", readOnly: true },
  { key: "total", label: "Total", width: "w-24", readOnly: true },
  { key: "_action", label: "", width: "w-14", isAction: true },
];

// Same column shape, but with a leading checkbox column instead of trailing delete —
// used for purchase_return preset-items mode.
const presetCols: ColDef[] = [
  { key: "_select", label: "", width: "w-8", isSelect: true },
  {
    key: "code",
    label: "Code Or Item Name",
    width: "w-56",
    inputType: "product",
  },
  { key: "qty", label: "Qty", width: "w-16", inputType: "number" },
  { key: "unit", label: "Unit", width: "w-24", inputType: "select" },
  { key: "rate", label: "Rate", width: "w-20", inputType: "number" },
  { key: "amount", label: "Amount", width: "w-20", readOnly: true },
  { key: "dis_pct", label: "Dis %", width: "w-16", inputType: "number" },
  { key: "dis_amt", label: "Dis Amt", width: "w-20", readOnly: true },
  { key: "tax_pct", label: "Tax %", width: "w-16", inputType: "number" },
  { key: "tax_amt", label: "Tax Amt", width: "w-24", readOnly: true },
  { key: "total", label: "Total", width: "w-24", readOnly: true },
];

const columnConfig: Record<string, ColDef[]> = {
  billing: standardCols,
  service_invoice: serviceCols,
  purchase_order: standardCols,
  purchase: standardCols,
  purchase_return: standardCols,
  quotation: standardCols,
  sales_order: standardCols,
  sales_return: standardCols,
  delivery_note: standardCols,
  proforma_invoice: standardCols,
  kot: kotCols,

  credit_note: [
    { key: "total_qty", label: "Total Qty", width: "w-20", readOnly: true },
    { key: "code", label: "Description", width: "w-44", inputType: "product" },
    { key: "qty", label: "Qty", width: "w-16", inputType: "number" },
    { key: "unit", label: "Unit", width: "w-20", inputType: "select" },
    { key: "prev_rate", label: "Prev. Rate", width: "w-20", readOnly: true },
    { key: "rate", label: "Rate", width: "w-20", inputType: "number" },
    // Labels resolved per-country below (buildColumnConfig) -- vat_pct/
    // vat_amt field keys are unchanged (existing API/ledger-posting
    // compatibility), only the displayed text varies by tenant country.
    { key: "vat_pct", label: "__VAT_PCT_LABEL__", width: "w-16", inputType: "number" },
    { key: "vat_amt", label: "__VAT_AMT_LABEL__", width: "w-20", readOnly: true },
    { key: "net_rate", label: "Net Rate", width: "w-20", readOnly: true },
    { key: "discount", label: "Discount", width: "w-20", inputType: "number" },
    { key: "total", label: "Total Amt", width: "w-20", readOnly: true },
    { key: "wo_disc", label: "W/O Disc", width: "w-20", readOnly: true },
    { key: "cn_amt", label: "CN Amt", width: "w-20", readOnly: true },
    { key: "_action", label: "", width: "w-14", isAction: true },
  ],

  // Stock Adjustment create page — reuses the standard grid but swaps
  // Dis%/Tax% (not applicable to an internal stock adjustment) for a
  // free-text Reason column.
  stock_adjustment_create: [
    {
      key: "code",
      label: "Code Or Item Name",
      width: "w-56",
      inputType: "product",
    },
    { key: "qty", label: "Qty", width: "w-16", inputType: "number" },
    { key: "unit", label: "Unit", width: "w-24", inputType: "select" },
    { key: "rate", label: "Rate", width: "w-20", inputType: "number" },
    { key: "amount", label: "Amount", width: "w-20", readOnly: true },
    { key: "reason", label: "Reason", width: "w-48", inputType: "text" },
    { key: "total", label: "Total", width: "w-24", readOnly: true },
    { key: "_action", label: "", width: "w-14", isAction: true },
  ],

  debit_note: [
    { key: "total_qty", label: "Total Qty", width: "w-20", readOnly: true },
    { key: "code", label: "Description", width: "w-44", inputType: "product" },
    { key: "qty", label: "Qty", width: "w-16", inputType: "number" },
    { key: "unit", label: "Unit", width: "w-20", inputType: "select" },
    { key: "prev_rate", label: "Prev. Rate", width: "w-20", readOnly: true },
    { key: "rate", label: "Rate", width: "w-20", inputType: "number" },
    { key: "vat_pct", label: "__VAT_PCT_LABEL__", width: "w-16", inputType: "number" },
    { key: "vat_amt", label: "__VAT_AMT_LABEL__", width: "w-20", readOnly: true },
    { key: "net_rate", label: "Net Rate", width: "w-20", readOnly: true },
    { key: "discount", label: "Discount", width: "w-20", inputType: "number" },
    { key: "total", label: "Total Amt", width: "w-20", readOnly: true },
    { key: "wo_disc", label: "W/O Disc", width: "w-20", readOnly: true },
    { key: "dn_amt", label: "DN Amt", width: "w-20", readOnly: true },
    { key: "_action", label: "", width: "w-14", isAction: true },
  ],
};

// ─── Row type ─────────────────────────────────────────────────────────────────

type Row = Record<string, string | number | boolean | any[]>;

const makeEmptyRow = (): Row => ({
  product_id: 0,
  product_name: "",
  product_code: "",
  code: "",
  item_type: "",
  selling_price_exc_tax: 0,
  selling_price_inc_tax: 0,
  qty: 0,
  unit: "",
  rate: 0,
  sales_rate_source: "base",
  amount: 0,
  dis_pct: 0,
  dis_amt: 0,
  tax_id: 0,
  tax_pct: 0,
  tax_amt: 0,
  // Per-component breakdown (e.g. CGST 9% + SGST 9%) of tax_amt above,
  // computed from the selected Tax's active Tax Components. Empty when
  // the Tax has no components — behaves exactly as before this feature.
  components: [] as any[],
  total: 0,
  total_qty: 0,
  prev_rate: 0,
  vat_pct: 0,
  vat_amt: 0,
  net_rate: 0,
  discount: 0,
  wo_disc: 0,
  cn_amt: 0,
  dn_amt: 0,
  selected: false,
  max_qty: 0,
  stock_qty: "",
  stock_unit: "",
  is_inventory_tracked: true,
  sub_label: "",
  scope: "",
  specification: "",
  kot_item_id: 0,
  ordered_qty: 0,
  billed_qty: 0,
  has_return_limit: false,
  original_qty: 0,
  returned_qty: 0,
  remaining_qty: 0,
  // Offer Campaigns V1 -- the exact InvoiceItem a Sales Return row
  // reverses offer usage for, if any. 0 means "none", same sentinel
  // convention as kot_item_id above (Row's value union has no null).
  source_invoice_item_id: 0,
  // Purchase Return "from purchase": the exact PurchaseItem this row returns (0 = none, same sentinel as above).
  purchase_item_id: 0,
  reason: "",
  batch_id: 0,
  batch_no: "",
  // Phase 3B -- one entry per physical unit, only meaningful when
  // tracking_mode is "serial"/"imei" (set on product select below).
  units: [] as any[],
  // Phase 3D -- InventoryUnit ids selected for a sale line
  // (inventoryUnitMode="sell"). Phase 3E.2 reuses this same field for a
  // return line (inventoryUnitMode="return") -- there it always holds
  // exactly one id (a return line is always qty=1, one physical unit;
  // see handleReturnUnitsSaved). Same "only meaningful when tracking_mode
  // is serial/imei" caveat as units above.
  unit_ids: [] as any[],
});

// ─── Calculation ──────────────────────────────────────────────────────────────

// Splits a line's tax_amt across its Tax's active Tax Components (e.g.
// CGST 9% + SGST 9%), proportional to each component's rate. Mirrors the
// backend's split_tax_components() in repository/billing/taxCalculation.py
// so the on-screen preview matches what gets saved. The backend recomputes
// this authoritatively on save regardless — this is a preview only.
// Each Tax Component now carries its own Purchase Rate/Input Ledger and
// Sales Rate/Output Ledger (see TaxComponentForm.tsx) instead of one shared
// rate/ledger for both sides. `side` picks which pair applies to this line.
// Falls back to the legacy single `rate`/`ledger_id` fields for any
// component loaded before that change, so older data keeps working.
function calcRow(
  row: Row,
  taxMode: "exclusive" | "inclusive" = "exclusive",
  components: any[] = [],
  side: "purchase" | "sales" = "sales",
  // Tax-on-Margin preview only (Sales Invoice / linked Sales Return rows):
  // frozen-or-previewed PER-UNIT acquisition cost. null => normal line,
  // identical to the previous calcTaxLine path. Backend is authoritative.
  marginCostBasis: number | null = null,
  // Linked Sales Return row only: this row's share of the ORIGINAL
  // invoice's header discount (taken off before tax, like the original).
  headerDiscount = 0,
): Row {
  const qty = Number(row.qty) || 0;
  const calc = calcSalesTaxLine(
    {
      qty: row.qty as number,
      rate: row.rate as number,
      discount_pct: row.dis_pct as number,
      tax_pct: row.tax_pct as number,
    },
    taxMode,
    marginCostBasis !== null ? round4(marginCostBasis * qty) : null,
    headerDiscount,
  );

  return {
    ...row,
    amount: calc.amount,
    dis_amt: calc.discount_amt,
    tax_amt: calc.tax_amt,
    total: calc.total,
    taxable_base: calc.taxable_base,
    margin_tax_preview: calc.is_tax_on_margin,
    components: splitComponents(calc.tax_amt, Number(row.tax_pct) || 0, components, side),
  };
}

function saleRateForTaxMode(product: any, taxMode: "exclusive" | "inclusive") {
  const exclusiveRate = Number(product.selling_price_exc_tax ?? 0);
  const inclusiveRate = Number(product.selling_price_inc_tax ?? 0);
  if (taxMode === "inclusive") return inclusiveRate || exclusiveRate;
  return exclusiveRate || inclusiveRate;
}

// Product purchase_cost is per base unit. Keep the suggestion exact until the
// existing numeric form/transport boundary; the server owns final calculations.
function purchaseRateFromBase(baseCost: unknown, factor: unknown): number {
  const parts = (value: unknown) => {
    const match = String(value ?? "").trim().match(/^(\d+)(?:\.(\d+))?$/);
    if (!match) return null;
    return { digits: BigInt(match[1] + (match[2] || "")), scale: (match[2] || "").length };
  };
  const cost = parts(baseCost);
  const content = parts(factor);
  if (!cost || !content || content.digits === 0n) return 0;
  const scale = cost.scale + content.scale;
  const digits = (cost.digits * content.digits).toString().padStart(scale + 1, "0");
  const result = scale ? `${digits.slice(0, -scale)}.${digits.slice(-scale)}` : digits;
  return Number(result);
}

function salesRateFromBase(row: Row, factor: unknown, taxMode: "exclusive" | "inclusive"): number {
  return purchaseRateFromBase(saleRateForTaxMode(row, taxMode), factor);
}

function rowRateForTaxMode(row: Row, taxMode: "exclusive" | "inclusive") {
  if (row.bundle_id) return Number(row.rate) || 0;
  const exclusiveRate = Number(row.selling_price_exc_tax ?? 0);
  const inclusiveRate = Number(row.selling_price_inc_tax ?? 0);
  if (!exclusiveRate && !inclusiveRate) return Number(row.rate) || 0;
  if (taxMode === "inclusive") return inclusiveRate || exclusiveRate;
  return exclusiveRate || inclusiveRate;
}

// UOM v3 S7: sales documents whose newly picked lines may take a price-list price.
const LIST_PRICE_TYPES = new Set<string>([
  "billing", "quotation", "sales_order", "proforma_invoice", "delivery_note", "purchase", "purchase_order",
]);
// Sales documents only: their lines carry a sales unit and are priced again when the customer changes.
const SALES_PRICE_TYPES = new Set<string>(["billing", "quotation", "sales_order", "delivery_note", "proforma_invoice"]);
const NAMED_UNIT_TYPES = new Set<string>(["quotation", "sales_order", "delivery_note", "proforma_invoice"]);

const purchaseTypes: PageType[] = [
  "purchase",
  "purchase_order",
  "purchase_return",
  "stock_adjustment_create",
];

// ─── Preset item (for purchase_return / any "pick from existing list" mode) ───

export interface PresetItem {
  return_unit_id?: number | null;
  entered_unit_id?: number | null;
  base_unit_id?: number | null;
  base_unit_name?: string | null;
  returnable_base_qty?: number | string | null;
  batch_id?: number | null;
  product_id: number;
  product_name: string;
  product_code?: string;
  qty: number; // available / max qty
  initial_qty?: number;
  unit?: string;
  rate: number;
  // Issue 1 fix: needed so preset rows (return-from-existing-source) can
  // resolve the same componentsByTax[tax_id] lookup free-entry rows already
  // use — without it, CGST/SGST breakdown can never be shown or saved.
  tax_id?: number | null;
  tax_pct?: number;
  /** Source PurchaseItem.id (Purchase Return from an existing purchase). */
  purchase_item_id?: number | null;
  /** Saved line discount % of the source line (Purchase Return from a purchase). */
  dis_pct?: number;
  sub_label?: string; // small grey text under the product name (e.g. "Purchased 10 · Returned 2")
  conversion_factor?: string | number | null;
  package_content_qty?: string | number | null;
}

// ─── Initial item (free-entry mode prefill, e.g. from a merged Quotation) ─────

/** Red = the product is stock-tracked AND its stock is known to be <= 0.
 *  Unknown stock (pulled / loaded rows before the product cache answers) is not out of stock. */
export function isRowOutOfStock(
  row: { stock_qty?: unknown; is_inventory_tracked?: boolean },
  product?: { stock_qty?: number | null; is_inventory_tracked?: boolean; is_non_inventory?: boolean } | null,
): boolean {
  const rowStock = row.stock_qty;
  const stock = rowStock !== "" && rowStock != null ? rowStock : product?.stock_qty;
  if (stock === "" || stock == null) return false;
  const tracked = product
    ? (product.is_inventory_tracked ?? !product.is_non_inventory) && row.is_inventory_tracked !== false
    : row.is_inventory_tracked !== false;
  return tracked && Number(stock) <= 0;
}

export interface InitialItem {
  product_id?: number;
  product_name: string;
  product_code?: string;
  tracking_mode?: "quantity" | "serial" | "imei" | string;
  inventory_unit_id?: number | null;
  qty: number;
  unit?: string;
  purchase_unit_id?: number;
  sales_unit_id?: number;
  /** The line comes from a document that stores only the unit's name (quotation, sales order): its configured unit
   *  is found by `unit`. Without this flag a billing line without `sales_unit_id` is a base-unit line. */
  unit_by_name?: boolean;
  /** As unit_by_name, for a delivery note or proforma source: a name that matches no unit of the product is not
   *  read as the base unit. The user chooses the unit before saving. */
  unit_required?: boolean;
  package_content_qty?: string;
  entered_unit_name?: string | null;
  conversion_factor?: string | number | null;
  base_unit_cost?: string | number | null;
  sub_label?: string;
  batch_allocations?: Array<{ batch_id: number; base_qty: string; unit_cost?: string }>;
  rate: number;
  selling_price_exc_tax?: number;
  selling_price_inc_tax?: number;
  stock_qty?: number | string;
  stock_unit?: string;
  discount_pct?: number;
  /** discount_pct came from an offer on the saved line, not from the user. */
  offer_discount?: boolean;
  /** The saved offer made this a free / reward line. The server recognises it by its discount, so it is kept. */
  offer_reward?: boolean;
  tax_id?: number | null;
  tax_pct?: number;
  specification?: string;
  kot_item_id?: number;
  /** Original ordered qty + already-billed qty (KOT partial billing display). */
  ordered_qty?: number;
  billed_qty?: number;
  /** Server-owned remaining quantities for a linked Sales Return. */
  original_qty?: number;
  returned_qty?: number;
  remaining_qty?: number;
  /**
   * Offer Campaigns V1 -- the exact InvoiceItem this row's offer usage
   * reversal belongs to (Sales Return "from invoice" only). Passed
   * through unchanged from GET /sales-return/from-source, never
   * computed here. See repository/billing/salesReturnRepository.py::
   * _reverse_offer_usage_on_return.
   */
  source_invoice_item_id?: number | null;
  /**
   * Tax-on-Margin snapshot of the ORIGINAL invoice line (Sales Return
   * "from invoice" only) -- preview input; the backend re-reads it from
   * source_invoice_item_id on save.
   */
  is_tax_on_margin?: boolean;
  cost_basis?: number | null;
  /** Sales Return "from invoice": per-unit share of the original invoice's
   *  header discount that line was taxed after (preview input; the backend
   *  reverses the stored line itself on save). */
  header_discount_per_unit?: number;
  /** Sales Invoice edit: the InvoiceItem.id this row was loaded from. */
  invoice_item_id?: number | null;
  bundle_id?: number;
  bundle_instance_id?: string;
  bundle_name?: string;
  bundle_price?: number;
  /** Saved lot of the line (Sales Invoice edit) -- kept unless re-picked. */
  batch_id?: number | null;
  batch_no?: string | null;
  /** Saved serial/IMEI unit ids of the line (Sales Invoice edit). */
  unit_ids?: number[];
  /** Sales Invoice edit of a POSTED invoice: preview with the line's frozen
   *  snapshot (is_tax_on_margin / cost_basis above), never current master. */
  frozen_margin_snapshot?: boolean;
}

// ─── Props ────────────────────────────────────────────────────────────────────

interface Props {
  onStockError?: (message: string | null) => void;
  salesStockLocationId?: number | null;
  salesStockLocationName?: string;
  /** Read-only financial snapshots for an existing posted/paid invoice. */
  historicalInvoice?: InvoiceOut | null;
  type?: PageType;
  /**
   * Tenant/company country, for country-aware column labels (today:
   * the credit_note/debit_note VAT % / Total VAT columns -- see
   * getTaxProfile()/resolveColumnLabels below). Underlying field keys
   * (vat_pct/vat_amt) never change, only the displayed text. Omit to
   * keep the previous static "VAT" wording (generic-tax-profile
   * equivalent) for any caller that hasn't been updated yet.
   */
  country?: string | null;
  onGetItems?: (fn: () => PurchaseOrderItemCreate[]) => void;
  onTotalChange?: (total: number) => void;
  onSubTotalChange?: (subTotal: number) => void;
  /** Sum of each row's TAXABLE base: equals the sub total for normal rows,
   *  but a Tax-on-Margin row contributes only its margin base. Optional --
   *  pages that don't pass it keep showing Sub Total as taxable. */
  onTaxableChange?: (taxable: number) => void;
  onTaxChange?: (tax: number) => void;
  /**
   * Aggregated per-Tax-Component breakdown (e.g. CGST 9% ₹135 / SGST 9%
   * ₹135) across all active rows, keyed by component_name. Sums each row's
   * own `components` (already computed by splitComponents/calcRow — no new
   * calculation, just re-aggregated for display). Empty array when no
   * selected row's Tax has components.
   */
  onTaxComponentsChange?: (components: { component_name: string; amount: number }[]) => void;
  /**
   * Single reliable tax RATE across all active taxable rows, for an
   * optional "GST 18%"-style display next to the Tax Amount row --
   * never fabricated. `number` when every active row with tax > 0
   * shares the exact same tax_pct; `"multiple"` when 2+ distinct
   * rates are present (caller must not collapse this to one number);
   * `null` when no active row currently carries tax.
   */
  onTaxRateChange?: (rate: number | "multiple" | null) => void;
  /**
   * Sales Invoice ("billing") only: the invoice-level discount. It is
   * allocated to the lines BEFORE tax with the shared rule in
   * utils/taxCalculation.ts (calcSalesInvoiceLines -- mirror of the
   * backend), so every row's tax/total/CGST-SGST and the reported
   * tax/taxable/totals equal what will be saved. Reported
   * sub total / items total include the discount back (sub_total =
   * sum(net) + discount) so SummaryCard's unchanged
   * "itemsTotal - discount + adjustment" still yields the right grand total.
   */
  headerDiscount?: number;
  /** Purchase Invoice (ACC-06H2) and Purchase Order (ACC-06H2B): the header discount is allocated to the lines
   *  BEFORE VAT, exactly as the backend does for tax_calc_version 2. false/omitted keeps the legacy calculation
   *  (a saved legacy purchase / a legacy Purchase Order). */
  headerDiscountBeforeTax?: boolean;
  /** Purchase Order -> Purchase Invoice conversion (ACC-06J): a line that carries VAT but has no Tax Master entry is
   *  highlighted and asks for a Tax. Elsewhere such a line reads "5% (unmapped)": rate first, because the column is narrow. */
  flagUnmappedTax?: boolean;
  /** Server-produced PRICE_DISCOUNT previews for live invoice display.
   * Backend resolves every promotion again before saving. */
  offerPreviews?: Record<string, {
    applies?: boolean;
    eligible_qty?: number;
    normal_rate?: number;
    offer_rate?: number | null;
    offer_percent?: number | null;
    segments?: { qty: number; rate: number; discount_pct: number; is_free: boolean; offer_priced?: boolean }[];
    removed_combo_rate?: number | null;
    price_fixed?: boolean;
  }>;
  /** Cart-preview catalogue, used only for Sales Invoice row indicators. */
  cartPromotionPreviews?: CartPromotionPreview[];
  declinedOfferCampaignIds?: number[];
  onToggleCartPromotion?: (campaignId: number, apply: boolean) => void;
  offerCurrency?: string;
  /** UOM v3 S7 (billing, quotation, sales order): customer / default price-list price for a line, or null.
   *  Never applied after a manual rate edit or to a line priced by its batch. A loaded line keeps its saved rate
   *  until the customer is changed. */
  resolveListPrice?: (args: { product_id: number; unit_id: number | null; tax_mode: "exclusive" | "inclusive"; qty?: number })
    => Promise<{ price?: number; price_list_id?: number; skipped?: "tax_basis" } | null>;
  onPriceListApplied?: (priceListId: number | null) => void;
  /** The document's customer. When it changes, every line priced automatically is priced again. */
  priceCustomerId?: number | string | null;
  /** Display-only server preview; never enters editable rows or onGetItems. */
  rewardDisplayLines?: RewardPreviewDisplay[];

  /**
   * Preset-items mode: instead of free product search + "Add New Row",
   * rows are seeded from this list (e.g. items eligible for return on a
   * given Purchase). Each row gets a checkbox; qty is capped at the
   * preset item's `qty`. Pass `[]` to show an explicit empty state, and
   * `undefined`/omit to keep normal free-entry behaviour.
   */
  presetItems?: PresetItem[];
  /** Purchase Return from a purchase: the saved source lines (get_returnable_items). When set, the linked rows show the
   *  server-derived values (saved line values x qty / purchased qty, final-quantity remainder) instead of qty x rate. */
  sourceLines?: SourceLine[];
  /** Message shown in the table body when presetItems is an empty array. */
  emptyMessage?: string;
  /** Loading state shown instead of rows / empty message (preset mode only). */
  loadingPreset?: boolean;
  /** Message shown while loadingPreset is true. */
  loadingMessage?: string;
  /** Notifies parent how many preset rows are currently checked + qty>0. */
  onSelectedCountChange?: (count: number) => void;

  /**
   * Free-entry mode only. Seeds the table's editable rows from an external
   * source (e.g. items merged from one or more Quotations). Rows remain
   * fully editable afterwards — this only sets the starting values.
   * Re-seeds whenever this array's identity changes (e.g. after loading a
   * new Quotation), replacing whatever rows are currently in the table.
   * Ignored entirely when presetItems is set.
   */
  initialItems?: InitialItem[];
  toolbarRight?: ReactNode;
  onCreateItemClick?: () => void;
  createItemLabel?: string;
  taxMode?: "exclusive" | "inclusive";
  /**
   * Opt-in USB barcode-scanner wiring (Phase 2, warehouse screens).
   * Off by default -- every existing consumer of this shared table
   * (billingPage, DeliveryNote, Quotation, SalesOrder, ServiceInvoice,
   * salesReturnPage, ...) keeps behaving exactly as before unless it
   * explicitly passes this. In free-entry mode a scan resolves to a
   * product (batch barcode first, then product barcode -- same order
   * as pos.tsx's handleScan) and lands in the first empty row / a new
   * row. In preset mode (presetItems set, e.g. PurchaseReturn.tsx) a
   * scan instead matches the resolved product against the ALREADY-
   * loaded preset rows by product_id and selects that row -- there is
   * no "add a new product" concept in preset mode.
   */
  enableBarcodeScanner?: boolean;
  /**
   * Phase 3D -- explicit sale-time context flag, separate from `type`.
   * "sell" activates the InventoryUnit PICKER (SelectInventoryUnitsModal)
   * for serial/IMEI-tracked rows -- billingPage.tsx and POSPaymentPage.tsx
   * pass this. "receive" is accepted as an explicit alias for the
   * existing Purchase-receiving unit ENTRY form (NewInventoryUnitsModal),
   * additive to (not replacing) the existing `type === "purchase"`
   * inference below, so no current caller needs to change. Omitted
   * (undefined) everywhere else, including RestaurantCafePOS.tsx's KOT
   * flow on purpose -- see repository/billing/KotRepository.py::
   * create_kot's Phase 3D guard for why unit-tracked products can't sell
   * through KOT at all.
   */
  /**
   * Phase 3E.2 -- "return" activates the InventoryUnit PICKER for a
   * Sales Return line (PART 4/5): salesReturnPage.tsx passes this. It
   * reuses the same SelectInventoryUnitsModal as "sell" (mode="return"
   * there switches it to fetch SOLD units instead of AVAILABLE ones),
   * but unlike "sell" -- where one row's qty is DERIVED from the
   * selection count (select 3 units -> qty becomes 3 on one row) -- a
   * Sales Return line only ever carries ONE InventoryUnit per row
   * (backend: SalesReturnItem.inventory_unit_id is a single nullable
   * FK, not an array; qty must be exactly 1 -- see repository/billing/
   * salesReturnRepository.py::_validate_unit_tracked_return_items).
   * Selecting N units for a "return" row therefore EXPANDS it into N
   * separate qty=1 rows (see handleReturnUnitsSaved below) instead of
   * setting qty=N on one row like "sell" does.
   */
  inventoryUnitMode?: "receive" | "sell" | "return";
  /** Physical location used by Sales Invoice exact-unit selection. */
  inventoryUnitLocationId?: number | null;
}

// ─── Specification Modal ──────────────────────────────────────────────────────

function SpecificationModal({
  content,
  onDone,
  onClose,
}: {
  content: string;
  onDone: (html: string) => void;
  onClose: () => void;
}) {
  const editor = useEditor({
    extensions: [
      StarterKit,
      TiptapUnderline,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
    ],
    content: content || "<p></p>",
  });

  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  const Btn = ({
    onClick,
    active,
    children,
  }: {
    onClick: () => void;
    active?: boolean;
    children: ReactNode;
  }) => (
    <button
      type="button"
      onMouseDown={(e) => { e.preventDefault(); onClick(); }}
      className={`p-1.5 rounded transition-colors ${
        active ? "bg-[#0146AD] text-white" : "text-gray-600 hover:bg-gray-100"
      }`}
    >
      {children}
    </button>
  );

  return (
    <div {...backdropDismiss(onClose)} className="fixed inset-0 bg-black/40 backdrop-blur-sm z-60 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-gray-200">
          <h3 className="text-sm font-semibold text-gray-800">Specification</h3>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 p-1 rounded hover:bg-gray-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Toolbar */}
        <div className="flex items-center gap-0.5 px-3 py-2 border-b border-gray-100 flex-wrap">
          <Btn onClick={() => editor?.chain().focus().toggleBold().run()} active={editor?.isActive("bold")}>
            <BoldIcon className="w-3.5 h-3.5" />
          </Btn>
          <Btn onClick={() => editor?.chain().focus().toggleItalic().run()} active={editor?.isActive("italic")}>
            <ItalicIcon className="w-3.5 h-3.5" />
          </Btn>
          <Btn onClick={() => editor?.chain().focus().toggleUnderline().run()} active={editor?.isActive("underline")}>
            <UnderlineIcon className="w-3.5 h-3.5" />
          </Btn>
          <Btn onClick={() => editor?.chain().focus().toggleStrike().run()} active={editor?.isActive("strike")}>
            <StrikeIcon className="w-3.5 h-3.5" />
          </Btn>
          <div className="w-px h-5 bg-gray-200 mx-1" />
          <Btn onClick={() => editor?.chain().focus().toggleBulletList().run()} active={editor?.isActive("bulletList")}>
            <ListIcon className="w-3.5 h-3.5" />
          </Btn>
          <Btn onClick={() => editor?.chain().focus().toggleOrderedList().run()} active={editor?.isActive("orderedList")}>
            <ListOrderedIcon className="w-3.5 h-3.5" />
          </Btn>
          <div className="w-px h-5 bg-gray-200 mx-1" />
          <Btn onClick={() => editor?.chain().focus().setTextAlign("left").run()} active={editor?.isActive({ textAlign: "left" })}>
            <AlignLeftIcon className="w-3.5 h-3.5" />
          </Btn>
          <Btn onClick={() => editor?.chain().focus().setTextAlign("center").run()} active={editor?.isActive({ textAlign: "center" })}>
            <AlignCenterIcon className="w-3.5 h-3.5" />
          </Btn>
          <Btn onClick={() => editor?.chain().focus().setTextAlign("right").run()} active={editor?.isActive({ textAlign: "right" })}>
            <AlignRightIcon className="w-3.5 h-3.5" />
          </Btn>
        </div>

        {/* Editor area */}
        <div className="flex-1 overflow-y-auto px-5 py-4 min-h-[200px] [&_.ProseMirror]:outline-none [&_.ProseMirror]:min-h-[180px] [&_.ProseMirror]:text-sm [&_.ProseMirror_p]:my-1 [&_.ProseMirror_ul]:list-disc [&_.ProseMirror_ul]:pl-5 [&_.ProseMirror_ol]:list-decimal [&_.ProseMirror_ol]:pl-5">
          <EditorContent editor={editor} />
        </div>

        {/* Footer */}
        <div className="flex justify-end px-5 py-3 border-t border-gray-200 gap-2">
          <button
            type="button"
            onClick={onClose}
            className="btn-outline px-4 py-1.5 text-sm"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onDone(editor?.getHTML() ?? "")}
            className="btn-blue px-5 py-1.5 text-sm"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Component ────────────────────────────────────────────────────────────────

// Phone/tablet: the line grid scrolls sideways, so the row number and the item
// column stay pinned on the left. Width is capped on small screens so the
// pinned part never covers the qty/rate columns.
const STICKY_NUM_CELL = "sticky left-0 z-[2] w-10 min-w-10 max-w-10";
const STICKY_ITEM_CELL =
  "sticky left-10 z-[2] max-w-[55vw] shadow-[2px_0_0_0_#e5e7eb] md:max-w-none";
const STICKY_ITEM_CELL_FIRST =
  "sticky left-0 z-[2] max-w-[60vw] shadow-[2px_0_0_0_#e5e7eb] md:max-w-none";

export default function ProductTable({
  onStockError,
  salesStockLocationId,
  salesStockLocationName,
  historicalInvoice,
  type = "billing",
  onGetItems,
  onTotalChange,
  onSubTotalChange,
  onTaxableChange,
  onTaxChange,
  onTaxComponentsChange,
  onTaxRateChange,
  headerDiscount = 0,
  headerDiscountBeforeTax = false,
  flagUnmappedTax = false,
  offerPreviews,
  cartPromotionPreviews = [],
  declinedOfferCampaignIds = [],
  onToggleCartPromotion,
  offerCurrency,
  resolveListPrice,
  priceCustomerId,
  onPriceListApplied,
  rewardDisplayLines = [],
  presetItems,
  sourceLines,
  emptyMessage = "No items available.",
  loadingPreset = false,
  loadingMessage = "Loading items...",
  onSelectedCountChange,
  initialItems,
  toolbarRight,
  onCreateItemClick,
  createItemLabel = "Create New Item",
  taxMode = "exclusive",
  enableBarcodeScanner = false,
  inventoryUnitMode,
  inventoryUnitLocationId,
  country = null,
}: Props) {
  const businessCategory = useAuthStore((state) => state.businessCategory);
  // Creating an item needs the ITEM permission on the API; hide the shortcut otherwise.
  const canCreateItem = useAuthStore((state) => canWrite(state.role, state.permissions, "ITEM"));
  const canUseSerializedInventory = businessCategory === "HYPERMARKET";
  const isPresetMode = presetItems !== undefined;
  const baseCols = isPresetMode ? presetCols : (columnConfig[type] ?? standardCols);
  const rawCols = inventoryUnitMode === "return"
    ? baseCols.map((col) => col.key === "qty" ? { ...col, label: "Return Qty" } : col)
    : baseCols;
  // Substitute the country-aware VAT/GST/Tax labels into any column def
  // that opted in via the __VAT_PCT_LABEL__/__VAT_AMT_LABEL__ markers
  // above (credit_note/debit_note today). No-op (returns rawCols as-is,
  // no new array) for every other table shape, which already uses
  // country-neutral "Tax %"/"Tax Amt" wording and doesn't need this.
  const taxProfile = getTaxProfile(country);
  const cols = rawCols.some((c) => c.label === "__VAT_PCT_LABEL__" || c.label === "__VAT_AMT_LABEL__")
    ? rawCols.map((c) =>
        c.label === "__VAT_PCT_LABEL__"
          ? { ...c, label: taxProfile.taxRateLabel }
          : c.label === "__VAT_AMT_LABEL__"
          ? { ...c, label: taxProfile.taxAmountLabel }
          : c,
      )
    : rawCols;
  const { units } = useUnits();
  const forPurchase = purchaseTypes.includes(type);
  // UOM v3 S6: purchase orders pick purchase units exactly like purchases (same server conversion).
  const purchaseUnitSide = type === "purchase" || type === "purchase_order";
  // Sales Invoice, Quotation and Sales Order lines choose among the product's own sales units.
  const salesUnitSide = SALES_PRICE_TYPES.has(type) && !isPresetMode;
  const namedUnitSide = NAMED_UNIT_TYPES.has(type) && !isPresetMode;
  const defaultUnitName =
    units.find((unit) =>
      [unit.name, unit.symbol, unit.short_name]
        .filter(Boolean)
        .some((value) => String(value).trim().toLowerCase() === "nos"),
    )?.name ?? "Nos";

  const [rows, setRows] = useState<Row[]>(isPresetMode ? [] : [makeEmptyRow()]);
  const [purchaseUnits, setPurchaseUnits] = useState<Record<number, any[]>>({});
  const [purchaseBaseIds, setPurchaseBaseIds] = useState<Record<number, number>>({});
  const [salesUnits, setSalesUnits] = useState<Record<number, any[]>>({});
  const [salesBaseIds, setSalesBaseIds] = useState<Record<number, number>>({});
  // Price answers arrive after later renders, so they must read what is current then, not what their own render saw.
  // The unit maps are written together with the matching state as soon as the units answer arrives.
  const salesUnitsRef = useRef<Record<number, any[]>>({});
  const salesBaseIdsRef = useRef<Record<number, number>>({});
  const listPricing = useRef({ resolve: resolveListPrice, taxMode });
  // Raised when the customer or tax mode changes: an answer asked for before that is out of date and is dropped.
  const listPriceRun = useRef(0);
  useLayoutEffect(() => { listPricing.current = { resolve: resolveListPrice, taxMode }; }, [resolveListPrice, taxMode]);
  const [locationStock, setLocationStock] = useState<Record<number, number>>({});
  const [locationStockCatalog, setLocationStockCatalog] = useState<Record<number, { qty: number; unit?: string }>>({});
  const [stockLoadFailed, setStockLoadFailed] = useState(false);
  const [locationStockUnavailable, setLocationStockUnavailable] = useState(false);
  // Quotation, order, delivery note and proforma have no store of their own: their item search showed every
  // branch's stock added up (2026-12-26). They now show the store the user's documents default to.
  const isOfferDocument = type === "quotation" || type === "sales_order" || type === "delivery_note" || type === "proforma_invoice";
  const [documentStockLocation, setDocumentStockLocation] = useState<{ id: number; name: string } | null>(null);
  useEffect(() => {
    if (!isOfferDocument || salesStockLocationId) {
      setDocumentStockLocation(null);
      return;
    }
    let live = true;
    Promise.resolve()
      .then(() => getStockLocationPreference())
      .then((response: any) => {
        if (!live) return;
        const data = response?.data?.data ?? response?.data;
        const id = Number(data?.stock_location_id);
        setDocumentStockLocation(Number.isInteger(id) && id > 0 ? { id, name: String(data?.stock_location_name || "") } : null);
      })
      .catch(() => { if (live) setDocumentStockLocation(null); });
    return () => { live = false; };
  }, [isOfferDocument, salesStockLocationId]);
  const catalogLocationId = salesStockLocationId
    ? ((type === "billing" || type === "purchase" || type === "purchase_order" || type === "purchase_return") ? salesStockLocationId : null)
    : (isOfferDocument ? documentStockLocation?.id ?? null : null);
  const catalogLocationName = salesStockLocationId ? salesStockLocationName : documentStockLocation?.name;
  useEffect(() => {
    setLocationStockUnavailable(false);
    if (!catalogLocationId) {
      setLocationStockCatalog({});
      return;
    }
    let live = true;
    getStockReport(catalogLocationId)
      .then((res) => {
        if (!live) return;
        const rowsList: any[] = res?.data?.data ?? [];
        const next: Record<number, { qty: number; unit?: string }> = {};
        for (const item of rowsList) {
          const pid = Number(item.product_id);
          if (pid) {
            next[pid] = {
              qty: Number(item.sellable_stock ?? item.stock ?? 0),
              unit: item.unit || undefined,
            };
          }
        }
        setLocationStockCatalog(next);
      })
      .catch(() => {
        if (!live) return;
        setLocationStockCatalog({});
        setLocationStockUnavailable(true);
      });
    return () => { live = false; };
  }, [catalogLocationId]);
  const stockProductIds = useMemo(() => [...new Set(rows.filter((row) =>
    Number(row.product_id) > 0 && row.is_inventory_tracked !== false).map((row) => Number(row.product_id)))].sort(), [rows]);
  const stockProductKey = stockProductIds.join(",");
  useEffect(() => {
    if (type !== "billing" || !salesStockLocationId || !stockProductKey) {
      setLocationStock({});
      setStockLoadFailed(false);
      return;
    }
    let live = true;
    setLocationStock({});
    setStockLoadFailed(false);
    Promise.all(stockProductIds.map(async (id) => {
      const response = await getSalesStockAvailability(id, salesStockLocationId);
      return [id, Number(response.data?.data?.available_base_qty)] as const;
    })).then((pairs) => {
      if (live) setLocationStock(Object.fromEntries(pairs));
    }).catch(() => {
      if (live) {
        setLocationStock({});
        setStockLoadFailed(true);
      }
    });
    return () => { live = false; };
    // stockProductKey is the stable identity of selected products.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, salesStockLocationId, stockProductKey]);
  useEffect(() => {
    if (type !== "billing" || !onStockError) return;
    const required = new Map<number, number>();
    let message: string | null = null;
    for (const row of rows) {
      const productId = Number(row.product_id);
      if (!productId || Number(row.qty) <= 0 || row.is_inventory_tracked === false) continue;
      if (!salesStockLocationId) {
        message = "Select a stock location before posting.";
        break;
      }
      const mappings = salesUnits[productId];
      // An item saved before units existed has no base unit and no unit setup: its quantity is
      // already in its own unit, which is what the server does when no unit is sent.
      const legacyUnit = mappings !== undefined && !salesBaseIds[productId] && !row.sales_unit_id;
      const mapping = legacyUnit ? null
        : mappings?.find((unit: any) => Number(unit.unit_id) === Number(row.sales_unit_id));
      if (!mapping && !legacyUnit) {
        message = mappings === undefined
          ? `Checking sales unit for ${String(row.product_name)}.`
          : `No sales unit is set up for ${String(row.product_name)}. Set its units on the Item page.`;
        break;
      }
      const factor = !mapping ? 1
        : mapping.variable_package_size
        || (mapping.conversion_mode === "EDITABLE" && Number(row.package_content_qty) > 0)
        ? Number(row.package_content_qty) : Number(mapping.default_conversion_factor);
      if (!Number.isFinite(factor) || factor <= 0) {
        message = `Enter actual package content for ${String(row.product_name)}.`;
        break;
      }
      const total = (required.get(productId) || 0) + Number(row.qty) * factor;
      required.set(productId, total);
      const available = salesStockLocationId ? locationStock[productId] : Number(row.stock_qty);
      if (stockLoadFailed) {
        message = `Could not check stock for ${String(row.product_name)}. Retry or select the location again.`;
        break;
      }
      if (salesStockLocationId && !Number.isFinite(available)) {
        message = `Checking stock for ${String(row.product_name)}.`;
        break;
      }
      if (Number.isFinite(available) && (salesStockLocationId || row.stock_qty !== "") && total > available) {
        message = `Insufficient stock for ${String(row.product_name)}. Available: ${available} ${String(row.stock_unit || "base units")}. Required: ${total} ${String(row.stock_unit || "base units")}.`;
        break;
      }
    }
    onStockError(message);
  }, [rows, salesUnits, salesBaseIds, locationStock, stockLoadFailed, salesStockLocationId, type, onStockError]);
  const loadSalesUnits = (productId: number) => {
    if (!salesUnitSide || !productId) return;
    getProductUnits(productId).then((res: any) => {
      const baseId = Number(res.data?.base_unit_id) || 0;
      const allMappings = res.data?.data || [];
      const configured = allMappings.filter((m: any) => m.is_active && m.sales_enabled);
      const eligible = baseId && !allMappings.some((m: any) => Number(m.unit_id) === baseId)
        ? [{ unit_id: baseId, default_conversion_factor: 1, variable_package_size: false,
             is_package_unit: false, sales_price: null }, ...configured]
        : configured;
      salesBaseIdsRef.current[productId] = baseId;
      salesUnitsRef.current[productId] = eligible;
      setSalesBaseIds((prev) => ({ ...prev, [productId]: baseId }));
      setSalesUnits((prev) => ({ ...prev, [productId]: eligible }));
      // UOM v3 S3: a line the user has just picked takes the product's default sales unit; every other line
      // without a unit (loaded, prefilled, legacy) keeps the base unit, so its quantity never changes meaning.
      const defaultId = Number(res.data?.default_sales_unit_id) || 0;
      const defaultMapping = defaultId && defaultId !== baseId
        ? eligible.find((m: any) => Number(m.unit_id) === defaultId) : null;
      setRows((prev) => prev.map((r) => {
        if (Number(r.product_id) !== productId || r.sales_unit_id || !baseId || r.unit_name_pending
            || r.unit_not_configured) return r;
        if (r.unit_default_pending && defaultMapping) {
          queueMicrotask(() => applyListPrice(productId, defaultId));
          return calcRowWithComponents({ ...r, unit_default_pending: false,
            ...unitSwitchPatch(r, defaultMapping, defaultId, false) }, taxMode);
        }
        return { ...r, unit_default_pending: false, sales_unit_id: baseId,
                 unit: units.find((u) => Number(u.id) === baseId)?.name || r.unit };
      }));
    }).catch(() => toast.error("Could not load sales units"));
  };
  // Lines loaded with only a unit name take the configured unit of that name, once both the product's units and the
  // unit names are known. Their saved rate stays. A quotation / sales order line whose unit is not configured for the
  // product keeps its text and its rate; a billing line then is a base-unit line, as it always was.
  useEffect(() => {
    if (!units.length || !rows.some((r) => r.unit_name_pending && salesUnits[Number(r.product_id)])) return;
    const text = (value: unknown) => String(value ?? "").trim().toLowerCase();
    setRows((prev) => prev.map((r) => {
      const productId = Number(r.product_id);
      const eligible = salesUnits[productId];
      if (!r.unit_name_pending || !eligible) return r;
      const baseId = salesBaseIds[productId] || 0;
      const nameOf = (id: number) => units.find((u) => Number(u.id) === id);
      const ids: number[] = eligible.map((m: { unit_id: unknown }) => Number(m.unit_id));
      const unitId = ids.find((id) => text(nameOf(id)?.name) === text(r.unit))
        ?? ids.find((id) => [nameOf(id)?.symbol, nameOf(id)?.short_name].some((v) => v && text(v) === text(r.unit)))
        ?? (namedUnitSide || r.unit_required ? 0 : baseId);
      const next = { ...r, unit_name_pending: false };
      if (!unitId) return { ...next, unit_not_configured: Boolean(baseId) };
      return { ...next, sales_unit_id: unitId, unit: nameOf(unitId)?.name || r.unit,
        ...(unitId !== baseId && r.sales_rate_source === "base" ? { sales_rate_source: "saved" } : {}) };
    }));
  }, [rows, units, salesUnits, salesBaseIds, namedUnitSide]);
  const loadPurchaseUnits = (productId: number) => {
    if (!purchaseUnitSide || !productId) return;
    getPurchaseProductUnits(productId).then((res: any) => {
      const baseId = Number(res.data?.base_unit_id) || 0;
      setPurchaseBaseIds((prev) => ({ ...prev, [productId]: baseId }));
      const allMappings = res.data?.data || [];
      const configured = allMappings.filter((m: any) => m.is_active && m.purchase_enabled);
      const eligible = baseId && !allMappings.some((m: any) => Number(m.unit_id) === baseId)
        ? [{ unit_id: baseId, default_conversion_factor: 1, variable_package_size: false,
             is_package_unit: false, purchase_price: null }, ...configured]
        : configured;
      setPurchaseUnits((prev) => ({ ...prev, [productId]: eligible }));
      // UOM v3 S3: default purchase unit for a freshly picked line only (see loadSalesUnits).
      const defaultId = Number(res.data?.default_purchase_unit_id) || 0;
      const defaultMapping = defaultId && defaultId !== baseId
        ? eligible.find((m: any) => Number(m.unit_id) === defaultId) : null;
      setRows((prev) => prev.map((r) => {
        if (Number(r.product_id) !== productId || r.purchase_unit_id || !baseId) return r;
        if (r.unit_default_pending && defaultMapping) {
          return calcRowWithComponents({ ...r, unit_default_pending: false,
            ...unitSwitchPatch(r, defaultMapping, defaultId, true) }, taxMode);
        }
        return { ...r, unit_default_pending: false, purchase_unit_id: baseId,
                 unit: units.find((u) => Number(u.id) === baseId)?.name || r.unit };
      }));
    }).catch(() => toast.error("Could not load purchase units"));
  };
  const [specRowIdx, setSpecRowIdx] = useState<number | null>(null);
  const [taxes, setTaxes] = useState<any[]>([]);
  const [componentsByTax, setComponentsByTax] = useState<Record<number, any[]>>({});

  // ── Load Tax Master list once (used to auto-load + override line tax) ────
  useEffect(() => {
    getAllTaxes({ status: "Active" })
      .then((res) => setTaxes(getResponseList<any>(res)))
      .catch(() => setTaxes([]));
  }, []);

  // ── Load Tax Components once, grouped by tax_id (Purchase/Sales Flow:
  // "Load Tax Components" step) — used to split each line's tax_amt into
  // its components (e.g. CGST 9% + SGST 9%) whenever a Tax with
  // components is selected. Taxes with no components are unaffected.
  useEffect(() => {
    getAllTaxComponents({ status: "Active" })
      .then((res) => {
        const list = getResponseList<any>(res);
        const grouped: Record<number, any[]> = {};
        list.forEach((c) => {
          if (!grouped[c.tax_id]) grouped[c.tax_id] = [];
          grouped[c.tax_id].push(c);
        });
        Object.values(grouped).forEach((arr) => arr.sort((a, b) => (a.priority ?? 0) - (b.priority ?? 0)));
        setComponentsByTax(grouped);
      })
      .catch(() => setComponentsByTax({}));
  }, []);

  // Resolves a row's Tax Components + recalculates it in one step —
  // replaces bare calcRow(row, taxMode) calls throughout this component.
  // Tax-on-Margin preview cost (per unit) for this row, or null for a
  // normal line. Sales Invoice ("billing"): the product's flag + batch cost
  // > product cost, same priority the backend uses (serial unit costs are
  // only known server-side). Linked Sales Return: the ORIGINAL invoice
  // line's frozen snapshot, never the current product. Every other page
  // type (purchase side, quotation, SO, proforma, delivery note) => null.
  const marginCostBasisFor = (row: Row): number | null => {
    if (type === "billing") {
      if (row.frozen_margin_snapshot && Number(row.product_id) === Number(row.frozen_product_id)) {
        const c = Number(row.cost_basis);
        return row.is_tax_on_margin && c > 0 ? c : null;
      }
      const product = findProductById(Number(row.product_id)) as any;
      return previewMarginCostBasis(product, row.batch_cost as number);
    }
    if (type === "sales_return" && row.is_tax_on_margin && Number(row.source_invoice_item_id)) {
      const c = Number(row.cost_basis);
      return c > 0 ? c : null;
    }
    return null;
  };

  const calcRowWithComponents = (row: Row, mode: "exclusive" | "inclusive" = taxMode): Row =>
    calcRow(
      row,
      mode,
      componentsByTax[Number(row.tax_id) || 0] || [],
      forPurchase ? "purchase" : "sales",
      forPurchase ? null : marginCostBasisFor(row),
      type === "sales_return" && Number(row.source_invoice_item_id)
        ? round4((Number(row.header_discount_per_unit) || 0) * (Number(row.qty) || 0))
        : 0,
    );

  const [batchRowIdx, setBatchRowIdx] = useState<number | null>(null);
  const [batchStep, setBatchStep] = useState<"selection" | "existing" | "create" | null>(null);
  const allowCreateBatch = PURCHASE_SIDE_TYPES.has(type as string);

  // Phase 3B -- serial/IMEI unit entry. Gated to real Purchase receiving
  // only (the exact "purchase" literal, NOT the broader
  // PURCHASE_SIDE_TYPES set used for batches): never Purchase Order,
  // Purchase Return, Sales, Sales Return, or Stock Adjustment, all of
  // which also render this shared table.
  const allowUnitEntry =
    canUseSerializedInventory &&
    (type === "purchase" || inventoryUnitMode === "receive");
  const [unitsRowIdx, setUnitsRowIdx] = useState<number | null>(null);

  // Phase 3D/3E.2 -- serial/IMEI unit SELLING or RETURNING. Gated ONLY
  // by the explicit inventoryUnitMode prop (never inferred from `type`
  // or from a row's tracking_mode alone) -- see this component's Props
  // docstring.
  const allowUnitSelection =
    canUseSerializedInventory &&
    (inventoryUnitMode === "sell" || inventoryUnitMode === "return");
  const [sellUnitsRowIdx, setSellUnitsRowIdx] = useState<number | null>(null);
  const [returnUnitsRowIdx, setReturnUnitsRowIdx] = useState<number | null>(null);

  const openBatchFlow = (rowIdx: number) => {
    setBatchRowIdx(rowIdx);
    setBatchStep(allowCreateBatch ? "selection" : "existing");
  };

  const closeBatchFlow = () => {
    setBatchRowIdx(null);
    setBatchStep(null);
  };

  const handleBatchPicked = (batch: Batch) => {
    if (batchRowIdx === null) return;
    setRows((prev) =>
      prev.map((r, i) => {
        if (i !== batchRowIdx) return r;
        const nextRow: Row = {
          ...r,
          batch_id: batch.id,
          batch_no: batch.batch_no,
          batch_cost: Number((batch as any).purchase_cost) || 0,
        };
        if (type === "billing") {
          const pricing = resolveBatchPrice(batch, r as any, taxMode);
          nextRow.batch_rate = pricing.isBatchRate;
          if (pricing.isBatchRate) {
            nextRow.rate = pricing.rate;
            if (r.sales_rate_source === "price_list") nextRow.sales_rate_source = "base";
          }
        }
        return calcRowWithComponents(nextRow, taxMode);
      }),
    );
    closeBatchFlow();
  };

  const openUnitsFlow = (rowIdx: number) => setUnitsRowIdx(rowIdx);
  const closeUnitsFlow = () => setUnitsRowIdx(null);
  const handleUnitsSaved = (units: InventoryUnitLine[]) => {
    if (unitsRowIdx === null) return;
    setRows((prev) => prev.map((r, i) => (i === unitsRowIdx ? { ...r, units } : r)));
    closeUnitsFlow();
  };

  const openSellUnitsFlow = (rowIdx: number) => setSellUnitsRowIdx(rowIdx);
  const closeSellUnitsFlow = () => setSellUnitsRowIdx(null);
  const handleSellUnitsSaved = (unitIds: number[]) => {
    if (sellUnitsRowIdx === null) return;
    // Phase 3D -- qty is DERIVED from the selection (opposite direction
    // from the purchase-side flow above, where qty is fixed first and
    // drives how many entry rows to show). Goes through
    // calcRowWithComponents like every other qty-affecting update
    // (updateRow above) so amount/tax/total stay correct, not just qty.
    setRows((prev) =>
      prev.map((r, i) =>
        i === sellUnitsRowIdx
          ? calcRowWithComponents({ ...r, qty: unitIds.length, unit_ids: unitIds } as Row, taxMode)
          : r,
      ),
    );
    closeSellUnitsFlow();
  };

  const openReturnUnitsFlow = (rowIdx: number) => setReturnUnitsRowIdx(rowIdx);
  const closeReturnUnitsFlow = () => setReturnUnitsRowIdx(null);
  // Phase 3E.2 PART 4/5 -- a Sales Return line only ever holds ONE
  // InventoryUnit (qty always 1), so selecting N units for this row
  // EXPANDS it into N separate qty=1 rows instead of setting qty=N on a
  // single row like handleSellUnitsSaved does. Deselecting back to zero
  // collapses to a single empty (qty=0, unit_ids=[]) row so the line
  // isn't silently dropped mid-edit.
  const handleReturnUnitsSaved = (unitIds: number[]) => {
    if (returnUnitsRowIdx === null) return;
    setRows((prev) => {
      const base = prev[returnUnitsRowIdx];
      if (!base) return prev;
      if (unitIds.length === 0) {
        return prev.map((r, i) =>
          i === returnUnitsRowIdx
            ? calcRowWithComponents({ ...r, qty: 0, unit_ids: [] } as Row, taxMode)
            : r,
        );
      }
      const expanded = unitIds.map((uid) =>
        calcRowWithComponents({ ...base, qty: 1, unit_ids: [uid] } as Row, taxMode),
      );
      const next = prev.slice();
      next.splice(returnUnitsRowIdx, 1, ...expanded);
      return next;
    });
    closeReturnUnitsFlow();
  };

  // ── Seed rows from presetItems whenever the list changes ─────────────────
  // Seed only when source lines change. Tax component loading must not reset
  // an in-progress return quantity or the selected return unit.
  useEffect(() => {
    if (!isPresetMode) return;
    setRows(
      (presetItems ?? []).map((p) =>
        calcRowWithComponents({
          ...makeEmptyRow(),
          product_id: p.product_id,
          purchase_item_id: p.purchase_item_id ?? 0,
          return_unit_id: p.return_unit_id ?? p.entered_unit_id ?? 0,
          entered_unit_id: p.entered_unit_id ?? 0,
          base_unit_id: p.base_unit_id ?? 0,
          base_unit_name: p.base_unit_name ?? "",
          source_unit_name: p.unit || defaultUnitName,
          source_rate: p.rate,
          source_conversion_factor: p.conversion_factor ?? "",
          source_returnable_qty: p.qty,
          returnable_base_qty: p.returnable_base_qty ?? 0,
          batch_id: p.batch_id ?? 0,
          product_name: p.product_name,
          product_code: p.product_code ?? "",
          code: p.product_name,
          sub_label: p.sub_label ?? "",
          conversion_factor: p.conversion_factor ?? "",
          package_content_qty: p.package_content_qty ?? "",
          max_qty: p.qty,
          qty: p.initial_qty ?? 0,
          unit: p.unit || defaultUnitName,
          rate: p.rate,
          tax_id: p.tax_id ?? 0,
          tax_pct: p.tax_pct ?? 0,
          dis_pct: p.dis_pct ?? 0,
          selected: Boolean(p.initial_qty),
        }),
      ),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presetItems, isPresetMode]);

  useEffect(() => {
    if (!isPresetMode) return;
    setRows((prev) => prev.map((row) => calcRowWithComponents(row, taxMode)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [componentsByTax, isPresetMode]);

  const seededItems = useRef<InitialItem[] | undefined>(undefined);
  // ── Seed rows from initialItems (free-entry mode only) ───────────────────
  // Replaces current rows whenever a new initialItems array arrives (e.g.
  // after loading/merging Quotation(s)). Rows are plain editable rows
  // afterwards, same as manually-added ones.
  useEffect(() => {
    if (isPresetMode) return;
    if (!initialItems || initialItems.length === 0) return;
    // A tax mode change alone must not bring back the loaded rates of lines repriced for another customer.
    if (SALES_PRICE_TYPES.has(type) && seededItems.current === initialItems) return;
    seededItems.current = initialItems;
    if (purchaseUnitSide) {
      [...new Set(initialItems.map((it) => Number(it.product_id)).filter(Boolean))]
        .forEach(loadPurchaseUnits);
    }
    if (salesUnitSide) {
      [...new Set(initialItems.map((it) => Number(it.product_id)).filter(Boolean))]
        .forEach(loadSalesUnits);
    }
    setRows(
      initialItems.map((it) =>
        calcRowWithComponents({
          ...makeEmptyRow(),
          product_id: it.product_id ?? 0,
          product_name: it.product_name,
          product_code: it.product_code ?? "",
          sub_label: it.sub_label ?? (type === "sales_return" && it.conversion_factor
            ? `${it.entered_unit_name || it.unit || "Unit"} · 1 = ${it.conversion_factor} base units · ${it.remaining_qty ?? it.qty} returnable${it.base_unit_cost != null ? ` · Base cost ${it.base_unit_cost}` : ""}`
            : ""),
          code: it.product_name,
          tracking_mode: it.tracking_mode ?? "quantity",
          qty: it.qty,
          unit: it.unit || defaultUnitName,
          purchase_unit_id: it.purchase_unit_id ?? 0,
          sales_unit_id: it.sales_unit_id ?? 0,
          unit_name_pending: salesUnitSide && Number(it.product_id) > 0 && !it.sales_unit_id
            && (namedUnitSide || Boolean(it.unit_by_name)),
          unit_required: Boolean(it.unit_required),
          package_content_qty: it.package_content_qty ?? "",
          purchase_rate_source: "manual",
          rate_loaded: true,
          batch_rate: Number(it.batch_id) > 0,
          offer_discount: Boolean(it.offer_discount),
          offer_reward: Boolean(it.offer_reward),
          conversion_factor: it.conversion_factor ?? "",
          batch_allocations: it.batch_allocations ?? [],
          rate: it.rate,
          // Product prices per BASE unit, only when the source really supplies them. The saved rate is not one:
          // it is the price of the line's own unit. They are read from the product when the line is repriced.
          selling_price_exc_tax: it.selling_price_exc_tax ?? 0,
          selling_price_inc_tax: it.selling_price_inc_tax ?? 0,
          stock_qty: it.stock_qty ?? "",
          stock_unit: it.stock_unit ?? "",
          dis_pct: it.discount_pct ?? 0,
          tax_id: it.tax_id ?? 0,
          tax_pct: it.tax_pct ?? 0,
          specification: it.specification ?? "",
          kot_item_id: it.kot_item_id ?? 0,
          ordered_qty: it.ordered_qty ?? 0,
          billed_qty: it.billed_qty ?? 0,
          has_return_limit: inventoryUnitMode === "return" && it.remaining_qty != null,
          original_qty: it.original_qty ?? it.qty,
          returned_qty: it.returned_qty ?? 0,
          remaining_qty: it.remaining_qty ?? 0,
          source_invoice_item_id: it.source_invoice_item_id ?? 0,
          is_tax_on_margin: Boolean(it.is_tax_on_margin),
          cost_basis: Number(it.cost_basis) || 0,
          header_discount_per_unit: Number(it.header_discount_per_unit) || 0,
          invoice_item_id: it.invoice_item_id ?? 0,
          bundle_id: it.bundle_id ?? 0,
          bundle_instance_id: it.bundle_instance_id ?? "",
          bundle_name: it.bundle_name ?? "",
          bundle_price: it.bundle_price ?? 0,
          combo_qty: it.bundle_id ? it.qty : 0,
          frozen_margin_snapshot: Boolean(it.frozen_margin_snapshot),
          frozen_product_id: it.product_id ?? 0,
          batch_id: it.batch_id ?? 0,
          batch_no: it.batch_no ?? "",
          unit_ids: Array.isArray(it.unit_ids) && it.unit_ids.length > 0
            ? it.unit_ids
            : it.inventory_unit_id ? [it.inventory_unit_id] : [],
        }, taxMode),
      ),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialItems, isPresetMode, taxMode, inventoryUnitMode]);

  useEffect(() => {
    setRows((prev) =>
      prev.map((row) => {
        // A loaded line keeps its saved rate: only its tax amounts follow the new tax mode.
        const next = forPurchase
          ? row
          : row.rate_loaded || row.sales_rate_source === "manual" || row.sales_rate_source === "mapping" ||
              row.sales_rate_source === "awaiting_content" || row.sales_rate_source === "price_list" ||
              row.sales_rate_source === "saved"
            ? row
            : row.sales_unit_id && Number(row.sales_unit_id) !== Number(salesBaseIds[Number(row.product_id)])
              ? { ...row, rate: salesRateFromBase(row,
                  row.package_content_qty || (salesUnits[Number(row.product_id)]?.find((unit: any) =>
                    Number(unit.unit_id) === Number(row.sales_unit_id))?.default_conversion_factor ?? 1), taxMode) }
              : { ...row, rate: rowRateForTaxMode(row, taxMode) };
        return calcRowWithComponents(next, taxMode);
      }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taxMode, forPurchase, componentsByTax]);

  // Sales Invoice: rows seeded from elsewhere (draft/edit, KOT, quotation)
  // need the product's Tax-on-Margin flag/cost for an accurate preview --
  // load the shared product cache once, then re-run the row maths.
  // Re-render once the shared product cache is loaded so pulled rows can show their stock.
  const [, setStockCacheTick] = useState(0);
  useEffect(() => {
    let alive = true;
    ensureSharedProducts().then(() => {
      if (alive) setStockCacheTick((n) => n + 1);
    });
    return () => {
      alive = false;
    };
  }, []);
  const [marginProductsReady, setMarginProductsReady] = useState(false);
  useEffect(() => {
    if (type !== "billing") return;
    let alive = true;
    ensureSharedProducts().then(() => {
      if (alive) setMarginProductsReady(true);
    });
    return () => {
      alive = false;
    };
  }, [type]);
  useEffect(() => {
    if (!marginProductsReady) return;
    setRows((prev) => prev.map((row) => calcRowWithComponents(row, taxMode)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [marginProductsReady]);

  // Purchase Return from a purchase: linked rows take the amounts the server will save (utils/
  // purchaseReturnSourcePreview.ts mirrors _derive_source_values), so line tax / totals are not recomputed from
  // qty x rate. Tax-inclusive and exclusive purchases read the same saved values. Other types are untouched.
  const withSourceValues = (list: Row[]): Row[] => {
    if (type !== "purchase_return" || !sourceLines?.length) return list;
    const positions: number[] = [];
    const requests: { purchase_item_id: number; qty: number; return_unit_id: number | null }[] = [];
    list.forEach((r, i) => {
      const id = Number(r.purchase_item_id) || 0;
      if (r.selected && Number(r.qty) > 0 && id > 0) {
        positions.push(i);
        // The row's return unit: a converted line may be returned in its frozen base unit (25 KG of a 100 KG Bag).
        // The preview measures it like the server does; the row quantity itself is not changed.
        requests.push({ purchase_item_id: id, qty: Number(r.qty), return_unit_id: Number(r.return_unit_id) || null });
      }
    });
    if (requests.length === 0) return list;
    const { lines } = previewSourceReturn(sourceLines, requests);
    return list.map((r, i) => {
      const v = lines[positions.indexOf(i)];
      if (!v) return r;
      return {
        ...r,
        amount: v.amount,
        dis_amt: v.discount_amount,
        tax_amt: v.tax_amount,
        total: v.total,
        components: splitComponents(v.tax_amount, Number(r.tax_pct) || 0, componentsByTax[Number(r.tax_id) || 0] || [], "purchase"),
      };
    });
  };

  const promotionRows = useMemo<Row[]>(
    () => withSourceValues(historicalInvoice ? historicalInvoiceRows(historicalInvoice) : rows.map((row) => {
      if (type !== "billing" || !offerPreviews) return row;
      const preview = offerPreviews[offerPreviewKey(Number(row.product_id), Number(row.bundle_id) || undefined, String(row.bundle_instance_id || ""), Number(row.sales_unit_id) || undefined)];
      const qty = Number(row.qty) || 0;
      const eligibleQty = Math.min(Number(preview?.eligible_qty) || 0, qty);
      const normalRate = Number(preview?.normal_rate) || Number(row.rate) || 0;
      const offerPercent = Number(preview?.offer_percent) || 0;
      const offerRate = normalRate * (1 - offerPercent / 100);
      if (!preview?.applies || eligibleQty <= 0 || qty <= 0 || normalRate <= 0) {
        // The combo of this row was removed: its price goes back to the normal price, a typed price stays.
        const rate = enteredRate(Number(row.rate) || 0, preview);
        const entered = rate === (Number(row.rate) || 0) ? row : calcRowWithComponents({ ...row, rate }, taxMode);
        if (!row.offer_discount || row.offer_reward) return entered;
        // The loaded discount came from an offer. Until the server answers it is sent as an offer discount, so
        // that saving cannot turn it into a manual one. Once the server says no offer applies, it is removed.
        return preview ? calcRowWithComponents({ ...entered, dis_pct: 0 }, taxMode)
          : { ...row, server_offer_preview: true };
      }
      const discountAmount = (normalRate - offerRate) * eligibleQty;
      const effectivePercent =
        eligibleQty === qty
          ? round4(offerPercent)
          : round4((discountAmount / (normalRate * qty)) * 100);
      return calcRowWithComponents({
        ...row,
        rate: normalRate,
        dis_pct: effectivePercent,
        server_offer_preview: true,
        offer_segments: preview.segments ?? [],
      }, taxMode);
    })),
    // calcRowWithComponents reads tax/component state listed here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [historicalInvoice, rows, offerPreviews, type, taxMode, componentsByTax, marginProductsReady, sourceLines],
  );

  // Sales Invoice / Sales Return, each with its OWN document-level
  // discount: allocated to the lines BEFORE tax with the shared rule in
  // utils/taxCalculation.ts (calcSalesInvoiceLines/allocateHeaderDiscount
  // -- mirror of the backend). `rows` state keeps the editable inputs;
  // this is what every row DISPLAYS (tax, total, taxable base, CGST/SGST
  // split) and what the totals report. null when there is no discount
  // (rows display as calculated).
  //
  // Every invoice-linked return line reverses its frozen original value.
  // Only unlinked lines can receive this return's new header discount.
  const headerAlloc = useMemo(() => {
    if (historicalInvoice) return null;
    const hd = (type === "billing" || type === "sales_return" || type === "service_invoice"
      || ((type === "purchase" || type === "purchase_order") && headerDiscountBeforeTax)) && !isPresetMode
      ? Math.max(Number(headerDiscount) || 0, 0) : 0;
    if (hd <= 0 || promotionRows.length === 0) return null;
    const totalBase = promotionRows.reduce((sum, r) => sum + Math.max(headerDiscountBase({
      qty: r.qty as number, rate: r.rate as number, discount_pct: r.dis_pct as number,
    }), 0), 0);
    const effectiveHd = Math.min(hd, totalBase);
    if (effectiveHd <= 0) return null;

    if (type === "sales_return") {
      const isReversing = (r: Row) => Number(r.source_invoice_item_id) > 0;
      const eligibleIdx = promotionRows.map((_, i) => i).filter((i) => !isReversing(promotionRows[i]));
      if (eligibleIdx.length === 0) return null;
      const eligibleShares = allocateHeaderDiscount(
        eligibleIdx.map((i) =>
          headerDiscountBase({
            qty: promotionRows[i].qty as number, rate: promotionRows[i].rate as number,
            discount_pct: promotionRows[i].dis_pct as number,
          }),
        ),
        hd,
      );
      const shareByIdx = new Array(promotionRows.length).fill(0);
      eligibleIdx.forEach((rowIdx, j) => { shareByIdx[rowIdx] = eligibleShares[j]; });

      const calcRows = promotionRows.map((r, i) =>
        isReversing(r)
          ? calcRowWithComponents(r, taxMode)
          : calcRow(
              r, taxMode, componentsByTax[Number(r.tax_id) || 0] || [], "sales",
              /* marginCostBasis */ null, shareByIdx[i],
            ),
      );
      return {
        hd: effectiveHd,
        rows: calcRows,
        totals: calcSalesInvoiceTotals(
          calcRows.map((r) => {
            const total = Number(r.total) || 0;
            const tax_amt = Number(r.tax_amt) || 0;
            return {
              amount: Number(r.amount) || 0,
              discount_amt: Number(r.dis_amt) || 0,
              net: total - tax_amt,
              tax_amt,
              total,
              taxable_base: Number(r.taxable_base) || 0,
              is_tax_on_margin: Boolean(r.margin_tax_preview),
            };
          }),
          effectiveHd,
          0,
        ),
      };
    }

    const calc = calcSalesInvoiceLines(
      promotionRows.map((r) => {
        const cost = marginCostBasisFor(r);
        return {
          item: { qty: r.qty as number, rate: r.rate as number, discount_pct: r.dis_pct as number, tax_pct: r.tax_pct as number },
          marginCostTotal: cost !== null ? round4(cost * (Number(r.qty) || 0)) : null,
        };
      }),
      taxMode,
      effectiveHd,
    );
    return {
      hd: effectiveHd,
      rows: promotionRows.map((r, i): Row => ({
        ...r,
        tax_amt: calc[i].tax_amt,
        total: calc[i].total,
        taxable_base: calc[i].taxable_base,
        header_discount_amt: calc[i].header_discount_amt,
        components: splitComponents(
          calc[i].tax_amt, Number(r.tax_pct) || 0,
          componentsByTax[Number(r.tax_id) || 0] || [], forPurchase ? "purchase" : "sales",
        ),
      })),
      totals: calcSalesInvoiceTotals(calc, effectiveHd, 0),
    };
    // marginCostBasisFor reads the shared product cache (marginProductsReady)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [historicalInvoice, promotionRows, headerDiscount, headerDiscountBeforeTax, type, isPresetMode, taxMode, componentsByTax, marginProductsReady]);
  const displayRows = headerAlloc ? headerAlloc.rows : promotionRows;

  // ── Expose getItems to parent ─────────────────────────────────────────────
  useEffect(() => {
    if (!onGetItems) return;
    onGetItems(() =>
      displayRows
        .filter(
          (r) =>
            Number(r.product_id) !== 0 &&
            (inventoryUnitMode !== "return" || Number(r.qty) > 0) &&
            (!isPresetMode || (r.selected && Number(r.qty) > 0)),
        )
        .map((r) => ({
          product_id: Number(r.product_id),
          ...(type === "purchase_return" && Number(r.purchase_item_id) > 0
            ? { purchase_item_id: Number(r.purchase_item_id),
                ...(Number(r.return_unit_id) > 0 ? { return_unit_id: Number(r.return_unit_id) } : {}) }
            : {}),
          product_name: String(r.product_name || r.code),
          product_code: String(r.product_code || ""),
          qty: Number(r.qty),
          ...(type === "purchase"
            ? { tracking_mode: String(r.tracking_mode || "quantity") }
            : {}),
          unit: String(r.unit || "Nos"),
          // The source's unit is not matched (yet): saving now would read the line as base units.
          ...(r.unit_required && (r.unit_name_pending || r.unit_not_configured) ? { unit_unresolved: true } : {}),
          ...(purchaseUnitSide && Number(r.purchase_unit_id) > 0
            ? { purchase_unit_id: Number(r.purchase_unit_id),
                ...(purchaseUnits[Number(r.product_id)]?.find((m: any) =>
                    Number(m.unit_id) === Number(r.purchase_unit_id))?.variable_package_size
                  ? { package_content_qty: r.package_content_qty ? String(r.package_content_qty) : undefined }
                  : (purchaseUnits[Number(r.product_id)]?.find((m: any) =>
                      Number(m.unit_id) === Number(r.purchase_unit_id))?.conversion_mode === "EDITABLE"
                    && Number(r.package_content_qty) > 0
                    ? { package_content_qty: String(r.package_content_qty) } : {})) }
            : {}),
          ...(salesUnitSide && Number(r.sales_unit_id) > 0
            ? { sales_unit_id: Number(r.sales_unit_id),
                ...(salesUnits[Number(r.product_id)]?.find((m: any) =>
                    Number(m.unit_id) === Number(r.sales_unit_id))?.variable_package_size
                  ? { package_content_qty: r.package_content_qty ? String(r.package_content_qty) : undefined }
                  : (salesUnits[Number(r.product_id)]?.find((m: any) =>
                      Number(m.unit_id) === Number(r.sales_unit_id))?.conversion_mode === "EDITABLE"
                    && Number(r.package_content_qty) > 0
                    ? { package_content_qty: String(r.package_content_qty) } : {})) }
            : {}),
          rate: Number(r.rate),
          discount_pct: Number(r.dis_pct),
          server_offer_preview: Boolean(r.server_offer_preview),
          ...(r.offer_reward ? { offer_reward: true } : {}),
          ...(r.server_offer_preview && r.offer_segments ? { offer_segments: r.offer_segments } : {}),
          tax_id: Number(r.tax_id) || null,
          tax_pct: Number(r.tax_pct),
          scope: String(r.scope || ""),
          specification: String(r.specification || ""),
          kot_item_id: Number(r.kot_item_id) || 0,
          // Per-component tax breakdown (CGST/SGST/IGST/...), if the
          // selected Tax has Tax Components. [] when it doesn't.
          components: Array.isArray(r.components) ? r.components : [],
          reason: String(r.reason || ""),
          // Offer Campaigns V1 -- 0 sentinel (see Row's value type) means
          // "no source InvoiceItem"; normalized to null here so consumers
          // (SalesReturnItemCreate.source_invoice_item_id) get a real
          // nullable value, not a magic 0.
          source_invoice_item_id: Number(r.source_invoice_item_id) || null,
          // Only a source-linked Purchase Return row carries it; every other page's payload is unchanged.
          ...(Number(r.purchase_item_id) > 0 ? { purchase_item_id: Number(r.purchase_item_id) } : {}),
          invoice_item_id: Number(r.invoice_item_id) || null,
          ...(type === "billing" ? { bundle_id: Number(r.bundle_id) || undefined,
            bundle_instance_id: String(r.bundle_instance_id || "") || undefined,
            bundle_name: String(r.bundle_name || "") || undefined,
            bundle_price: Number(r.bundle_price) || undefined } : {}),
          // Sales Invoice: the row's selected/saved lot. Previously never
          // emitted, so billingPage's batch_id mapping always sent nothing
          // (a reopened invoice lost its batch on re-save). Other page types
          // keep their existing payload unchanged.
          ...((type === "billing" || type === "purchase_return") && Number(r.batch_id) > 0
            ? { batch_id: Number(r.batch_id) }
            : {}),
          // Tax-on-Margin PREVIEW values (print snapshot only). Ignored by
          // the backend, which re-resolves the snapshot authoritatively.
          ...(r.margin_tax_preview
            ? { is_tax_on_margin: true, taxable_base: Number(r.taxable_base) || 0, tax_amt: Number(r.tax_amt) || 0 }
            : {}),
          // Phase 3B -- one entry per physical unit for a serial/imei
          // tracked line; [] (ignored server-side) for everything else.
          units: Array.isArray(r.units) ? r.units : [],
          // Phase 3D -- exact InventoryUnit ids selected for a sale line
          // (inventoryUnitMode="sell" only); undefined everywhere else.
          ...(inventoryUnitMode === "sell"
            ? { unit_ids: Array.isArray((r as any).unit_ids) ? (r as any).unit_ids : [] }
            : {}),
          // Phase 3E.2 -- the single exact InventoryUnit this return line
          // returns (inventoryUnitMode="return" only). A return row's
          // unit_ids always holds at most one id (see
          // handleReturnUnitsSaved above); null/undefined here for a
          // normal quantity-tracked line, matching backend
          // SalesReturnItemCreate.inventory_unit_id's Optional[int].
          ...(inventoryUnitMode === "return"
            ? {
                inventory_unit_id:
                  Array.isArray((r as any).unit_ids) && (r as any).unit_ids.length > 0
                    ? (r as any).unit_ids[0]
                    : null,
              }
            : {}),
        })),
    );
    // onGetItems intentionally excluded -- most callers (billingPage,
    // SalesReturnPage, ...) pass a fresh inline arrow every render, so
    // tracking its identity here means this effect fires every render,
    // calls setState in the parent, triggers a new render, gets a new
    // onGetItems reference, and fires again forever ("Maximum update
    // depth exceeded"). The callback does the same thing regardless of
    // which render's closure it came from, so re-running only when the
    // item data or serialization mode changes is correct and loop-free.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, displayRows, isPresetMode, type, inventoryUnitMode, purchaseUnits]);

  // ── Notify parent of totals (only counts selected rows in preset mode) ───
  useEffect(() => {
    const activeRows = isPresetMode
      ? promotionRows.filter((r) => r.selected && Number(r.qty) > 0)
      : promotionRows;
    const subTotal = activeRows.reduce(
      (sum, r) => {
        if (type === "sales_return") {
          return sum + (Number(r.total) || 0) - (Number(r.tax_amt) || 0);
        }
        const grossAfterDiscount = (Number(r.amount) || 0) - (Number(r.dis_amt) || 0);
        const net = taxMode === "inclusive"
          ? grossAfterDiscount - (Number(r.tax_amt) || 0)
          : grossAfterDiscount;
        return sum + net;
      },
      0,
    );
    const taxAmount = activeRows.reduce(
      (sum, r) => sum + (Number(r.tax_amt) || 0),
      0,
    );
    const total = activeRows.reduce(
      (sum, r) => sum + (Number(r.total) || 0),
      0,
    );
    const taxable = activeRows.reduce((sum, r) => {
      if (!(Number(r.tax_pct) > 0)) return sum;
      if (type === "sales_return") return sum + (Number(r.taxable_base) || 0);
      const grossAfterDiscount = (Number(r.amount) || 0) - (Number(r.dis_amt) || 0);
      const net = taxMode === "inclusive"
        ? grossAfterDiscount - (Number(r.tax_amt) || 0)
        : grossAfterDiscount;
      return sum + (r.margin_tax_preview ? Number(r.taxable_base) || 0 : net);
    }, 0);
    // Sales Invoice with an invoice-level discount: report the allocated
    // figures (headerAlloc above -- same values every row displays).
    let reportedRows: Row[] = activeRows;
    let subTotalOut = subTotal;
    let taxOut = taxAmount;
    let totalOut = total;
    let taxableOut = taxable;
    if (headerAlloc) {
      reportedRows = headerAlloc.rows;
      subTotalOut = headerAlloc.totals.sub_total;
      taxOut = headerAlloc.totals.tax_amount;
      // Items total, before the discount. A purchase payable keeps the 4dp the backend stores (sum of line totals).
      totalOut = (type === "purchase" || type === "purchase_order")
        ? round4(headerAlloc.rows.reduce((s, r) => s + (Number(r.total) || 0), 0) + headerAlloc.hd)
        : round4(headerAlloc.totals.grand_total + headerAlloc.hd);
      taxableOut = headerAlloc.totals.taxable_amount;
    }
    onTotalChange?.(historicalInvoice
      ? historicalInvoice.grand_total + historicalInvoice.discount_amount - historicalInvoice.adjustment_amount
      : totalOut);
    onSubTotalChange?.(historicalInvoice?.sub_total ?? subTotalOut);
    onTaxableChange?.(historicalInvoice
      ? historicalInvoice.items.reduce((sum, item) => sum + Number(item.taxable_base ?? 0), 0)
      : taxableOut);
    onTaxChange?.(historicalInvoice?.tax_amount ?? taxOut);
    onSelectedCountChange?.(activeRows.length);

    if (onTaxRateChange) {
      // Real per-row tax_pct values only -- never averaged/guessed.
      const taxedRates = reportedRows
        .filter((r) => (Number(r.tax_amt) || 0) > 0)
        .map((r) => Number(r.tax_pct) || 0);
      const distinctRates = Array.from(new Set(taxedRates));
      if (distinctRates.length === 0) onTaxRateChange(null);
      else if (distinctRates.length === 1) onTaxRateChange(distinctRates[0]);
      else onTaxRateChange("multiple");
    }

    if (onTaxComponentsChange) {
      // Re-aggregate each row's already-computed components array (see
      // splitComponents/calcRow above) by component_name — no tax math
      // happens here, just summing amounts already calculated once.
      const byName = new Map<string, number>();
      for (const r of reportedRows) {
        const rowComponents = Array.isArray(r.components) ? r.components : [];
        for (const c of rowComponents) {
          const name = String(c.component_name || "");
          if (!name) continue;
          byName.set(name, (byName.get(name) || 0) + (Number(c.component_amount) || 0));
        }
      }
      onTaxComponentsChange(
        Array.from(byName.entries()).map(([component_name, amount]) => ({
          component_name,
          amount: round4(amount),
        })),
      );
    }
  }, [
    historicalInvoice,
    promotionRows,
    onTotalChange,
    onSubTotalChange,
    onTaxableChange,
    onTaxChange,
    onTaxComponentsChange,
    onTaxRateChange,
    onSelectedCountChange,
    isPresetMode,
    headerAlloc,
    taxMode,
  ]);

  // ── Product selected (free-entry mode only) ───────────────────────────────
  // Auto-loads the product's default Purchase/Sales Tax (Tax Master) — the
  // Tax % cell still lets the user override it afterwards via the dropdown.
  // Fields a line takes when it moves to a configured unit: the same rules as the unit dropdown below.
  const unitSwitchPatch = (r: Row, mapping: any, unitId: number, purchaseSide: boolean): Row => {
    const name = units.find((u) => Number(u.id) === unitId)?.name || "";
    const source = (purchaseSide ? mapping?.purchase_price : mapping?.sales_price) != null
      ? "mapping" : mapping?.variable_package_size ? "awaiting_content" : "base";
    return {
      ...(purchaseSide ? { purchase_unit_id: unitId, purchase_rate_source: source }
                       : { sales_unit_id: unitId, sales_rate_source: source }),
      unit: name,
      package_content_qty: "",
      rate: purchaseSide
        ? (mapping?.purchase_price != null ? Number(mapping.purchase_price)
            : mapping?.variable_package_size ? 0
            : purchaseRateFromBase(r.base_purchase_cost, mapping?.default_conversion_factor ?? 1))
        : (mapping?.sales_price != null ? Number(mapping.sales_price)
            : mapping?.variable_package_size ? 0
            : salesRateFromBase(r, mapping?.default_conversion_factor ?? 1, taxMode)),
    };
  };

  // A line whose rate the system set and may set again: not typed by the user, not a combo, not a frozen KOT line
  // and not priced by its batch. A saved unit the product does not have (or whose match is still loading) has no price.
  const isAutoPriced = (r: Row) => Number(r.product_id) > 0 && r.sales_rate_source !== "manual"
    && !(purchaseUnitSide && r.purchase_rate_source === "manual") && !r.bundle_id
    && !r.unit_not_configured && !r.unit_name_pending
    && !Number(r.kot_item_id) && !(Number(r.batch_id) > 0 && r.batch_rate);

  // UOM v3 S13: price-list price for every automatically priced line of this product and unit (null = base unit).
  // The answer is used only while it still fits: a manual edit, a batch rate or another product / unit in the
  // meantime keeps the existing price. Posted documents are never repriced.
  const applyListPrice = (productId: number, unitId: number | null, qty?: number, rowIdx?: number) => {
    const { resolve, taxMode: mode } = listPricing.current;
    if (!LIST_PRICE_TYPES.has(type) || !resolve || !productId || historicalInvoice) return;
    const run = listPriceRun.current;
    resolve({ product_id: productId, unit_id: unitId || null, tax_mode: mode, qty })
      .then((found) => {
        if (run !== listPriceRun.current) return;
        // A list on the other tax basis is skipped: the line keeps its normal price and shows a small notice.
        const skipped = found?.skipped === "tax_basis";
        const usable = !skipped && found != null && Number.isFinite(Number(found.price)) && Number(found.price) >= 0;
        if (usable && found?.price_list_id) onPriceListApplied?.(found.price_list_id);
        setRows((prev) => prev.map((r, i) => {
          if (rowIdx !== undefined && i !== rowIdx) return r;
          if (Number(r.product_id) !== productId || r.rate_loaded || !isAutoPriced(r)) return r;
          // Right after selection the line has no unit yet; the units answer then gives it the base unit. Both mean
          // the base unit here, whichever of the two answers arrives first.
          const base = salesBaseIdsRef.current[productId] || 0;
          if ((Number(r.sales_unit_id) || base) !== (unitId || base)) return r;
          if (!usable) return Boolean(r.list_price_skipped) === skipped ? r : { ...r, list_price_skipped: skipped };
          return calcRowWithComponents({ ...r, rate: Number(found!.price), sales_rate_source: "price_list", list_price_skipped: false }, mode);
        }));
      })
      .catch(() => { /* no list price: the line keeps its normal price */ });
  };

  // A loaded line carries only its saved rate, so its product prices come from the product list. Without the
  // product there is nothing to price from, and the line keeps its saved rate.
  const lacksProductPrices = (r: Row) => Boolean(r.rate_loaded) && !findProductById(Number(r.product_id));
  const withProductPrices = (r: Row): Row => {
    const product = r.rate_loaded ? findProductById(Number(r.product_id)) : undefined;
    return { ...r, rate_loaded: false, ...(product ? {
      selling_price_exc_tax: product.selling_price_exc_tax ?? 0,
      selling_price_inc_tax: product.selling_price_inc_tax ?? 0,
    } : {}) };
  };

  // The line at the price it has without any price list: unit price, or product price x conversion factor.
  const withNormalPrice = (r: Row): Row => {
    if (lacksProductPrices(r)) return r;
    const line = withProductPrices(r);
    const unitId = Number(r.sales_unit_id) || 0;
    if (!unitId || unitId === salesBaseIdsRef.current[Number(r.product_id)]) {
      return { ...line, rate: rowRateForTaxMode(line, taxMode), sales_rate_source: "base" };
    }
    const mapping = salesUnitsRef.current[Number(r.product_id)]?.find((m: any) => Number(m.unit_id) === unitId);
    if (!mapping) return line;
    const content = r.package_content_qty;
    const priced = { ...line, ...unitSwitchPatch(line, mapping, unitId, false), package_content_qty: content };
    return mapping.sales_price == null && Number(content) > 0
      ? { ...priced, rate: salesRateFromBase(line, content, taxMode), sales_rate_source: "base" } : priced;
  };

  // Customer or tax mode changed, or price lists became available: no line may keep a price that belongs to the
  // previous state. Lines go back to their normal price at once, then take the list price that applies now.
  // Opening a saved document sets customer, tax mode and lines together; that is not a change, saved rates stay.
  const customerKey = Number(priceCustomerId) || 0;
  const hasPriceLists = Boolean(resolveListPrice);
  const pricedFor = useRef({ customerKey, taxMode, hasPriceLists, initialItems });
  useEffect(() => {
    const before = pricedFor.current;
    pricedFor.current = { customerKey, taxMode, hasPriceLists, initialItems };
    const customerChanged = before.customerKey !== customerKey;
    if (!customerChanged && before.taxMode === taxMode && before.hasPriceLists === hasPriceLists) return;
    listPriceRun.current += 1;
    if (!SALES_PRICE_TYPES.has(type) || !hasPriceLists || historicalInvoice || before.initialItems !== initialItems) return;
    const reprice = (r: Row) => isAutoPriced(r) && (customerChanged || !r.rate_loaded);
    setRows((prev) => prev.map((r) => {
      if (!reprice(r) || (!r.rate_loaded && r.sales_rate_source !== "price_list")) return r;
      // An offer saved on a loaded line belongs to the previous customer too; the new preview adds its own.
      return calcRowWithComponents({ ...withNormalPrice(r),
        ...(r.offer_discount ? { dis_pct: 0, offer_discount: false } : {}) }, taxMode);
    }));
    rows.forEach((r, i) => {
      if (reprice(r)) applyListPrice(Number(r.product_id), Number(r.sales_unit_id) || null, Number(r.qty) || 1, i);
    });
    // Runs on these changes only; rows and the pricing helpers are read as they are at that moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customerKey, taxMode, hasPriceLists, initialItems]);

  const handleProductSelect = (rowIdx: number, product: any) => {
    if (purchaseUnitSide) loadPurchaseUnits(Number(product.id));
    loadSalesUnits(Number(product.id));
    const defaultTaxId = forPurchase
      ? product.default_purchase_tax_id
      : product.default_sales_tax_id;
    const defaultTaxRate = forPurchase
      ? (product.default_purchase_tax_rate ?? product.purchase_tax_percent ?? 0)
      : (product.default_sales_tax_rate ?? product.sale_tax_percent ?? 0);

    setRows((prev) =>
      prev.map((r, i) => {
        if (i !== rowIdx) return r;
        return calcRowWithComponents({
          ...r,
          product_id: product.id,
          product_name: product.name,
          product_code: product.code ?? "",
          code: product.name,
          item_type: product.item_type ?? "",
          selling_price_exc_tax: product.selling_price_exc_tax ?? 0,
          selling_price_inc_tax: product.selling_price_inc_tax ?? 0,
          rate: forPurchase
            ? (product.purchase_cost ?? 0)
            : saleRateForTaxMode(product, taxMode),
          sales_rate_source: "base",
          rate_loaded: false,
          batch_rate: false,
          offer_discount: false,
          base_purchase_cost: product.purchase_cost ?? 0,
          purchase_rate_source: "base",
          unit: product.unit_name || defaultUnitName,
          purchase_unit_id: 0,
          sales_unit_id: 0,
          package_content_qty: "",
          unit_default_pending: true,
          unit_name_pending: false,
          unit_not_configured: false,
          unit_required: false,
          picked_here: true,
          is_inventory_tracked:
            product.is_inventory_tracked ?? (String(product.item_type || "product").toLowerCase() !== "service"),
          requires_batch: product.requires_batch ?? false,
          // Phase 3B: drives the "Enter Units" action below -- never
          // inferred from category/name, always the product's own
          // stored value (see electronicsUnitPolicyService.py).
          tracking_mode: product.tracking_mode ?? "quantity",
          units: [],
          // A newly-selected product always starts with no batch attached —
          // the user (or POS auto-resolution, for POS specifically) must
          // pick one. Backend rejects save if requires_batch is true and
          // this is still unset (services/inventory/expiryPolicyService.py
          // enforce_batch_required).
          batch_id: 0,
          batch_no: "",
          batch_cost: 0,
          // UOM v3 S9: a sale shows only stock outside non-sellable locations (server field when present).
          stock_qty: (type === "billing" ? product.sellable_stock_qty ?? product.stock_qty : product.stock_qty) ?? "",
          stock_unit: product.stock_unit || product.unit_name || defaultUnitName,
          dis_pct: 0,
          tax_id: defaultTaxId || 0,
          tax_pct: defaultTaxId
            ? defaultTaxRate
            : forPurchase                                    // ✅ fixed
              ? (product.purchase_tax_percent ?? 0)
              : (product.sale_tax_percent ?? 0),
        }, taxMode);
      }),
    );
    applyListPrice(Number(product.id), null);
  };

  // ── Tax overridden from the Tax % dropdown (Tax Master aware) ────────────
  // Load Tax Components step: switching the Tax also switches which
  // components (if any) this line's tax_amt gets split across.
  const handleTaxSelect = (rowIdx: number, taxIdValue: string) => {
    const taxId = Number(taxIdValue) || 0;
    const tax = taxes.find((t) => t.id === taxId);
    const comps = componentsByTax[taxId] || [];
    // Split Tax: the parent Tax's own purchase_rate/sales_rate is no longer
    // meaningful (each component has its own) — the line's effective rate
    // is the sum of the active components' rate for this side instead.
    // Single tax (no components): unchanged, reads the parent Tax's rate.
    const rate =
      comps.length > 0
        ? comps.reduce(
            (sum, c) =>
              sum + (Number(forPurchase ? c.purchase_rate ?? c.rate : c.sales_rate ?? c.rate) || 0),
            0,
          )
        : tax
          ? (forPurchase ? tax.purchase_rate : tax.sales_rate)
          : 0;
    setRows((prev) =>
      prev.map((r, i) => {
        if (i !== rowIdx) return r;
        return calcRowWithComponents({ ...r, tax_id: taxId, tax_pct: rate }, taxMode);
      }),
    );
  };

  const updateRow = (index: number, key: string, value: string | number) => {
    const current = rows[index];
    if (inventoryUnitMode === "return" && current?.has_return_limit && key === "qty" &&
        Number(value) > Number(current.remaining_qty)) {
      toast.error(`Only ${current.remaining_qty} remaining returnable for ${current.product_name || "this item"}`);
    }
    setRows((prev) =>
      prev.map((r, i) => {
        if (i !== index) return r;
        let sanitizedValue: string | number = value;
        if (key === "qty" && value !== "" && Number(value) < 0) {
          sanitizedValue = 0;
        } else if (key === "rate" && value !== "" && Number(value) < 0) {
          sanitizedValue = 0;
        } else if (key === "dis_pct" && value !== "") {
          const pct = Number(value) || 0;
          if (pct < 0) sanitizedValue = 0;
          else if (pct > 100) sanitizedValue = 100;
        }
        // New package content prices the line again, from the product's own price.
        const repriced = salesUnitSide && key === "package_content_qty"
          && (r.sales_rate_source === "base" || r.sales_rate_source === "awaiting_content") && !lacksProductPrices(r);
        let next = { ...(repriced ? withProductPrices(r) : r), [key]: sanitizedValue };
        if (purchaseUnitSide && key === "rate") {
          next.purchase_rate_source = "manual";
        }
        // Any sales document: a manually typed rate is preserved across tax-mode toggles.
        if (!forPurchase && key === "rate") {
          next.sales_rate_source = "manual";
        }
        if (key === "qty" && LIST_PRICE_TYPES.has(type) && resolveListPrice && r.picked_here && Number(r.product_id) > 0
            && !(Number(r.batch_id) > 0) && !r.bundle_id && r.sales_rate_source !== "manual" && r.purchase_rate_source !== "manual") {
          const nextQty = Number(value) || 0;
          if (nextQty > 0) {
            queueMicrotask(() => applyListPrice(Number(r.product_id), Number(r.sales_unit_id || r.entered_unit_id) || null, nextQty, index));
          }
        }
        if (key === "dis_pct") next.offer_discount = false;
        if (repriced) {
          next.rate = salesRateFromBase(next, value, taxMode);
          next.sales_rate_source = Number(value) > 0 ? "base" : "awaiting_content";
        }
        if (purchaseUnitSide && key === "package_content_qty" &&
            (r.purchase_rate_source === "base" || r.purchase_rate_source === "awaiting_content")) {
          next.rate = purchaseRateFromBase(r.base_purchase_cost, value);
          next.purchase_rate_source = Number(value) > 0 ? "base" : "awaiting_content";
        }
        if (isPresetMode && key === "qty") {
          const max = Number(r.max_qty) || 0;
          const clamped = Math.min(Math.max(Number(value) || 0, 0), max);
          next = { ...next, qty: clamped, selected: clamped > 0 };
        }
        if (inventoryUnitMode === "return" && r.has_return_limit && key === "qty") {
          const requested = Number(value) || 0;
          const remaining = Number(r.remaining_qty) || 0;
          next = { ...next, qty: clampReturnQuantity(requested, remaining) };
        }
        return calcRowWithComponents(next, taxMode);
      }),
    );
  };

  const toggleSelected = (index: number) =>
    setRows((prev) =>
      prev.map((r, i) => {
        if (i !== index) return r;
        const nextSelected = !r.selected;
        const max = Number(r.max_qty) || 0;
        return calcRowWithComponents({
          ...r,
          selected: nextSelected,
          qty: nextSelected ? (Number(r.qty) > 0 ? r.qty : max) : 0,
        }, taxMode);
      }),
    );

  // ── Barcode scanner hook (warehouse scanning, Phase 2) ────────────────────
  // Batch barcode first (exact batch, mirrors POS's scan resolution order --
  // docs/BATCH_BARCODE_SCANNING.md), falling back to product barcode.
  const handleBarcodeScanned = async (code: string) => {
    if (type === "billing" && !isPresetMode) {
      const products = await ensureSharedProducts();
      let bundleResolved = false;
      try {
        const response = await getBundleByBarcode(code.trim());
        const bundle = response.data.data;
        bundleResolved = true;
        const components = await prepareBundleComponents(bundle, products, async (id) => {
          const result = await resolveBatchForSale(id);
          return result.data.data;
        });
        const additions = components.map(({ product, qty, batch, ...identity }) => {
          const p = product as typeof product & { default_sales_tax_id?: number; default_sales_tax_rate?: number };
          return calcRowWithComponents({ ...makeEmptyRow(), ...identity,
            product_id: p.id, product_name: p.name || "", product_code: p.code || "",
            code: p.name || "", item_type: p.item_type || "product", qty, combo_qty: qty,
            unit: p.unit_name || defaultUnitName,
            is_inventory_tracked: p.is_inventory_tracked ?? !p.is_non_inventory,
            stock_qty: p.stock_qty ?? "", stock_unit: p.stock_unit || p.unit_name || defaultUnitName,
            tracking_mode: p.tracking_mode || "quantity",
            batch_id: batch?.id || 0, batch_no: batch?.batch_no || "", batch_cost: batch?.purchase_cost || 0,
            tax_id: p.default_sales_tax_id || 0,
            tax_pct: p.default_sales_tax_rate ?? p.sale_tax_percent ?? 0,
          }, taxMode);
        });
        setRows((prev) => [...prev.filter((row) => Number(row.product_id) > 0), ...additions]);
        // Combo lines never go through the item picker, so their sales units were never fetched: the Unit column
        // stayed on "Loading units…" and Save was blocked by "Checking sales unit for <item>".
        [...new Set(components.map(({ product }) => Number(product.id)).filter(Boolean))].forEach(loadSalesUnits);
        toast.success(`${bundle.name} added (${additions.length} items).`);
        return;
      } catch (error) {
        if (bundleResolved || (error as { response?: { status?: number } }).response?.status !== 404) {
          toast.error(error instanceof Error ? error.message : "Combo lookup failed. Try again.");
          return;
        }
      }
    }
    let matchedProductId: number | null = null;
    let matchedProduct: ReturnType<typeof findProductById> | undefined;

    try {
      const res = await getBatchByBarcode(code);
      const batch = res?.data?.data;
      if (batch) {
        matchedProductId = batch.product_id;
        matchedProduct = findProductById(batch.product_id);
      }
    } catch {
      // 404 (or any lookup failure) -- fall through to product-barcode match,
      // same as pos.tsx's handleScan.
    }

    if (matchedProductId == null) {
      const product = findProductByBarcode(code);
      if (!product) {
        toast.error(`Barcode not found: ${code}`);
        return;
      }
      matchedProductId = product.id;
      matchedProduct = product;
    }

    if (isPresetMode) {
      // No "add a new product" concept here -- match against the already-
      // loaded preset rows (e.g. this Purchase's own returnable lines) and
      // select the one that matches, same effect as ticking its checkbox.
      const rowIdx = rows.findIndex((r) => Number(r.product_id) === matchedProductId);
      if (rowIdx === -1) {
        toast.error(`Scanned item isn't in this list: ${code}`);
        return;
      }
      if (!rows[rowIdx].selected) {
        toggleSelected(rowIdx);
      } else {
        toast.success(`${rows[rowIdx].product_name} already selected`);
      }
      return;
    }

    if (!matchedProduct) {
      toast.error(`Barcode not found: ${code}`);
      return;
    }

    let targetIdx = rows.findIndex((r) => !r.product_id || r.product_id === 0);
    if (targetIdx === -1) {
      targetIdx = rows.length;
      setRows((prev) => [...prev, makeEmptyRow()]);
    }
    handleProductSelect(targetIdx, matchedProduct);
  };

  useBarcodeScanner({ onScan: handleBarcodeScanned, enabled: enableBarcodeScanner });

  const addRow = () => {
    const last = rows[rows.length - 1];
    if (last && (!last.product_id || last.product_id === 0)) {
      toast.error("Please choose an item & enter quantity", {
        position: "top-right",
        duration: 2500,
      });
      return;
    }
    if (last && Number(last.qty) <= 0) {
      toast.error("Please enter quantity before adding a new row", {
        position: "top-right",
        duration: 2500,
      });
      return;
    }
    setRows((prev) => [...prev, makeEmptyRow()]);
  };

  // ── Combo rows ────────────────────────────────────────────────────────────
  // A restaurant order's rows keep their frozen price and quantity, so they are not touched here.
  const isComboRow = (r?: Row) => type === "billing" && Number(r?.bundle_id) > 0 && !Number(r?.kot_item_id);

  // A combo's row got quantity `qty` (0 = the part goes); the rules are in changeComboQuantity. A row that leaves the
  // combo is priced like one picked by hand: the item's normal price, then its list price. `finish` takes the changed
  // row out of the table or empties it.
  const changeComboRow = (index: number, qty: number, finish: (list: Row[]) => Row[] = (list) => list) => {
    const part = rows[index];
    const parts = rows.filter((r) => comboKey(r) === comboKey(part));
    const unpriced = parts.find((r) => !findProductById(Number(r.product_id)));
    if (unpriced) {
      // Without the item list the parts keep the combo's price, and the server refuses them unless the combo is whole.
      toast.error(`The normal price of ${String(unpriced.product_name)} is not available, so the combo cannot be split. Remove all of its items.`);
      setRows(finish(rows));
      return;
    }
    const held = Number(part.combo_qty);
    const priceRemoved = declinedOfferCampaignIds.includes(-Number(part.bundle_id));
    const changed = changeComboQuantity(rows, index, held, qty, priceRemoved, (r, left, extra) => {
      const line: Row = { ...r, qty: left, picked_here: true, combo_qty: 0,
        bundle_id: 0, bundle_instance_id: "", bundle_name: "", bundle_price: 0,
        // The extra is a row of its own, not the saved one.
        ...(extra ? { invoice_item_id: 0, frozen_margin_snapshot: false } : {}) };
      // With the combo's price already off, a price or discount typed since then is what the row shows, and stays.
      if (priceRemoved && r.sales_rate_source === "manual") return line;
      return { ...withNormalPrice({ ...line, rate_loaded: true }), batch_rate: false,
        ...(priceRemoved && !r.offer_discount ? {} : { dis_pct: 0, offer_discount: false }) };
    }).map((r) => (rows.includes(r) ? r : calcRowWithComponents(r, taxMode)));
    // The extra goes into the table's empty row, if there is one.
    const empty = changed.length > rows.length ? rows.findIndex((r) => !Number(r.product_id)) : -1;
    const next = finish(empty < 0 ? changed : changed.slice(0, -1).map((r, i) => (i === empty ? changed[rows.length] : r)));
    setRows(next);
    const left = next.map((r, i) => ({ r, i }))
      .filter(({ r }) => !rows.includes(r) && Number(r.product_id) > 0 && !Number(r.bundle_id));
    left.forEach(({ r, i }) => applyListPrice(Number(r.product_id), Number(r.sales_unit_id) || null, Number(r.qty) || 1, i));
    if (priceRemoved || !left.length) return;
    toast(qty > held ? comboExtraMessage(String(part.product_name), held) : comboEndedMessage(String(part.bundle_name || "")),
      { id: "combo-change", icon: "ℹ️" });
  };

  // On leaving the box, not on each key: typing 12 passes through 1.
  const settleComboQty = (index: number) => {
    const row = rows[index];
    if (isComboRow(row) && Number(row.qty) !== Number(row.combo_qty)) changeComboRow(index, Number(row.qty) || 0);
  };

  const deleteRow = (index: number) => {
    const without = (list: Row[]) => list.length === 1 ? [makeEmptyRow()] : list.filter((_, i) => i !== index);
    if (isComboRow(rows[index])) changeComboRow(index, 0, without);
    else setRows(without);
  };

  const clearRow = (index: number) => {
    const cleared = (list: Row[]) => list.map((r, i) => (i === index ? makeEmptyRow() : r));
    if (isComboRow(rows[index])) changeComboRow(index, 0, cleared);
    else setRows(cleared);
  };

  const fmt = (v: string | number | boolean) =>
    typeof v === "number" ? v.toFixed(currencyDecimals()) : String(v);

  return (
    <div className="space-y-0">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
        {isPresetMode ? (
          <span className="text-xs text-gray-400">
            Select items above to add them to this return.
          </span>
        ) : onCreateItemClick && canCreateItem ? (
          <button
            type="button"
            onClick={onCreateItemClick}
            className="flex items-center gap-1 text-sm font-semibold text-[#0146AD] transition-opacity hover:opacity-80"
          >
            <span className="text-lg leading-none">+</span>
            {createItemLabel}
          </button>
        ) : (
          <span />
        )}

        {toolbarRight && <div className="ml-auto">{toolbarRight}</div>}
      </div>

      <div className="border border-gray-200 rounded-t-lg overflow-x-auto">
        <table className="w-full text-xs min-w-max border-separate border-spacing-0">
          <thead>
            <tr className="bg-[#f0f4fa] text-gray-500 text-[11px] font-semibold uppercase tracking-wide">
              {!isPresetMode && (
                <th className={`${STICKY_NUM_CELL} bg-[#f0f4fa] px-2 py-2 text-left border-b border-r border-gray-200`}>
                  #
                </th>
              )}
              {cols.map((col) =>
                col.isAction || col.isSelect ? (
                  col.isSelect ? (
                    <th
                      key={col.key}
                      className="px-3 py-2 text-left w-8 border-b border-r border-gray-200"
                    >
                      ✓
                    </th>
                  ) : null
                ) : (
                  <th
                    key={col.key}
                    className={`px-3 py-2 text-left border-b border-r border-gray-200 ${col.width ?? ""} ${
                      col.inputType === "product" ? `${isPresetMode ? STICKY_ITEM_CELL_FIRST : STICKY_ITEM_CELL} bg-[#f0f4fa]` : ""
                    }`}
                  >
                    {col.label}
                  </th>
                ),
              )}
              {!isPresetMode && (
                <th className="px-3 py-2 w-14 border-b border-gray-200" />
              )}
            </tr>
          </thead>

          <tbody>
            {/* ── Preset mode: loading / empty states ───────────────────── */}
            {isPresetMode && loadingPreset && (
              <tr>
                <td
                  colSpan={cols.length}
                  className="px-3 py-8 text-center text-gray-400 border-b border-gray-200"
                >
                  {loadingMessage}
                </td>
              </tr>
            )}
            {isPresetMode && !loadingPreset && rows.length === 0 && (
              <tr>
                <td
                  colSpan={cols.length}
                  className="px-3 py-8 text-center text-gray-400 border-b border-gray-200"
                >
                  {emptyMessage}
                </td>
              </tr>
            )}

            {(!isPresetMode || (!loadingPreset && rows.length > 0)) &&
              (historicalInvoice ? <HistoricalInvoiceRows invoice={historicalInvoice} columns={cols} /> : displayRows.map((row, rowIdx) => (
                <tr
                  key={rowIdx}
                  className={`hover:bg-blue-50/30 transition-colors ${isPresetMode && row.selected ? "bg-blue-50/40" : ""}`}
                >
                  {!isPresetMode && (
                    <td className={`${STICKY_NUM_CELL} bg-white px-2 py-1.5 text-gray-400 text-[11px] border-b border-r border-gray-200`}>
                      {rowIdx + 1}
                    </td>
                  )}

                  {cols.map((col) => {
                    if (col.isSelect) {
                      return (
                        <td
                          key={col.key}
                          className="px-3 py-1.5 border-b border-r border-gray-200"
                        >
                          <input
                            type="checkbox"
                            checked={Boolean(row.selected)}
                            onChange={() => toggleSelected(rowIdx)}
                            className="w-4 h-4"
                          />
                        </td>
                      );
                    }

                    if (col.isAction) return null;

                    const val = row[col.key] ?? "";

                    const isSourceLockedReturnCol =
                      type === "purchase_return" &&
                      Boolean(row.purchase_item_id) &&
                      (col.key === "rate" || col.key === "dis_pct");

                    if (col.readOnly || isSourceLockedReturnCol) {
                      return (
                        <td
                          key={col.key}
                          className="px-3 py-1.5 text-gray-400 text-right border-b border-r border-gray-200 bg-gray-50"
                        >
                          {fmt(val as number)}
                        </td>
                      );
                    }

                    if (col.inputType === "product") {
                      if (isPresetMode) {
                        return (
                          <td
                            key={col.key}
                            className={`${STICKY_ITEM_CELL_FIRST} bg-white px-3 py-1.5 border-b border-r border-gray-200 min-w-[160px]`}
                          >
                            <div className="font-medium text-gray-700">
                              {row.product_name}
                            </div>
                            {row.sub_label ? (
                              <div className="text-[10px] text-gray-400">
                                {String(row.sub_label)}
                              </div>
                            ) : row.product_code ? (
                              <div className="text-[10px] text-gray-400">
                                {row.product_code}
                              </div>
                            ) : null}
                          </td>
                        );
                      }
                      const hasSelectedProduct = Number(row.product_id || 0) !== 0;
                      const productLabel = [
                        row.product_name || row.code,
                        row.product_code,
                      ]
                        .filter(Boolean)
                        .join(" - ");
                      const productOffers = type === "billing" && hasSelectedProduct
                        ? offersForProduct(cartPromotionPreviews, Number(row.product_id), String(row.product_name || ""), Number(row.qty || 0))
                        : [];
                      // Out-of-stock red only applies to stock-tracked items —
                      // Service items never carry stock, so they stay neutral.
                      // Rows seeded from a pull / loaded draft carry no stock_qty: read it
                      // (and the tracked flag) from the shared product cache, and stay
                      // neutral while the stock is unknown instead of showing red.
                      const itemColorClass = isRowOutOfStock(row, hasSelectedProduct
                        ? findProductById(Number(row.product_id))
                        : undefined)
                        ? "text-red-600"
                        : "text-slate-700";
                      return (
                        <td
                          key={col.key}
                          className={`${STICKY_ITEM_CELL} bg-white px-1 py-1 border-b border-r border-gray-200`}
                        >
                          {hasSelectedProduct ? (
                            <div className="flex min-h-7 items-center justify-between gap-2 px-2 text-sm">
                              <div className="min-w-0">
                                <div className="flex min-w-0 items-center gap-1">
                                  <span className={`min-w-0 truncate font-medium ${itemColorClass}`}>
                                    {productLabel}
                                  </span>
                                  <ProductOfferIndicator
                                    productName={String(row.product_name || row.code || "Item")}
                                    offers={productOffers}
                                    declinedCampaignIds={declinedOfferCampaignIds}
                                    onToggle={onToggleCartPromotion}
                                    currency={offerCurrency}
                                  />
                                </div>
                                {Number(row.billed_qty || 0) > 0 ? (
                                  <div className="text-[11px] text-orange-600">
                                    Ordered {Number(row.ordered_qty || 0)} · Billed{" "}
                                    {Number(row.billed_qty || 0)} · Remaining{" "}
                                    {Math.max(Number(row.ordered_qty || 0) - Number(row.billed_qty || 0), 0)}
                                  </div>
                                ) : null}
                                {inventoryUnitMode === "return" && row.has_return_limit ? (
                                  <SalesReturnQuantityInfo
                                    original_qty={Number(row.original_qty)}
                                    returned_qty={Number(row.returned_qty)}
                                    remaining_qty={Number(row.remaining_qty)}
                                  />
                                ) : null}
                              </div>
                              <button
                                type="button"
                                onClick={() => clearRow(rowIdx)}
                                className="shrink-0 rounded px-1 text-lg font-semibold leading-none text-slate-500 hover:bg-slate-100 hover:text-red-600"
                                aria-label="Clear item"
                              >
                                x
                              </button>
                            </div>
                          ) : (
                            <ProductSearchInput
                              value={String(val)}
                              forPurchase={forPurchase}
                              locationStock={catalogLocationId ? locationStockCatalog : undefined}
                              stockLocationName={catalogLocationName}
                              stockUnavailable={locationStockUnavailable}
                              onBarcode={type === "billing" && !isPresetMode ? handleBarcodeScanned : undefined}
                              serviceOnly={type === "service_invoice"}
                              onSelect={(product) =>
                                handleProductSelect(rowIdx, product)
                              }
                            />
                          )}
                        </td>
                      );
                    }

                    if (col.inputType === "select" && col.key === "unit") {
                      if (type === "purchase_return" && Number(row.purchase_item_id) > 0 &&
                          Number(row.entered_unit_id) > 0 && Number(row.base_unit_id) > 0 &&
                          Number(row.entered_unit_id) !== Number(row.base_unit_id) && row.base_unit_name) {
                        const baseSelected = Number(row.return_unit_id) === Number(row.base_unit_id);
                        return <td key={col.key} className="border-b border-r border-gray-200 px-2 py-1 text-xs">
                          <select aria-label={`Return unit for ${String(row.product_name)}`}
                            value={Number(row.return_unit_id) || Number(row.entered_unit_id)}
                            onChange={(event) => {
                              const useBase = Number(event.target.value) === Number(row.base_unit_id);
                              setRows((prev) => prev.map((r, i) => i !== rowIdx ? r : calcRowWithComponents({
                                ...r,
                                return_unit_id: useBase ? Number(r.base_unit_id) : Number(r.entered_unit_id),
                                unit: useBase ? String(r.base_unit_name) : String(r.source_unit_name),
                                max_qty: useBase ? Number(r.returnable_base_qty) : Number(r.source_returnable_qty),
                                rate: useBase ? Number(r.source_rate) / Number(r.source_conversion_factor) : Number(r.source_rate),
                                conversion_factor: useBase ? 1 : r.source_conversion_factor,
                                qty: 0,
                                selected: false,
                              }, taxMode)));
                            }} className="w-full rounded border border-slate-200 bg-white px-1 py-1">
                            <option value={Number(row.entered_unit_id)}>{String(row.source_unit_name)} (purchased)</option>
                            <option value={Number(row.base_unit_id)}>{String(row.base_unit_name)} (partial return)</option>
                          </select>
                          {row.package_content_qty && <span className="block text-[10px] text-slate-500">
                            Original content: {String(row.package_content_qty)} {String(row.base_unit_name)} per {String(row.source_unit_name)}
                          </span>}
                          <span className="block text-[10px] text-slate-500">
                            Remaining: {baseSelected ? String(row.returnable_base_qty) : String(row.source_returnable_qty)} {String(row.unit)}
                          </span>
                        </td>;
                      }
                      if ((type === "sales_return" && Number(row.source_invoice_item_id) > 0) ||
                          (type === "purchase_return" && Number(row.purchase_item_id) > 0)) {
                        return <td key={col.key} className="border-b border-r border-gray-200 px-2 py-1 text-xs text-slate-700">
                          <span>{String(row.unit || "Unit")}</span>
                          {row.package_content_qty ? <span className="block text-[10px] text-slate-500">Original content: {String(row.package_content_qty)} base units</span> : null}
                          {Array.isArray(row.batch_allocations) && row.batch_allocations.length > 0 ?
                            <span className="block text-[10px] text-slate-500">Original batches: {row.batch_allocations.map((a: any) => `#${a.batch_id} (${a.base_qty})`).join(", ")}</span> : null}
                        </td>;
                      }
                      const selectable = purchaseUnitSide || salesUnitSide;
                      const eligible = purchaseUnitSide ? purchaseUnits[Number(row.product_id)]
                        : salesUnitSide ? salesUnits[Number(row.product_id)] : undefined;
                      const baseId = purchaseUnitSide ? purchaseBaseIds[Number(row.product_id)]
                        : salesBaseIds[Number(row.product_id)];
                      if (selectable && Number(row.product_id) > 0 && eligible === undefined) {
                        return <td key={col.key} className="px-2 py-1 text-xs text-slate-500 border-b border-r border-gray-200">Loading units…</td>;
                      }
                      if (selectable && eligible?.length === 0 && baseId) {
                        return <td key={col.key} className="px-2 py-1 text-xs text-red-600 border-b border-r border-gray-200">No {purchaseUnitSide ? "purchase" : "sales"} units enabled</td>;
                      }
                      if (eligible?.length) {
                        const selectedId = Number(purchaseUnitSide ? row.purchase_unit_id : row.sales_unit_id);
                        const selected = eligible.find((m: any) => Number(m.unit_id) === selectedId);
                        // UOM v3 S2/S4: Editable units use the line content when given, else the default factor.
                        const editable = selected?.conversion_mode === "EDITABLE";
                        const factor = selected?.variable_package_size || (editable && Number(row.package_content_qty) > 0)
                          ? Number(row.package_content_qty) : Number(selected?.default_conversion_factor ?? 1);
                        const basePreview = Number(row.qty) * factor;
                        const baseRate = factor > 0 && factor !== 1 && Number(row.rate) > 0 ? Number(row.rate) / factor : null;
                        return (
                          <td key={col.key} className="px-1 py-1 border-b border-r border-gray-200 min-w-36">
                            <select aria-label={purchaseUnitSide ? "Purchase unit" : "Sales unit"} value={selectedId || ""}
                              onChange={(e) => {
                                const unitId = Number(e.target.value);
                                const mapping = eligible.find((m: any) => Number(m.unit_id) === unitId);
                                if (salesUnitSide) {
                                  // This unit is priced from the product's own price: without one the line is left as it is.
                                  if (mapping?.sales_price == null && !mapping?.variable_package_size
                                      && !Number(row.selling_price_exc_tax) && !Number(row.selling_price_inc_tax)
                                      && !findProductById(Number(row.product_id))) {
                                    toast.error("This item's price is not available, so the unit was not changed.");
                                    return;
                                  }
                                  // A combo holds base units only: a row in another unit is not part of it any more.
                                  if (isComboRow(row) && unitId !== Number(baseId)) changeComboRow(rowIdx, Number(row.combo_qty));
                                  applyListPrice(Number(row.product_id), unitId);
                                  setRows((prev) => prev.map((r, i) => {
                                    if (i !== rowIdx) return r;
                                    const priced = withProductPrices(r);
                                    return calcRowWithComponents({
                                      ...priced, unit_default_pending: false, unit_name_pending: false,
                                      unit_not_configured: false,
                                      // A saved offer discount belongs to the old unit; the preview adds the new one.
                                      ...(r.offer_discount && !r.offer_reward ? { dis_pct: 0, offer_discount: false } : {}),
                                      ...unitSwitchPatch(priced, mapping, unitId, false) }, taxMode);
                                  }));
                                  return;
                                }
                                setRows((prev) => prev.map((r, i) => i === rowIdx
                                  ? calcRowWithComponents({ ...r, rate_loaded: false,
                                      ...unitSwitchPatch(r, mapping, unitId, true) }, taxMode)
                                  : r));
                              }} className="w-full rounded border border-slate-200 bg-white px-1 py-1 text-xs">
                              <option value="" disabled>{!(namedUnitSide || row.unit_required) || !row.unit ? "Select unit"
                                : row.unit_not_configured ? `${String(row.unit)} (not set up for this item)` : String(row.unit)}</option>
                              {eligible.map((m: any) => <option key={m.unit_id} value={m.unit_id}>
                                {units.find((u) => Number(u.id) === Number(m.unit_id))?.name || `Unit ${m.unit_id}`}
                              </option>)}
                            </select>
                            {selected?.variable_package_size && <input type="number" min="0" step="any" required
                              aria-label="Base unit content per package" placeholder="Content per package"
                              value={String(row.package_content_qty ?? "")}
                              onChange={(e) => updateRow(rowIdx, "package_content_qty", e.target.value)}
                              className="mt-1 w-full rounded border border-slate-200 px-1 py-1 text-xs" />}
                            {editable && !selected?.variable_package_size && <input type="number" min="0" step="any"
                              aria-label="Actual content per package" placeholder={`Content (default ${selected?.default_conversion_factor})`}
                              value={String(row.package_content_qty ?? "")}
                              onChange={(e) => updateRow(rowIdx, "package_content_qty", e.target.value)}
                              className="mt-1 w-full rounded border border-slate-200 px-1 py-1 text-xs" />}
                            {baseRate !== null && Number.isFinite(baseRate) &&
                              <span className="block text-[10px] text-slate-500" data-testid="base-unit-rate">
                                = {formatMoney(baseRate)}/{String(row.base_unit_name || "base unit")}
                              </span>}
                            {purchaseUnitSide && selected?.variable_package_size && !Number(row.package_content_qty) &&
                              <span className="block text-[10px] text-red-600">Enter actual content to suggest rate per {String(row.unit || "package")}</span>}
                            {salesUnitSide && selected?.variable_package_size && !Number(row.package_content_qty) &&
                              <span className="block text-[10px] text-red-600">Enter package content</span>}
                            {(salesUnitSide || purchaseUnitSide) && Number.isFinite(basePreview) && basePreview > 0 &&
                              <span className="block text-[10px] text-slate-500" data-testid="base-qty-preview">
                                Approx. base qty: {basePreview} {String(row.base_unit_name || "")}
                              </span>}
                            {type === "billing" && row.is_inventory_tracked !== false &&
                              (salesStockLocationId ? Number.isFinite(locationStock[Number(row.product_id)]) : row.stock_qty !== "") &&
                              <span className={`block text-[10px] ${basePreview > (salesStockLocationId
                                ? locationStock[Number(row.product_id)] : Number(row.stock_qty)) ? "text-red-600" : "text-slate-500"}`}>
                                Available: {String(salesStockLocationId ? locationStock[Number(row.product_id)] : row.stock_qty)} {String(row.stock_unit || "base units")}
                                {basePreview > (salesStockLocationId ? locationStock[Number(row.product_id)] : Number(row.stock_qty)) ? " · Insufficient stock" : ""}
                              </span>}
                          </td>
                        );
                      }
                      if (namedUnitSide) {
                        // No product yet, or a product without a unit setup: only its own unit, never the system list.
                        return <td key={col.key} className="px-3 py-1 text-xs border-b border-r border-gray-200">
                          {String(val || defaultUnitName)}
                        </td>;
                      }
                      return (
                        <td
                          key={col.key}
                          className="px-1 py-1 border-b border-r border-gray-200"
                        >
                          <UnitSelect
                            value={String(val || defaultUnitName)}
                            units={units}
                            onChange={(name) => updateRow(rowIdx, col.key, name)}
                          />
                        </td>
                      );
                    }

                    if (col.key === "tax_pct" && !isPresetMode) {
                      const hasSelectedProduct = Number(row.product_id || 0) !== 0;
                      return (
                        <td
                          key={col.key}
                          className="px-1 py-1 border-b border-r border-gray-200"
                        >
                          {hasSelectedProduct && taxes.length > 0 ? (
                            <select
                              value={String(row.tax_id || "")}
                              onChange={(e) => handleTaxSelect(rowIdx, e.target.value)}
                              title={
                                !isUnmappedTaxLine(row)
                                  ? undefined
                                  : flagUnmappedTax
                                    ? "This line carries VAT but is not mapped to a Tax Master entry. Select the Tax."
                                    : "Tax rate comes from the item. No Tax Master entry is selected."
                              }
                              className={`w-full border-0 px-2 py-1 text-xs focus:outline-none ${
                                (flagUnmappedTax && isUnmappedTaxLine(row)) ? "bg-amber-50 font-medium text-amber-800" : "bg-transparent"
                              }`}
                            >
                              {/* A line that carries VAT is never shown as "No Tax": until a Tax is selected it is
                                  explicitly unmapped (its VAT would otherwise post to a legacy tax ledger). */}
                              {isUnmappedTaxLine(row) ? (
                                <option value="">
                                  {flagUnmappedTax
                                    ? `Unmapped tax (${Number(row.tax_pct)}%) - select Tax`
                                    : `${Number(row.tax_pct)}% (unmapped)`}
                                </option>
                              ) : (
                                <option value="">No Tax</option>
                              )}
                              {taxes.map((tax) => (
                                <option key={tax.id} value={tax.id}>
                                  {tax.tax_name} (
                                  {forPurchase ? tax.purchase_rate : tax.sales_rate}
                                  {tax.calculation_type === "percentage" ? "%" : ""})
                                </option>
                              ))}
                            </select>
                          ) : (
                            <input
                              type="number"
                              value={val as string | number}
                              onChange={(e) => updateRow(rowIdx, col.key, Number(e.target.value))}
                              className="w-full border-0 bg-transparent px-2 py-1 text-xs text-right focus:outline-none"
                            />
                          )}
                        </td>
                      );
                    }

                    if (col.key === "qty" && (isPresetMode || inventoryUnitMode === "return" && row.has_return_limit)) {
                      return (
                        <td
                          key={col.key}
                          className="px-1 py-1 border-b border-r border-gray-200"
                        >
                          <input
                            type="number"
                            min={0}
                            max={Number(isPresetMode ? row.max_qty : row.remaining_qty) || 0}
                            step="any"
                            disabled={Boolean(row.has_return_limit) && Number(row.remaining_qty) <= 0}
                            aria-label={inventoryUnitMode === "return" ? `Current return quantity for ${row.product_name || "item"}` : undefined}
                            value={val as number}
                            onChange={(e) =>
                              updateRow(rowIdx, col.key, Number(e.target.value))
                            }
                            className="w-full border-0 bg-transparent px-2 py-1 text-xs text-right focus:outline-none"
                          />
                          {(type === "purchase_return" || type === "sales_return") && Number(row.conversion_factor) > 0 ? (
                            <div className="px-2 text-right text-[10px] text-slate-500">
                              ≈ {Number(val || 0) * Number(row.conversion_factor)} base units
                            </div>
                          ) : null}
                        </td>
                      );
                    }

                    if (purchaseUnitSide && col.key === "rate") {
                      return <td key={col.key} className="px-1 py-1 border-b border-r border-gray-200">
                        <input type="number" min="0" step="any"
                          aria-label={`Purchase rate per ${String(row.unit || "selected unit")}`}
                          value={val as string | number}
                          onChange={(e) => updateRow(rowIdx, "rate", Number(e.target.value))}
                          className="w-full border-0 bg-transparent px-2 py-1 text-xs text-right focus:outline-none" />
                        <span className="block px-2 text-right text-[10px] text-slate-500">
                          {row.purchase_rate_source === "base" && Number(row.purchase_unit_id) !== Number(purchaseBaseIds[Number(row.product_id)])
                            ? `Based on ${String(row.base_purchase_cost)} per base unit; rate per ${String(row.unit)}`
                            : `Rate per ${String(row.unit || "selected unit")}`}
                        </span>
                      </td>;
                    }
                    // While an offer prices the line, a typed price or discount would be replaced by the offer's.
                    const offerLocked = type === "billing" && Boolean(row.server_offer_preview)
                      && (col.key === "rate" || col.key === "dis_pct");
                    return (
                      <td
                        key={col.key}
                        className="px-1 py-1 border-b border-r border-gray-200"
                      >
                        <input
                          type={col.inputType === "number" ? "number" : "text"}
                          value={val as string | number}
                          disabled={offerLocked}
                          title={offerLocked ? "From the offer. Remove the offer to change it." : undefined}
                          onChange={(e) =>
                            updateRow(
                              rowIdx,
                              col.key,
                              col.inputType === "number"
                                ? Number(e.target.value)
                                : e.target.value,
                            )
                          }
                          onBlur={col.key === "qty" ? () => settleComboQty(rowIdx) : undefined}
                          className={`w-full border-0 bg-transparent px-2 py-1 text-xs focus:outline-none
                            disabled:cursor-not-allowed disabled:text-gray-500
                            placeholder:text-gray-300 ${col.inputType === "number" ? "text-right" : ""}`}
                        />
                        {col.key === "rate" && row.sales_rate_source === "price_list" &&
                          <span className="block px-2 text-right text-[10px] text-blue-600" data-testid="price-list-rate">
                            Price list
                          </span>}
                        {col.key === "rate" && row.list_price_skipped && row.sales_rate_source !== "price_list"
                          && row.sales_rate_source !== "manual" &&
                          <span className="block px-2 text-right text-[10px] text-amber-600" data-testid="price-list-skipped"
                            title={taxMode === "inclusive"
                              ? "This bill includes tax but the customer's price list excludes it, so the item's normal price is used."
                              : "This bill excludes tax but the customer's price list includes it, so the item's normal price is used."}>
                            List skipped: tax basis differs
                          </span>}
                      </td>
                    );
                  })}

                  {!isPresetMode && (
                    <td className="px-2 py-1 text-right border-b border-gray-200">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => deleteRow(rowIdx)}
                          className="text-red-400 hover:text-red-600 p-1 rounded hover:bg-red-50 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setSpecRowIdx(rowIdx)}
                          className={`relative p-1 rounded transition-colors ${row.specification ? "text-[#0146AD] hover:bg-blue-50" : "text-gray-400 hover:text-gray-600 hover:bg-gray-100"}`}
                          title="Specification"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          {row.specification && (
                            <span className="absolute top-0 right-0 w-1.5 h-1.5 rounded-full bg-[#0146AD]" />
                          )}
                        </button>
                        <button
                          onClick={() => openBatchFlow(rowIdx)}
                          disabled={!row.product_id}
                          className={`relative p-1 rounded transition-colors disabled:opacity-30 disabled:cursor-not-allowed ${row.batch_no ? "text-[#0146AD] hover:bg-blue-50" : (row as any).requires_batch ? "text-red-500 hover:bg-red-50" : "text-gray-400 hover:text-gray-600 hover:bg-gray-100"}`}
                          title={
                            row.batch_no
                              ? "Batch Details"
                              : (row as any).requires_batch
                                ? "Batch required for this product — click to select"
                                : "Batch Details"
                          }
                        >
                          <Layers className="w-3.5 h-3.5" />
                          {row.batch_no && (
                            <span className="absolute top-0 right-0 w-1.5 h-1.5 rounded-full bg-[#0146AD]" />
                          )}
                          {!row.batch_no && (row as any).requires_batch && (
                            <span className="absolute top-0 right-0 w-1.5 h-1.5 rounded-full bg-red-500" />
                          )}
                        </button>
                        {allowUnitEntry &&
                          (row as any).tracking_mode &&
                          (row as any).tracking_mode !== "quantity" && (() => {
                            const required = Number(row.qty) || 0;
                            const entered = Array.isArray((row as any).units) ? (row as any).units.length : 0;
                            const complete = required > 0 && entered === required;
                            return (
                              <button
                                onClick={() => openUnitsFlow(rowIdx)}
                                disabled={!row.product_id}
                                className={`relative p-1 rounded transition-colors disabled:opacity-30 disabled:cursor-not-allowed ${complete ? "text-[#0146AD] hover:bg-blue-50" : "text-red-500 hover:bg-red-50"}`}
                                title={
                                  complete
                                    ? `${entered}/${required} units entered`
                                    : `Enter ${(row as any).tracking_mode === "imei" ? "IMEI" : "Serial Number"} for ${required} unit(s) — ${entered}/${required} entered`
                                }
                              >
                                <Hash className="w-3.5 h-3.5" />
                                <span className={`absolute top-0 right-0 w-1.5 h-1.5 rounded-full ${complete ? "bg-[#0146AD]" : "bg-red-500"}`} />
                              </button>
                            );
                          })()}
                        {allowUnitSelection &&
                          (row as any).tracking_mode &&
                          (row as any).tracking_mode !== "quantity" && (() => {
                            const isReturn = inventoryUnitMode === "return";
                            const selectedCount = Array.isArray((row as any).unit_ids)
                              ? (row as any).unit_ids.length
                              : 0;
                            const complete = selectedCount > 0 && selectedCount === (Number(row.qty) || 0);
                            return (
                              <button
                                onClick={() => (isReturn ? openReturnUnitsFlow(rowIdx) : openSellUnitsFlow(rowIdx))}
                                disabled={!row.product_id}
                                className={`relative p-1 rounded transition-colors disabled:opacity-30 disabled:cursor-not-allowed ${complete ? "text-[#0146AD] hover:bg-blue-50" : "text-red-500 hover:bg-red-50"}`}
                                title={
                                  complete
                                    ? `${selectedCount} unit(s) selected`
                                    : `Select the exact ${(row as any).tracking_mode === "imei" ? "IMEI" : "Serial Number"} unit(s) being ${isReturn ? "returned" : "sold"}`
                                }
                              >
                                <Hash className="w-3.5 h-3.5" />
                                <span className={`absolute top-0 right-0 w-1.5 h-1.5 rounded-full ${complete ? "bg-[#0146AD]" : "bg-red-500"}`} />
                              </button>
                            );
                          })()}
                      </div>
                    </td>
                  )}
                </tr>
              )))}
            {type === "billing" && !historicalInvoice && rewardDisplayLines.map((display) => (
              <BillingRewardRow key={display.line.preview_key} {...display} />
            ))}
          </tbody>
        </table>
      </div>

      <div className="border border-t-0 border-gray-200 rounded-b-lg px-3 py-2 flex items-center justify-between bg-white">
        {historicalInvoice ? <span className="text-xs text-slate-500">Historical invoice lines are read-only.</span> : isPresetMode ? (
          <span className="text-xs text-gray-400">
            Selected rows are included in this document.
          </span>
        ) : (
          <button
            type="button"
            onClick={addRow}
            className="flex items-center gap-1.5 text-xs font-semibold text-[#0146AD] transition-opacity hover:opacity-80"
          >
            <span className="flex h-5 w-5 items-center justify-center rounded-full border-2 border-[#0146AD] text-sm leading-none">
              +
            </span>
            Add New Row
          </button>
        )}
        <span className="text-xs text-gray-500 font-medium border border-[#0146AD] px-3 py-1 rounded">
          {isPresetMode
            ? `Selected : ${rows.filter((r) => r.selected && Number(r.qty) > 0).length} Nos`
            : (() => {
                const active = rows.filter((r) => Number(r.qty) > 0);
                if (active.length === 0) return "Total Items : 0";
                const qtySum = round4(active.reduce((s, r) => s + (Number(r.qty) || 0), 0));
                const units = Array.from(new Set(active.map((r) => String(r.unit || "Nos"))));
                return units.length === 1
                  ? `Total Items : ${qtySum} ${units[0]}`
                  : `Total Items : ${active.length} items (${qtySum})`;
              })()}
        </span>
      </div>

      {specRowIdx !== null && (
        <SpecificationModal
          content={String(rows[specRowIdx]?.specification || "")}
          onDone={(html) => {
            setRows((prev) =>
              prev.map((r, i) => (i === specRowIdx ? { ...r, specification: html } : r)),
            );
            setSpecRowIdx(null);
          }}
          onClose={() => setSpecRowIdx(null)}
        />
      )}

      <BatchSelectionModal
        open={batchStep === "selection"}
        onClose={closeBatchFlow}
        onCreateNew={() => setBatchStep("create")}
        onSelectExisting={() => setBatchStep("existing")}
      />

      <BatchPickerModal
        open={batchStep === "existing"}
        onClose={closeBatchFlow}
        productId={batchRowIdx !== null ? Number(rows[batchRowIdx]?.product_id) || null : null}
        productName={batchRowIdx !== null ? String(rows[batchRowIdx]?.product_name || "") : ""}
        onSelect={handleBatchPicked}
      />

      <NewBatchModal
        open={batchStep === "create"}
        onClose={closeBatchFlow}
        onBack={allowCreateBatch ? () => setBatchStep("selection") : undefined}
        productId={batchRowIdx !== null ? Number(rows[batchRowIdx]?.product_id) || null : null}
        productName={batchRowIdx !== null ? String(rows[batchRowIdx]?.product_name || "") : ""}
        taxPercent={batchRowIdx !== null ? Number(rows[batchRowIdx]?.tax_pct) || 0 : 0}
        defaultPurchaseCost={batchRowIdx !== null ? Number(rows[batchRowIdx]?.rate) || 0 : 0}
        onCreated={handleBatchPicked}
      />

      <NewInventoryUnitsModal
        open={unitsRowIdx !== null}
        onClose={closeUnitsFlow}
        productName={unitsRowIdx !== null ? String(rows[unitsRowIdx]?.product_name || "") : ""}
        trackingMode={unitsRowIdx !== null ? ((rows[unitsRowIdx] as any)?.tracking_mode === "imei" ? "imei" : "serial") : "serial"}
        requiredQty={unitsRowIdx !== null ? Number(rows[unitsRowIdx]?.qty) || 0 : 0}
        existingUnits={unitsRowIdx !== null ? (rows[unitsRowIdx] as any)?.units : undefined}
        onSave={handleUnitsSaved}
      />

      <SelectInventoryUnitsModal
        open={sellUnitsRowIdx !== null}
        onClose={closeSellUnitsFlow}
        productId={sellUnitsRowIdx !== null ? Number(rows[sellUnitsRowIdx]?.product_id) || null : null}
        productName={sellUnitsRowIdx !== null ? String(rows[sellUnitsRowIdx]?.product_name || "") : ""}
        trackingMode={sellUnitsRowIdx !== null ? ((rows[sellUnitsRowIdx] as any)?.tracking_mode === "imei" ? "imei" : "serial") : "serial"}
        existingUnitIds={sellUnitsRowIdx !== null ? (rows[sellUnitsRowIdx] as any)?.unit_ids : undefined}
        locationId={inventoryUnitLocationId}
        requireLocationMatch
        onSave={handleSellUnitsSaved}
      />

      <SelectInventoryUnitsModal
        open={returnUnitsRowIdx !== null}
        onClose={closeReturnUnitsFlow}
        mode="return"
        productId={returnUnitsRowIdx !== null ? Number(rows[returnUnitsRowIdx]?.product_id) || null : null}
        productName={returnUnitsRowIdx !== null ? String(rows[returnUnitsRowIdx]?.product_name || "") : ""}
        trackingMode={returnUnitsRowIdx !== null ? ((rows[returnUnitsRowIdx] as any)?.tracking_mode === "imei" ? "imei" : "serial") : "serial"}
        existingUnitIds={returnUnitsRowIdx !== null ? (rows[returnUnitsRowIdx] as any)?.unit_ids : undefined}
        invoiceItemId={
          returnUnitsRowIdx !== null
            ? Number((rows[returnUnitsRowIdx] as any)?.source_invoice_item_id) || null
            : null
        }
        onSave={handleReturnUnitsSaved}
      />
    </div>
  );
}
