import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import RightDrawer from "../common/RightDrawer";
import CategoryForm from "./CategoryForm";
import UnitForm from "./unitiForm";
import { createCategory, getParentCategories } from "../../services/creations/categoryService";
import { createUnit, getParentUnits } from "../../services/creations/unitService";
import { getStockLocations } from "../../services/creations/stockLocationService";
import { getKitchens } from "../../services/creations/kotMasterService";
import { getAllTaxes } from "../../services/creations/taxService";
import {
  getBarcodeSeries,
  previewBarcodeSeriesCode,
} from "../../services/creations/barcodeSeriesService";
import { getResponseList } from "../../utils/apiResponse";
import { renderBarcodeIntoSvg } from "../../utils/barcodeRender";
import { calcMarginTaxAmounts } from "../../utils/taxCalculation";
import { getTenantCurrency } from "../../utils/printCompanyProfile";
import { formatMoney } from "../../utils/currency";
import { tenantToday } from "../../utils/timezoneFormat";
import { formatDisplayDate } from "../../utils/localDate";
import { getTenantTaxProfile } from "../../utils/taxLabels";
import { useAuthStore } from "../../store/authStore";
import { PRICE_LOCKED_TITLE, canChangePrices } from "../../utils/pricePermission";
import { canWrite } from "../../utils/permissionAliases";
import { apiErrorMessage } from "../../utils/apiError";
import InfoTooltip from "../common/InfoTooltip";
import SearchableSelect from "../common/SearchableSelect";
import Select from "../common/Select";
// @ts-expect-error UOM v3 unit picker is authored in JavaScript; its props are typed at each call site.
import UnitQuantityPicker from "../inventory/UnitQuantityPicker";
import { currencyDecimals } from "../../utils/money";

// ─── Types ────────────────────────────────────────────────────────────────────

type MainTab = "GENERAL" | "ADDITIONAL";
type SubTab = "PRICING" | "OPENING" | "STOCK" | "ELECTRONICS" | "IMAGE";
// How this product's barcode was assigned. Drives which controls show and
// what barcode_source gets sent to the server — the server re-validates
// this itself, this is just the UX front for it.
type BarcodeMode = "NONE" | "COMPANY" | "MANUAL" | "ERP";

export interface OpeningStockRow {
  id?: number;
  location_id: number;
  unit_id: number;
  quantity: number;
  purchase_cost: number;
  // Business-effective accounting date (calendar date, "YYYY-MM-DD"); null/absent = legacy row.
  effective_date?: string | null;
  units?: Array<{
    serial_number?: string | null;
    imei1?: string | null;
    imei2?: string | null;
  }>;
  location_label?: string;
  unit_label?: string;
  // UOM v3 S5: content per unit for an Editable / Variable unit; the server converts the row to the base
  // unit when the product is saved. base_qty_preview is display only (server preview, edit mode).
  package_content_qty?: string | null;
  base_qty_preview?: string | null;
}

// Portion/Size grid row (Distinct-SKU bulk create/edit, 2026-09-03) — one
// entry per sibling SKU (Quarter/Half/Full). `id` is present only when
// editing an already-saved sibling; absent for a brand-new size being
// added to the group. Matching by id (not label) on save lets a manager
// rename a size's label without the backend losing track of which DB row
// it corresponds to.
export interface ProductVariantRow {
  id?: number;
  label: string;
  sort_order: number;
  is_base_variant: boolean;
  purchase_cost: number;
  selling_price_exc_tax: number;
  selling_price_inc_tax: number;
  min_selling_rate: number;
  max_selling_rate: number;
  code: string | null;
}

// ─── Electronics Details (Phase 2 -- Product Create/Edit only) ────────────────
// Mirrors backend schemas/inventory/productSchema.py's ElectronicsDetailIn
// + models/inventory/electronics_types.py. Adding a new Electronics
// Product Type or a new spec label for an existing one is a change ONLY
// here (ELECTRONICS_TYPE_FIELDS) -- no migration, no backend change,
// since key_specifications is a free-form JSON blob on the server.
export interface ElectronicsDetailsState {
  product_type: string;
  brand: string;
  model: string;
  model_number: string;
  country_of_origin: string;
  color: string;
  variant: string;
  warranty_period: string;
  warranty_type: string;
  key_specifications: Record<string, string>;
}

const DEFAULT_ELECTRONICS_DETAILS: ElectronicsDetailsState = {
  product_type: "",
  brand: "",
  model: "",
  model_number: "",
  country_of_origin: "",
  color: "",
  variant: "",
  warranty_period: "",
  warranty_type: "",
  key_specifications: {},
};

const ELECTRONICS_PRODUCT_TYPE_LABELS: Record<string, string> = {
  mobile_phone: "Mobile Phone",
  laptop: "Laptop",
  tv: "TV",
  home_appliance: "Home Appliance",
  accessories: "Accessories",
  other: "Other",
};

// Per-Product-Type Key Specifications -- which labeled inputs to show,
// written into electronics_details.key_specifications as plain
// label -> value pairs. Empty list (Accessories/Other) means only the
// common fields (Brand/Model/Warranty/...) apply -- no IMEI, no forced
// specs, matching "don't force fields that don't apply."
const ELECTRONICS_TYPE_FIELDS: Record<string, { key: string; label: string }[]> = {
  mobile_phone: [
    { key: "ram", label: "RAM" },
    { key: "storage", label: "Storage" },
    { key: "network", label: "Network / SIM Type" },
    { key: "imei_slots", label: "IMEI Slots" },
  ],
  laptop: [
    { key: "processor", label: "Processor" },
    { key: "ram", label: "RAM" },
    { key: "storage", label: "Storage" },
    { key: "screen_size", label: "Screen Size" },
    { key: "gpu", label: "GPU" },
    { key: "os", label: "Operating System" },
  ],
  tv: [
    { key: "screen_size", label: "Screen Size" },
    { key: "display_type", label: "Display Type" },
    { key: "resolution", label: "Resolution" },
    { key: "smart_tv", label: "Smart TV" },
  ],
  home_appliance: [
    { key: "capacity", label: "Capacity" },
    { key: "energy_rating", label: "Energy Rating" },
  ],
  accessories: [],
  other: [],
};

// Suggested Tracking Mode per Product Type -- applied automatically the
// first time a Product Type is picked, but never overrides a Tracking
// Mode the user already changed by hand (see trackingModeTouched below,
// same "manual override wins" convention as showInKotTouched).
const ELECTRONICS_TRACKING_SUGGESTION: Record<string, string> = {
  mobile_phone: "imei",
  laptop: "serial",
  tv: "serial",
  home_appliance: "serial",
  accessories: "quantity",
  other: "quantity",
};

export interface ProductFormPayload {
  item_type: string;
  category_id: number | null;
  name: string;
  code: string;
  local_name: string;
  manufacturer_name: string;
  unit_id: number | null;
  barcode: string;
  barcode_type: string;
  barcode_series_id: number | null;
  barcode_source: string | null;
  is_non_inventory: boolean;
  is_tax_on_margin: boolean;  // ✅ new
  show_in_kot: boolean;
  kitchen_id: number | null;
  requires_kitchen: boolean;
  sale_tax_percent: number;
  purchase_tax_percent: number;
  default_purchase_tax_id: number | null;
  default_sales_tax_id: number | null;
  hsn_sac_code: string | null;
  purchase_cost: number;
  margin_percent: number;
  margin_amount: number;
  selling_price_exc_tax: number;
  selling_price_inc_tax: number;
  mrp?: number | null;
  min_selling_rate: number;
  max_selling_rate: number;
  min_stock_qty: number;
  max_stock_qty: number;
  reorder_level: number;
  stock_unit_id: number | null;
  expiry_date: string | null;
  requires_batch: boolean;
  variant_group_key: string | null;
  variant_label: string | null;
  variant_sort_order: number | null;
  is_base_variant: boolean;
  image_url: string | null;
  specifications: string;
  tracking_mode: string;
  electronics_details: {
    product_type: string | null;
    brand: string | null;
    model: string | null;
    model_number: string | null;
    country_of_origin: string | null;
    color: string | null;
    variant: string | null;
    warranty_period: number | null;
    warranty_type: string | null;
    key_specifications: Record<string, string> | null;
  } | null;
  opening_stocks: Omit<OpeningStockRow, "location_label" | "unit_label">[];
  // Non-null only when "This item comes in multiple sizes" is checked --
  // the parent (AddProductPage) branches to the bulk-variant endpoints
  // (createProductVariantGroup / updateProductVariantGroup) instead of the
  // single create/update endpoints whenever this is set. `variant_group_key`
  // is null on a brand-new group (server generates it) and set when editing
  // an existing one.
  variantGroup: {
    variant_group_key: string | null;
    variants: ProductVariantRow[];
  } | null;
}

interface ProductFormProps {
  mode?: "create" | "edit";
  initialData?: any;
  setFormData?: (data: ProductFormPayload) => void;
  /** A form opened for one kind of item (the Service Invoice's Create Item) starts on it. */
  defaultItemType?: "service";
}

export const DEFAULT = {
  item_type: "product",
  category_id: "",
  name: "",
  code: "",
  local_name: "",
  manufacturer_name: "",
  unit_id: "",
  barcode: "",
  barcode_type: "Code128",
  is_non_inventory: false,
  // Tax-on-Margin is opt-in: new products default to OFF. The old default
  // (true) is how legacy products got the flag unintentionally; migration
  // 20260923_tax_on_margin_snapshots reset those (audit table
  // products_tax_on_margin_legacy_20260923).
  is_tax_on_margin: false,
  show_in_kot: true, // shown in the KOT (kitchen) grid by default
  kitchen_id: "", // which station preps this item — see kot_kitchens
  requires_kitchen: true, // false = direct-service (bottled water etc.): no kitchen, no KDS/ticket
  sale_tax_percent: "0",  // ✅ changed from sale_tax_id
  purchase_tax_percent: "0", // ✅ changed from purchase_tax_id
  default_purchase_tax_id: "",
  default_sales_tax_id: "",
  hsn_sac_code: "",
  purchase_cost: "0",
  margin_percent: "0",
  margin_amount: "0",
  selling_price_exc_tax: "0",
  selling_price_inc_tax: "0",
  mrp: "",
  min_selling_rate: "0",
  max_selling_rate: "0",
  min_stock_qty: "0",
  max_stock_qty: "0",
  reorder_level: "0",
  stock_unit_id: "",
  expiry_date: "",
  requires_batch: false,
  variant_group_key: "",
  variant_label: "",
  variant_sort_order: "",
  is_base_variant: false,
  image_url: "",
  specifications: "",
  tracking_mode: "quantity",
};

const toNumber = (value: unknown) => parseFloat(String(value ?? "")) || 0;

// Given the Tax Master currently selected (by id, "" = None) and a rate the
// user just hand-typed into Sale Tax (%) / Purchase Tax (%), decide whether
// that master selection should be kept or cleared. Selecting a master sets
// the rate field to match it; if the user then edits the rate so it no
// longer matches, the master id must not silently keep pointing at a rate
// that isn't what's saved -- see the Product Pricing audit (Tax Master vs
// manual rate consistency). Shared by both Sales Tax and Purchase Tax so
// the rule can't drift between the two.
export type TaxMasterOption = {
  id: number | string;
  sales_rate?: number | string | null;
  purchase_rate?: number | string | null;
};

export const resolveTaxMasterIdAfterManualRate = (
  taxes: TaxMasterOption[],
  currentMasterId: string,
  newRateValue: string,
  rateKey: "sales_rate" | "purchase_rate",
): string => {
  if (!currentMasterId) return currentMasterId;
  const selected = taxes.find((t) => String(t.id) === currentMasterId);
  const masterRate = selected ? toNumber(selected[rateKey]) : null;
  if (masterRate === null || masterRate !== toNumber(newRateValue)) {
    return "";
  }
  return currentMasterId;
};

// Tax-on-Margin eligibility (2026-09-23). Billing now honours the flag
// (backend services/billing/marginTaxService.py), so the checkbox is live
// for stock goods. Service and Non-Inventory items have no acquisition
// cost to take a margin over, so the flag is never on for them -- same
// rule the backend enforces on save and at billing time.
export const isTaxOnMarginAllowed = (itemType: string, isNonInventory: boolean): boolean =>
  String(itemType || "product").toLowerCase() !== "service" && !isNonInventory;

// Save-side guard: never submits true for an ineligible item, whatever the
// form state says (e.g. flag ticked, then item switched to Service).
export const resolveSaveTimeTaxOnMargin = (
  itemType: string,
  isNonInventory: boolean,
  currentFormValue: boolean,
): boolean => Boolean(currentFormValue) && isTaxOnMarginAllowed(itemType, isNonInventory);

// Commercial below-cost indicator (NOT a validation error -- selling below
// cost is allowed). Returns null when selling >= cost or cost is 0, else the
// expected loss amount and percent of cost (never NaN/Infinity).
export const belowCostInfo = (
  sellingExc: number | string,
  purchaseCost: number | string,
): { loss: number; lossPct: number } | null => {
  const sell = Number(sellingExc) || 0;
  const cost = Number(purchaseCost) || 0;
  if (cost <= 0 || sell >= cost) return null;
  const loss = cost - sell;
  return { loss, lossPct: (loss / cost) * 100 };
};
const percentString = (value: number) => String(parseFloat((value || 0).toFixed(2)));
const moneyString = (value: number) => String(parseFloat((value || 0).toFixed(currencyDecimals())));

// ─── Portion/Size grid (Distinct-SKU model, 2026-09-03) ────────────────────
// Local, string-backed mirror of ProductVariantRow (same string-input
// convention as `form`/DEFAULT above) plus a client-only `_removed` flag.
// A row with an `id` that gets "removed" isn't spliced out of the array --
// it's marked and greyed out with an Undo, since the backend might reject
// the removal (size already used in an invoice/KOT/etc — see
// update_product_variant_group's guard) and silently vanishing a row the
// manager can't get back would be worse than an extra click to undo.
interface VariantRowState {
  id?: number;
  label: string;
  sort_order: number;
  is_base_variant: boolean;
  purchase_cost: string;
  selling_price_exc_tax: string;
  selling_price_inc_tax: string;
  min_selling_rate: string;
  max_selling_rate: string;
  code: string;
  _removed?: boolean;
}

const makeDefaultVariantRows = (): VariantRowState[] => [
  { label: "Quarter", sort_order: 0, is_base_variant: false, purchase_cost: "0", selling_price_exc_tax: "0", selling_price_inc_tax: "0", min_selling_rate: "0", max_selling_rate: "0", code: "" },
  { label: "Half", sort_order: 1, is_base_variant: true, purchase_cost: "0", selling_price_exc_tax: "0", selling_price_inc_tax: "0", min_selling_rate: "0", max_selling_rate: "0", code: "" },
  { label: "Full", sort_order: 2, is_base_variant: false, purchase_cost: "0", selling_price_exc_tax: "0", selling_price_inc_tax: "0", min_selling_rate: "0", max_selling_rate: "0", code: "" },
];

// Simplified single-pass version of calculatePricing's Selling Exc <-> Inc
// derivation, applied per grid row against the SHARED sale_tax_percent /
// is_tax_on_margin (Margin %/Amount aren't tracked per-row in the grid --
// only Purchase Cost + the two Selling Price fields, which is enough for
// the "cheapest fit" distinct-SKU model this feature already committed to).
const deriveVariantPrice = (
  row: VariantRowState,
  changed: "exc" | "inc",
  taxPct: number,
  taxOnMargin: boolean,
): VariantRowState => {
  const cost = Math.max(toNumber(row.purchase_cost), 0);
  const taxFactor = 1 + taxPct / 100;
  if (changed === "inc") {
    const inc = toNumber(row.selling_price_inc_tax);
    const exc = taxOnMargin
      ? calcMarginTaxAmounts(inc, cost, taxPct, "inclusive").net
      : taxFactor !== 0 ? inc / taxFactor : inc;
    return { ...row, selling_price_exc_tax: moneyString(exc) };
  }
  const exc = toNumber(row.selling_price_exc_tax);
  const inc = taxOnMargin
    ? calcMarginTaxAmounts(exc, cost, taxPct, "exclusive").total
    : exc + (exc * taxPct) / 100;
  return { ...row, selling_price_inc_tax: moneyString(inc) };
};

// ─── Two-way pricing calculation ───────────────────────────────────────────
// Purchase Cost, Margin %, Margin Amount, Selling Price (Exc), Selling Price
// (Inc) all stay in sync no matter which one the user edits. `changedField`
// tells us which field is the source of truth for this pass, so every other
// field is derived from it — a single derivation per keystroke, so there's
// no feedback loop between fields.
//
// Tax always comes from `sale_tax_percent`, which mirrors the rate of the
// product's Default Sales Tax (Tax Master) — see the default_sales_tax_id
// handler below, which keeps the two in sync.
// Selling (Exc) -> Selling (Inc). Tax-on-margin taxes only the POSITIVE
// margin (never negative tax, e.g. Cost 100 / Exc 90 => Inc 90); normal
// items tax the full selling price. Commercial Margin Amount/% elsewhere
// stay the true (possibly negative) figures.
const sellingIncFromExc = (sellingExc: number, cost: number, taxPct: number, taxOnMargin: boolean) =>
  taxOnMargin
    ? calcMarginTaxAmounts(sellingExc, cost, taxPct, "exclusive").total
    : sellingExc + (sellingExc * taxPct) / 100;

export const calculatePricing = (next: typeof DEFAULT, changedField?: string) => {
  // Cost/margin % never get rewritten while the user is mid-keystroke on
  // them — only the *other*, derived fields get formatted values written
  // back, matching the pass-through-the-edited-field convention below.
  const cost = Math.max(toNumber(next.purchase_cost), 0);
  const taxPct = toNumber(next.sale_tax_percent);
  const taxOnMargin = next.is_tax_on_margin;
  const taxFactor = 1 + taxPct / 100;

  let marginPct = toNumber(next.margin_percent);
  let marginAmount = toNumber(next.margin_amount);
  let sellingExc = toNumber(next.selling_price_exc_tax);
  let sellingInc = toNumber(next.selling_price_inc_tax);

  const derived: Partial<typeof DEFAULT> = {};

  switch (changedField) {
    case "selling_price_inc_tax": {
      // Cascade backward: Selling Inc -> Selling Exc -> Margin Amount -> Margin %
      if (taxOnMargin) {
        // Tax-on-margin: tax only on max(Inc - Cost, 0), shared calculator
        // with billing (utils/taxCalculation.ts). At/below cost => no tax,
        // so Exc == Inc and the commercial margin stays negative.
        sellingExc = calcMarginTaxAmounts(sellingInc, cost, taxPct, "inclusive").net;
        marginAmount = sellingExc - cost;
      } else {
        sellingExc = taxFactor !== 0 ? sellingInc / taxFactor : sellingInc;
        marginAmount = sellingExc - cost;
      }
      // Negative margin (selling below cost) is a mathematically valid,
      // intentionally allowed state -- no backend/business rule forbids it
      // (see the Product Pricing audit). Clamping it to 0 here while the
      // typed field kept showing the real negative value was the bug; now
      // every derived field reflects the same negative margin consistently.
      marginPct = cost > 0 ? (marginAmount / cost) * 100 : 0;
      derived.margin_percent = percentString(marginPct);
      derived.margin_amount = moneyString(marginAmount);
      derived.selling_price_exc_tax = moneyString(sellingExc);
      break;
    }
    case "selling_price_exc_tax": {
      marginAmount = sellingExc - cost;
      marginPct = cost > 0 ? (marginAmount / cost) * 100 : 0;
      sellingInc = sellingIncFromExc(sellingExc, cost, taxPct, taxOnMargin);
      derived.margin_percent = percentString(marginPct);
      derived.margin_amount = moneyString(marginAmount);
      derived.selling_price_inc_tax = moneyString(sellingInc);
      break;
    }
    case "margin_amount": {
      marginPct = cost > 0 ? (marginAmount / cost) * 100 : 0;
      sellingExc = cost + marginAmount;
      sellingInc = sellingIncFromExc(sellingExc, cost, taxPct, taxOnMargin);
      derived.margin_percent = percentString(marginPct);
      derived.selling_price_exc_tax = moneyString(sellingExc);
      derived.selling_price_inc_tax = moneyString(sellingInc);
      break;
    }
    // margin_percent, purchase_cost, sale_tax_percent, is_tax_on_margin,
    // and initial load all recompute forward from Purchase Cost + Margin %.
    // Negative Margin % is allowed through as-is (see the negative-margin
    // note above) instead of being silently clamped to 0.
    default: {
      marginAmount = (cost * marginPct) / 100;
      sellingExc = cost + marginAmount;
      sellingInc = sellingIncFromExc(sellingExc, cost, taxPct, taxOnMargin);
      derived.margin_amount = moneyString(marginAmount);
      derived.selling_price_exc_tax = moneyString(sellingExc);
      derived.selling_price_inc_tax = moneyString(sellingInc);
      break;
    }
  }

  return { ...next, ...derived };
};

const calculateServicePricing = (
  next: typeof DEFAULT,
  changed: "tax" | "exc" | "inc" = "exc",
) => {
  const saleTaxPct = toNumber(next.sale_tax_percent);
  const divisor = 1 + saleTaxPct / 100;
  const exc =
    changed === "inc"
      ? toNumber(next.selling_price_inc_tax) / (divisor || 1)
      : toNumber(next.selling_price_exc_tax);
  const inc =
    changed === "inc"
      ? toNumber(next.selling_price_inc_tax)
      : exc * divisor;

  return {
    ...next,
    purchase_cost: "0",
    purchase_tax_percent: "0",
    margin_percent: "0",
    margin_amount: "0",
    selling_price_exc_tax: moneyString(exc),
    selling_price_inc_tax: moneyString(inc),
    is_non_inventory: true,
  };
};

export default function ProductForm({
  mode = "create",
  initialData,
  setFormData,
  defaultItemType,
}: ProductFormProps) {
  const [mainTab, setMainTab] = useState<MainTab>("GENERAL");
  const [subTab, setSubTab] = useState<SubTab>("PRICING");
  // Starting on Service sets what choosing "Service" in Item Type would set.
  const [form, setForm] = useState(() => defaultItemType === "service"
    ? { ...DEFAULT, item_type: "service", is_non_inventory: true, is_tax_on_margin: false, show_in_kot: false }
    : DEFAULT);
  // Tenant currency symbol for the non-blocking below-cost note.
  const [currencySymbol, setCurrencySymbol] = useState("");
  useEffect(() => {
    let alive = true;
    getTenantCurrency()
      .then((sym) => {
        if (alive) setCurrencySymbol(sym || "");
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  // Tracks whether the user manually toggled "Show in KOT". Once touched,
  // switching Item Type must NEVER silently change the checkbox again
  // (business rule: manual overrides are preserved).
  const [showInKotTouched, setShowInKotTouched] = useState(false);
  const [openingStocks, setOpeningStocks] = useState<OpeningStockRow[]>([]);
  // Electronics Details (Phase 2) -- separate state, mirrors the
  // openingStocks / variantRows convention, since it's a nested object
  // only relevant when the selected category is Electronics (see
  // isElectronics below).
  const [electronicsDetails, setElectronicsDetails] = useState<ElectronicsDetailsState>(
    () => DEFAULT_ELECTRONICS_DETAILS,
  );
  const [trackingModeTouched, setTrackingModeTouched] = useState(false);
  // Portion/Size grid (Distinct-SKU model) -- see ProductVariantRow above.
  const [portionEnabled, setPortionEnabled] = useState(false);
  const [variantGroupKeyForEdit, setVariantGroupKeyForEdit] = useState<string | null>(null);
  const [variantRows, setVariantRows] = useState<VariantRowState[]>(() => makeDefaultVariantRows());
  const [openCategory, setOpenCategory] = useState(false);
  const [openUnit, setOpenUnit] = useState(false);
  const [categoryFormKey, setCategoryFormKey] = useState(0);
  const [unitFormKey, setUnitFormKey] = useState(0);
  const [unitFormData, setUnitFormData] = useState<{
    name?: string;
    short_name?: string;
    alternate_name?: string;
    parent_unit?: string;
    conversion?: string;
    category?: string;
  } | null>(null);
  const [creatingUnit, setCreatingUnit] = useState(false);
  const [creatingCategory, setCreatingCategory] = useState(false);
  const [categoryFormData, setCategoryFormData] = useState<{
    name?: string;
    local_name?: string;
    parent_category?: string;
    image?: string;
    category_type?: string;
  } | null>(null);

  // ── Dropdown data ───────────────────────────────────────────────────────────
  const [categories, setCategories] = useState<any[]>([]);
  const [units, setUnits] = useState<any[]>([]);
  const [kitchens, setKitchens] = useState<any[]>([]);
  // staff_role==null (pre-existing accounts / non-User-tier logins) counts
  // as admin, matching backend roleGuard._staff_role() default.
  const staffRole = useAuthStore((state) => state.staffRole);
  const canPrice = canChangePrices(useAuthStore((state) => state.role), useAuthStore((state) => state.permissions));
  const businessCategory = useAuthStore((state) => state.businessCategory);
  const canCreateCategory = useAuthStore((state) => canWrite(state.role, state.permissions, "CATEGORY"));
  const canUseElectronics = businessCategory === "HYPERMARKET";
  const isRestaurantOrCafe = businessCategory === "RESTAURANT" || businessCategory === "CAFE";
  const isAdminStaff = !staffRole || staffRole === "admin";
  const [taxes, setTaxes] = useState<any[]>([]);
  const [barcodeSeries, setBarcodeSeries] = useState<any[]>([]);
  const [selectedSeriesId, setSelectedSeriesId] = useState("");
  const [generatingBarcode, setGeneratingBarcode] = useState(false);
  const [barcodeMode, setBarcodeMode] = useState<BarcodeMode>("NONE");
  // The barcode value/source as loaded from the server on edit — used so
  // switching modes and back doesn't lose or fabricate anything, and so a
  // no-op save (mode never touched) sends back exactly what came in.
  const [originalBarcode, setOriginalBarcode] = useState<{
    barcode: string;
    barcode_source: string | null;
    barcode_series_id: number | null;
  } | null>(null);
  const [barcodeCopied, setBarcodeCopied] = useState(false);
  // Renders the exact value that will be saved -- same jsBarcode helper the
  // Barcode Designer/Print label uses (utils/barcodeRender.ts) -- so what's
  // shown here matches what /settings/barcode encodes for this same item,
  // never a separate decorative/sample barcode.
  const barcodeSvgRef = useRef<SVGSVGElement | null>(null);

  // Electronics Details only apply to a physical Product (not Service /
  // Raw Material) whose selected Category is marked category_type ===
  // "electronics" (see CategoryForm.tsx). Recomputed every render from
  // already-loaded `categories` -- no extra fetch.
  const selectedCategory = categories.find(
    (c) => String(c.id) === form.category_id,
  );
  const isElectronics =
    canUseElectronics &&
    form.item_type === "product" &&
    !portionEnabled &&
    selectedCategory?.category_type === "electronics";

  const loadCategories = async () => {
    try {
      const res = await getParentCategories();
      setCategories(getResponseList(res));
    } catch (err) {
      console.error("Failed to load categories", err);
    }
  };

  const loadUnits = async () => {
    try {
      const res = await getParentUnits();
      setUnits(getResponseList(res));
    } catch (err) {
      console.error("Failed to load units", err);
    }
  };

  const handleCreateCategory = async () => {
    const name = categoryFormData?.name?.trim();
    if (!name) {
      toast.error("Category Name is required.");
      return;
    }
    setCreatingCategory(true);
    try {
      const response = await createCategory({
        name,
        local_name: categoryFormData?.local_name || "",
        parent_category: categoryFormData?.parent_category || "",
        image: categoryFormData?.image || "",
        category_type: categoryFormData?.category_type || null,
      });
      const created = response?.data?.data ?? response?.data;
      await loadCategories();
      if (created?.id) {
        setForm((current) => ({ ...current, category_id: String(created.id) }));
      }
      toast.success("Category created");
      setOpenCategory(false);
      setCategoryFormData(null);
      setCategoryFormKey((key) => key + 1);
    } catch (error: unknown) {
      toast.error(apiErrorMessage(error, "Failed to create category"));
    } finally {
      setCreatingCategory(false);
    }
  };

  const handleCreateUnit = async () => {
    const name = unitFormData?.name?.trim();
    const shortName = unitFormData?.short_name?.trim();
    const conversion = unitFormData?.conversion?.trim();
    if (!name || !shortName || !conversion) {
      toast.error("Unit name, short name, and conversion factor are required");
      return;
    }
    setCreatingUnit(true);
    try {
      const response = await createUnit({
        name,
        short_name: shortName,
        alternate_name: unitFormData?.alternate_name?.trim() || null,
        parent_unit: unitFormData?.parent_unit?.trim() || null,
        conversion,
        category: unitFormData?.category || "QUANTITY",
      });
      const created = response?.data;
      await loadUnits();
      if (created?.id) {
        setForm((current) => ({ ...current, unit_id: String(created.id) }));
      }
      toast.success("Unit created");
      setOpenUnit(false);
      setUnitFormData(null);
      setUnitFormKey((key) => key + 1);
    } catch (error: unknown) {
      toast.error(apiErrorMessage(error, "Failed to create unit"));
    } finally {
      setCreatingUnit(false);
    }
  };

  const loadKitchens = async () => {
    try {
      const res = await getKitchens();
      const list = getResponseList(res) as any[];
      setKitchens(list);
      // A new kitchen item with no station cannot go on a KOT ("Kitchen assignment missing"). With exactly
      // one kitchen there is nothing to choose, so preselect it; the owner can still change or clear it.
      if (mode === "create" && list.length === 1) {
        setForm((prev) =>
          prev.kitchen_id || prev.requires_kitchen === false || prev.item_type === "service"
            ? prev
            : { ...prev, kitchen_id: String(list[0].id) },
        );
      }
    } catch (err) {
      console.error("Failed to load kitchens", err);
    }
  };

  const loadTaxes = async () => {
    try {
      const res = await getAllTaxes({ status: "Active" });
      setTaxes(getResponseList(res));
    } catch (err) {
      console.error("Failed to load taxes", err);
    }
  };

  const loadBarcodeSeries = async () => {
    try {
      const res = await getBarcodeSeries();
      const list = getResponseList(res) as any[];
      setBarcodeSeries(list.filter((series) => series.is_active !== false));
    } catch (err) {
      console.error("Failed to load barcode series", err);
    }
  };

  // Shows a preview of the next code without advancing the series counter.
  // The counter only advances once the product is actually saved — the
  // backend regenerates (and consumes) the authoritative code atomically
  // during product creation, so this preview can be shown, re-shown, or
  // abandoned freely without ever burning a series number.
  const handleGenerateBarcode = async () => {
    if (!selectedSeriesId) return;
    setGeneratingBarcode(true);
    try {
      const res = await previewBarcodeSeriesCode(Number(selectedSeriesId));
      const code = res?.data?.code;
      if (code) {
        setForm((prev) => ({ ...prev, barcode: code }));
      }
    } catch (err) {
      console.error("Failed to generate barcode", err);
      toast.error("Failed to generate barcode from series");
    } finally {
      setGeneratingBarcode(false);
    }
  };

  // Explicit mode switch — the only place barcode/series state gets reset
  // as a side effect of a UI choice, never as a side effect of typing.
  const handleBarcodeModeChange = (mode: BarcodeMode) => {
    setBarcodeMode(mode);
    if (mode === "NONE") {
      setForm((prev) => ({ ...prev, barcode: "" }));
      setSelectedSeriesId("");
    } else if (mode !== "ERP") {
      // COMPANY / MANUAL — a typed value, not a series link.
      setSelectedSeriesId("");
    }
  };

  const handleCopyBarcode = async () => {
    if (!form.barcode) return;
    try {
      await navigator.clipboard.writeText(form.barcode);
      setBarcodeCopied(true);
      setTimeout(() => setBarcodeCopied(false), 1500);
    } catch {
      toast.error("Could not copy — copy the value manually");
    }
  };

  // Redraws the barcode preview whenever the value/type/mode that decides
  // what gets saved changes. Same encoder as the label printer, so this is
  // never a placeholder graphic -- it either shows the exact code that will
  // be persisted, or nothing (mode NONE / no code yet).
  // True once for an item that already had a real PAYNTTAX-assigned barcode
  // when this form loaded (server-hydrated, not just a same-session
  // preview). That item's series/value is fixed -- no series picker, no
  // auto/re-preview -- distinct from a new item or one newly opting into
  // ERP mode, which still needs the pick-series-then-preview flow.
  const hasAssignedErpBarcode =
    mode === "edit" && barcodeMode === "ERP" && !!originalBarcode?.barcode_series_id;

  // Auto-preview: as soon as an unassigned item's series is picked, fetch
  // the next code with no extra button click. Only for the "not assigned
  // yet" case -- an already-assigned item never re-previews off a series
  // change (see hasAssignedErpBarcode above; its branch doesn't render the
  // series select at all, so this can't fire for it).
  useEffect(() => {
    if (barcodeMode !== "ERP" || hasAssignedErpBarcode) return;
    if (!selectedSeriesId) return;
    handleGenerateBarcode();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedSeriesId, barcodeMode]);

  useEffect(() => {
    if (!barcodeSvgRef.current) return;
    if (barcodeMode === "NONE" || !form.barcode) {
      barcodeSvgRef.current.innerHTML = "";
      return;
    }
    renderBarcodeIntoSvg(barcodeSvgRef.current, form.barcode, form.barcode_type, {
      moduleWidth: 2,
      barHeight: 40,
    });
  }, [barcodeMode, form.barcode, form.barcode_type]);

  useEffect(() => {
    loadCategories();
    loadUnits();
    loadTaxes();
    loadBarcodeSeries();
    // Kitchen stations are a Restaurant/Cafe-only concept -- skip the fetch
    // entirely for other categories instead of populating a dropdown
    // nothing will show. See project_kot_category_leak_2026_09_09.md.
    if (isRestaurantOrCafe) {
      loadKitchens();
    }
  }, [isRestaurantOrCafe]);

  // ── Populate on edit ────────────────────────────────────────────────────────
  useEffect(() => {
    if (mode === "edit" && initialData) {
      setForm({
        item_type: initialData.item_type ?? "product",
        category_id: String(initialData.category_id ?? ""),
        name: initialData.name ?? "",
        code: initialData.code ?? "",
        local_name: initialData.local_name ?? "",
        manufacturer_name: initialData.manufacturer_name ?? "",
        unit_id: String(initialData.unit_id ?? ""),
        barcode: initialData.barcode ?? "",
        barcode_type: initialData.barcode_type ?? "Code128",
        is_non_inventory: initialData.is_non_inventory ?? false,
        // Stored DB value is authoritative. The fallback for a missing API
        // field is false, so an omitted field never enables margin tax.
        is_tax_on_margin: initialData.is_tax_on_margin ?? false,
        // Stored DB value is authoritative when editing; fall back to the
        // type-based default only if the API ever omits the field.
        show_in_kot:
          initialData.show_in_kot ?? (initialData.item_type !== "service"),
        kitchen_id: String(initialData.kitchen_id ?? ""),
        requires_kitchen: initialData.requires_kitchen !== false,
        sale_tax_percent: String(initialData.sale_tax_percent ?? 0), // ✅
        purchase_tax_percent: String(initialData.purchase_tax_percent ?? 0), // ✅
        default_purchase_tax_id: String(initialData.default_purchase_tax_id ?? ""),
        default_sales_tax_id: String(initialData.default_sales_tax_id ?? ""),
        hsn_sac_code: String(initialData.hsn_sac_code ?? ""),
        purchase_cost: String(initialData.purchase_cost ?? 0),
        margin_percent: String(initialData.margin_percent ?? 0),
        margin_amount: String(initialData.margin_amount ?? 0),
        selling_price_exc_tax: String(initialData.selling_price_exc_tax ?? 0),
        selling_price_inc_tax: String(initialData.selling_price_inc_tax ?? 0),
        mrp: String(initialData.mrp ?? ""),
        min_selling_rate: String(initialData.min_selling_rate ?? 0),
        max_selling_rate: String(initialData.max_selling_rate ?? 0),
        min_stock_qty: String(initialData.min_stock_qty ?? 0),
        max_stock_qty: String(initialData.max_stock_qty ?? 0),
        reorder_level: String(initialData.reorder_level ?? 0),
        stock_unit_id: String(initialData.stock_unit_id ?? ""),
        expiry_date: initialData.expiry_date
          ? String(initialData.expiry_date).slice(0, 10)
          : "",
        requires_batch: initialData.requires_batch ?? false,
        variant_group_key: initialData.variant_group_key ?? "",
        variant_label: initialData.variant_label ?? "",
        variant_sort_order: String(initialData.variant_sort_order ?? ""),
        is_base_variant: initialData.is_base_variant ?? false,
        image_url: initialData.image_url ?? "",
        specifications: initialData.specifications ?? "",
        tracking_mode: initialData.tracking_mode ?? "quantity",
      });
      const existingDetails = initialData.electronics_details;
      setElectronicsDetails(
        existingDetails
          ? {
              product_type: existingDetails.product_type ?? "",
              brand: existingDetails.brand ?? "",
              model: existingDetails.model ?? "",
              model_number: existingDetails.model_number ?? "",
              country_of_origin: existingDetails.country_of_origin ?? "",
              color: existingDetails.color ?? "",
              variant: existingDetails.variant ?? "",
              warranty_period: String(existingDetails.warranty_period ?? ""),
              warranty_type: existingDetails.warranty_type ?? "",
              key_specifications: existingDetails.key_specifications ?? {},
            }
          : DEFAULT_ELECTRONICS_DETAILS,
      );
      // Loaded from the server -- treat as already-decided so the Product
      // Type auto-suggestion (see handleElectronicsProductTypeChange)
      // never silently overwrites a saved product's Tracking Mode.
      setTrackingModeTouched(true);
      setSelectedSeriesId(
        initialData.barcode_series_id ? String(initialData.barcode_series_id) : "",
      );
      setOriginalBarcode({
        barcode: initialData.barcode ?? "",
        barcode_source: initialData.barcode_source ?? null,
        barcode_series_id: initialData.barcode_series_id ?? null,
      });
      // Existing barcode's mode is whatever source is on record. A barcode
      // with no source (legacy row, predates this field) still needs a
      // mode so the UI has something to show — MANUAL is the closest fit
      // (it's a stored value, not a series link) but its source stays NULL
      // on save unless the user actually edits the barcode.
      if (!initialData.barcode) {
        setBarcodeMode("NONE");
      } else if (initialData.barcode_series_id) {
        setBarcodeMode("ERP");
      } else if (initialData.barcode_source === "COMPANY") {
        setBarcodeMode("COMPANY");
      } else {
        setBarcodeMode("MANUAL");
      }
      setOpeningStocks(initialData.opening_stocks ?? []);

      // Portion/Size grid prefill -- AddProductPage's handleEditProduct
      // already fetched every sibling SKU via getProductVariantGroup()
      // and attached them here as __variantSiblings when the clicked row
      // belongs to a group. No siblings -> a normal single-size product,
      // grid stays off (manual single-item edit, unchanged behavior).
      const siblings = (initialData as any).__variantSiblings as any[] | undefined;
      if (siblings && siblings.length > 0) {
        setPortionEnabled(true);
        setVariantGroupKeyForEdit(initialData.variant_group_key ?? null);
        setVariantRows(
          [...siblings]
            .sort(
              (a, b) =>
                (a.variant_sort_order ?? 0) - (b.variant_sort_order ?? 0) ||
                a.id - b.id,
            )
            .map((s) => ({
              id: s.id,
              label: s.variant_label ?? "",
              sort_order: s.variant_sort_order ?? 0,
              is_base_variant: !!s.is_base_variant,
              purchase_cost: String(s.purchase_cost ?? 0),
              selling_price_exc_tax: String(s.selling_price_exc_tax ?? 0),
              selling_price_inc_tax: String(s.selling_price_inc_tax ?? 0),
              min_selling_rate: String(s.min_selling_rate ?? 0),
              max_selling_rate: String(s.max_selling_rate ?? 0),
              code: s.code ?? "",
            })),
        );
      } else {
        setPortionEnabled(false);
        setVariantGroupKeyForEdit(null);
        setVariantRows(makeDefaultVariantRows());
      }
    }
  }, [mode, initialData]);

  // ── Push payload up to parent ───────────────────────────────────────────────
  useEffect(() => {
    // barcodeMode is the single source of truth for what gets sent — the
    // free-text barcode input is shared across COMPANY/MANUAL, but NONE
    // always clears it and ERP always ties it to the selected series.
    let payloadBarcode = form.barcode;
    let payloadBarcodeSource: string | null = null;
    let payloadSeriesId: number | null = null;
    if (barcodeMode === "NONE") {
      payloadBarcode = "";
    } else if (barcodeMode === "ERP") {
      payloadBarcodeSource = "ERP";
      payloadSeriesId = selectedSeriesId ? Number(selectedSeriesId) : null;
    } else {
      payloadBarcodeSource = barcodeMode; // "COMPANY" | "MANUAL"
    }

    // Save-side guard: Tax-on-Margin is only ever submitted true for an
    // eligible stock item (never Service / Non-Inventory), whatever the
    // form state says. The backend applies the same rule.
    const guardedIsTaxOnMargin = resolveSaveTimeTaxOnMargin(
      form.item_type,
      form.is_non_inventory,
      form.is_tax_on_margin,
    );

    setFormData?.({
      item_type: form.item_type,
      category_id: form.category_id ? Number(form.category_id) : null,
      name: form.name,
      code: form.code,
      local_name: form.local_name,
      manufacturer_name: form.manufacturer_name,
      unit_id: form.unit_id ? Number(form.unit_id) : null,
      barcode: payloadBarcode,
      barcode_type: form.barcode_type,
      barcode_series_id: payloadSeriesId,
      barcode_source: payloadBarcodeSource,
      is_non_inventory: form.is_non_inventory,
      is_tax_on_margin: guardedIsTaxOnMargin,
      show_in_kot: form.show_in_kot,
      kitchen_id: form.kitchen_id ? Number(form.kitchen_id) : null,
      requires_kitchen: form.requires_kitchen,
      sale_tax_percent: parseFloat(form.sale_tax_percent) || 0, // ✅
      purchase_tax_percent: parseFloat(form.purchase_tax_percent) || 0, // ✅
      default_purchase_tax_id: form.default_purchase_tax_id ? Number(form.default_purchase_tax_id) : null,
      default_sales_tax_id: form.default_sales_tax_id ? Number(form.default_sales_tax_id) : null,
      hsn_sac_code: form.hsn_sac_code?.trim() ? form.hsn_sac_code.trim() : null,
      purchase_cost: parseFloat(form.purchase_cost) || 0,
      margin_percent: parseFloat(form.margin_percent) || 0,
      margin_amount: parseFloat(form.margin_amount) || 0,
      selling_price_exc_tax: parseFloat(form.selling_price_exc_tax) || 0,
      selling_price_inc_tax: parseFloat(form.selling_price_inc_tax) || 0,
      // Sent only when set or previously saved (clearing it sends null).
      ...(form.mrp || initialData?.mrp != null ? { mrp: parseFloat(form.mrp) || null } : {}),
      min_selling_rate: parseFloat(form.min_selling_rate) || 0,
      max_selling_rate: parseFloat(form.max_selling_rate) || 0,
      min_stock_qty: parseFloat(form.min_stock_qty) || 0,
      max_stock_qty: parseFloat(form.max_stock_qty) || 0,
      reorder_level: parseFloat(form.reorder_level) || 0,
      stock_unit_id: form.stock_unit_id ? Number(form.stock_unit_id) : null,
      expiry_date: form.expiry_date || null,
      requires_batch: form.requires_batch,
      variant_group_key: form.variant_group_key || null,
      variant_label: form.variant_label || null,
      variant_sort_order: form.variant_sort_order ? Number(form.variant_sort_order) : null,
      is_base_variant: form.is_base_variant,
      image_url: form.image_url || null,
      specifications: form.specifications,
      tracking_mode: form.tracking_mode,
      // Only sent when the selected category is actually Electronics --
      // switching category away leaves the locally-entered details
      // un-submitted (never silently sent against the wrong category;
      // the backend gate in electronicsPolicyService.py would reject it
      // anyway, this just avoids the round trip).
      electronics_details: isElectronics
        ? {
            product_type: electronicsDetails.product_type || null,
            brand: electronicsDetails.brand || null,
            model: electronicsDetails.model || null,
            model_number: electronicsDetails.model_number || null,
            country_of_origin: electronicsDetails.country_of_origin || null,
            color: electronicsDetails.color || null,
            variant: electronicsDetails.variant || null,
            warranty_period: electronicsDetails.warranty_period
              ? Number(electronicsDetails.warranty_period)
              : null,
            warranty_type: electronicsDetails.warranty_type || null,
            key_specifications:
              Object.keys(electronicsDetails.key_specifications).length > 0
                ? electronicsDetails.key_specifications
                : null,
          }
        : null,
      opening_stocks: openingStocks.map(
        ({ location_label, unit_label, base_qty_preview, package_content_qty, ...rest }) => ({
          ...rest,
          ...(package_content_qty ? { package_content_qty } : {}),
        }),
      ),
      variantGroup: portionEnabled
        ? {
            variant_group_key: variantGroupKeyForEdit,
            variants: variantRows
              .filter((row) => !row._removed)
              .map((row) => ({
                ...(row.id !== undefined ? { id: row.id } : {}),
                label: row.label,
                sort_order: row.sort_order,
                is_base_variant: row.is_base_variant,
                purchase_cost: toNumber(row.purchase_cost),
                selling_price_exc_tax: toNumber(row.selling_price_exc_tax),
                selling_price_inc_tax: toNumber(row.selling_price_inc_tax),
                min_selling_rate: toNumber(row.min_selling_rate),
                max_selling_rate: toNumber(row.max_selling_rate),
                code: row.code || null,
              })),
          }
        : null,
    });
  }, [
    form,
    openingStocks,
    setFormData,
    barcodeMode,
    selectedSeriesId,
    portionEnabled,
    variantGroupKeyForEdit,
    variantRows,
    isElectronics,
    electronicsDetails,
  ]);

  // Bounce off the ELECTRONICS tab if the selected category stops being
  // Electronics mid-edit (category changed, or item_type left "product")
  // -- same "don't leave a dead tab selected" convention as the
  // Non-Inventory / Portion-grid bounces above.
  useEffect(() => {
    if (!isElectronics && subTab === "ELECTRONICS") {
      setSubTab("PRICING");
    }
  }, [isElectronics, subTab]);

  // Electronics Accessories UX default: this category is still just
  // category_type "electronics" (same as plain Electronics -- see
  // isElectronics above / CategoryForm.tsx), so it gets the same
  // Electronics tab. The only gap is Product Type starts blank same as
  // Electronics. When the category is literally named "Electronics
  // Accessories", pre-fill Product Type = Accessories and suggest
  // Tracking Mode = Quantity -- exactly what picking "Accessories" by
  // hand already does (see handleElectronicsProductTypeChange). Guarded
  // on product_type still being blank so it never overwrites a value
  // already loaded from a saved product, and only depends on the
  // category id so a manual change afterward (Product Type or Tracking
  // Mode) sticks until the category is changed again.
  useEffect(() => {
    if (!selectedCategory) return;
    const categoryName = (selectedCategory.name || "").trim().toLowerCase();
    if (categoryName === "electronics accessories" && !electronicsDetails.product_type) {
      setElectronicsDetails((prev) => ({ ...prev, product_type: "accessories" }));
      if (!trackingModeTouched) {
        setForm((prev) => ({ ...prev, tracking_mode: "quantity" }));
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCategory?.id]);

  // ── Handlers ────────────────────────────────────────────────────────────────
  // Historical manual rates (a saved product with a rate but no Tax Master) are preserved: the manual
  // inputs are gone from the UI, and clearing a Tax Master falls back to the rate the product was loaded
  // with. A new item, or one loaded with a master, falls back to no tax.
  const legacySaleTaxPercent =
    mode === "edit" && initialData && !initialData.default_sales_tax_id
      ? String(initialData.sale_tax_percent ?? 0)
      : "0";
  const legacyPurchaseTaxPercent =
    mode === "edit" && initialData && !initialData.default_purchase_tax_id
      ? String(initialData.purchase_tax_percent ?? 0)
      : "0";

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >,
  ) => {
    const { name, value } = e.target;
    const target = e.target as HTMLInputElement;
    if (target.type === "checkbox") {
      if (name === "show_in_kot") setShowInKotTouched(true);
      setForm((prev) => {
        if (name === "is_tax_on_margin") {
          const allowed =
            target.checked && isTaxOnMarginAllowed(prev.item_type, prev.is_non_inventory);
          if (allowed === prev.is_tax_on_margin) return prev;
          return calculatePricing({ ...prev, is_tax_on_margin: allowed });
        }
        const next = { ...prev, [name]: target.checked };
        if (name === "is_non_inventory" && target.checked) {
          // Non-Inventory Item is the same ERP rule as a Service — no stock
          // tracking. Clear whatever was already in Opening Stock / Stock
          // Levels so a stale "0 stock" figure can't surface anywhere,
          // matching the backend's force-clear on save.
          setOpeningStocks([]);
          setSubTab((tab) => (tab === "OPENING" || tab === "STOCK" ? "PRICING" : tab));
          // No acquisition cost for a non-stock item -> no Tax-on-Margin.
          const cleared = prev.is_tax_on_margin
            ? calculatePricing({ ...next, is_tax_on_margin: false })
            : next;
          return {
            ...cleared,
            min_stock_qty: "0",
            max_stock_qty: "0",
            reorder_level: "0",
            stock_unit_id: "",
          };
        }
        return next;
      });
    } else if (name === "default_sales_tax_id") {
      // Tax calculation always uses the Default Sales Tax selected here
      // (Tax Master) — keep sale_tax_percent in sync with its rate, then
      // recompute Selling Price (Inc) against the new rate. If the user
      // later edits Sale Tax (%) by hand so it no longer matches this
      // master's rate, handlePricingFieldChange below clears this id back
      // to "None" rather than letting a stale master/rate pair get saved.
      const selectedTax = taxes.find((t) => String(t.id) === value);
      setForm((prev) => {
        const next = {
          ...prev,
          default_sales_tax_id: value,
          // No Tax Master means no tax for a new item. An existing product that was loaded
          // with a manual rate and no master keeps that historical rate.
          sale_tax_percent: selectedTax
            ? String(selectedTax.sales_rate ?? prev.sale_tax_percent)
            : legacySaleTaxPercent,
        };
        // A service has no cost or margin: its charge is recalculated the service way.
        return prev.item_type === "service" ? calculateServicePricing(next, "tax") : calculatePricing(next, "sale_tax_percent");
      });
    } else if (name === "default_purchase_tax_id") {
      // Mirrors the Default Sales Tax handler above -- Purchase Tax Master
      // previously didn't propagate its rate into Purchase Tax (%) at all,
      // so the two could be picked independently with no relationship.
      // Selecting a master now sets Purchase Tax (%) to that master's rate,
      // same as Sales Tax; a manual edit afterward clears this id (see the
      // purchase_tax_percent branch in the plain-field handler below).
      const selectedPurchaseTax = taxes.find((t) => String(t.id) === value);
      setForm((prev) => ({
        ...prev,
        default_purchase_tax_id: value,
        purchase_tax_percent: selectedPurchaseTax
          ? String(selectedPurchaseTax.purchase_rate ?? prev.purchase_tax_percent)
          : legacyPurchaseTaxPercent,
      }));
    } else {
      setForm((prev) => {
        const next = { ...prev, [name]: target.value };
        if (name === "item_type" && target.value === "service") {
          setSubTab("PRICING");
          // Services don't get a barcode -- the assignment UI is hidden
          // below, so reset any barcode picked while this form session was
          // still on Product/Raw Material, otherwise a stale COMPANY/
          // MANUAL/ERP selection would silently ride along in the submit
          // payload with no UI left to see or change it.
          setBarcodeMode("NONE");
          setSelectedSeriesId("");
          return calculateServicePricing({
            ...next,
            is_non_inventory: true,
            is_tax_on_margin: false,
            barcode: "",
            // Services default to hidden from KOT — but ONLY when the user
            // hasn't manually changed the Show in KOT checkbox. Once touched,
            // their choice wins over the type-based default.
            show_in_kot: showInKotTouched ? next.show_in_kot : false,
          });
        }
        if (name === "item_type") {
          return {
            ...next,
            // Only clear Non-Inventory when LEAVING Service mode -- that's
            // the one case where the flag was auto-forced (see the
            // "service" branch above), not a manual user choice. Every
            // other item_type change (e.g. product <-> raw_material) must
            // leave the user's own Non-Inventory checkbox alone, since
            // it's a legitimate independent choice for that item.
            is_non_inventory: prev.item_type === "service" ? false : next.is_non_inventory,
            show_in_kot: showInKotTouched ? next.show_in_kot : true,
          };
        }
        if (prev.item_type === "service" && name === "sale_tax_percent") {
          return calculateServicePricing(next, "tax");
        }
        if (name === "purchase_tax_percent" && prev.default_purchase_tax_id) {
          const resolvedId = resolveTaxMasterIdAfterManualRate(
            taxes,
            prev.default_purchase_tax_id,
            value,
            "purchase_rate",
          );
          if (resolvedId !== prev.default_purchase_tax_id) {
            return { ...next, default_purchase_tax_id: resolvedId };
          }
        }
        return next;
      });
    }
  };

  // Purchase Cost, Margin %, Margin Amount, Selling Price (Exc/Inc) and
  // Sale Tax % all flow through here — real-time, no Save/Calculate button.
  const handlePricingFieldChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setForm((prev) => {
      let next = { ...prev, [name]: value };
      if (name === "sale_tax_percent" && prev.default_sales_tax_id) {
        const resolvedId = resolveTaxMasterIdAfterManualRate(
          taxes,
          prev.default_sales_tax_id,
          value,
          "sales_rate",
        );
        if (resolvedId !== prev.default_sales_tax_id) {
          next = { ...next, default_sales_tax_id: resolvedId };
        }
      }
      const priced = calculatePricing(next, name);
      // Without the Change Prices permission a cost/tax edit must not move the selling price: keep it and
      // let the margin follow instead.
      return canPrice ? priced : calculatePricing(
        { ...priced, selling_price_exc_tax: prev.selling_price_exc_tax, mrp: prev.mrp },
        "selling_price_exc_tax",
      );
    });
  };

  const handleServicePriceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setForm((prev) =>
      calculateServicePricing(
        { ...prev, [name]: value },
        name === "selling_price_inc_tax" ? "inc" : "exc",
      ),
    );
  };

  // ── Portion/Size grid handlers ───────────────────────────────────────────
  const handleTogglePortionGrid = (checked: boolean) => {
    setPortionEnabled(checked);
    if (checked) {
      if (variantRows.filter((r) => !r._removed).length < 2) {
        setVariantRows(makeDefaultVariantRows());
      }
      // Opening Stock / Stock Levels don't apply to a bulk-created group
      // (bulk-create has no opening_stocks support, same simplicity
      // tradeoff as the rest of the distinct-SKU model) — bounce off those
      // tabs the same way toggling Non-Inventory already does above.
      setSubTab((tab) => (tab === "OPENING" || tab === "STOCK" ? "PRICING" : tab));
    }
  };

  const addVariantRow = () => {
    setVariantRows((prev) => [
      ...prev,
      {
        label: "",
        sort_order: prev.length,
        is_base_variant: false,
        purchase_cost: "0",
        selling_price_exc_tax: "0",
        selling_price_inc_tax: "0",
        min_selling_rate: "0",
        max_selling_rate: "0",
        code: "",
      },
    ]);
  };

  // A saved sibling (has an id) is only MARKED for removal -- the row stays
  // visible (greyed out, with Undo) until Save actually succeeds, since the
  // backend may reject removing a size that's already used in an
  // invoice/KOT/etc (see update_product_variant_group's guard) and a row
  // that just vanished from the grid with no way back would be a bad time
  // to also be told "that didn't work." A brand-new, never-saved row (no
  // id) has nothing to protect and is just spliced out.
  const removeVariantRow = (index: number) => {
    setVariantRows((prev) => {
      const row = prev[index];
      if (!row) return prev;
      if (row.id !== undefined) {
        return prev.map((r, i) => (i === index ? { ...r, _removed: true } : r));
      }
      return prev.filter((_, i) => i !== index);
    });
  };

  const undoRemoveVariantRow = (index: number) => {
    setVariantRows((prev) =>
      prev.map((r, i) => (i === index ? { ...r, _removed: false } : r)),
    );
  };

  const handleVariantFieldChange = (
    index: number,
    field: "label" | "sort_order" | "code",
    value: string,
  ) => {
    setVariantRows((prev) =>
      prev.map((row, i) =>
        i === index
          ? { ...row, [field]: field === "sort_order" ? Number(value) || 0 : value }
          : row,
      ),
    );
  };

  const setBaseVariant = (index: number) => {
    setVariantRows((prev) =>
      prev.map((row, i) => ({ ...row, is_base_variant: i === index })),
    );
  };

  const handleVariantPriceChange = (
    index: number,
    field: "purchase_cost" | "selling_price_exc_tax" | "selling_price_inc_tax" | "min_selling_rate" | "max_selling_rate",
    value: string,
  ) => {
    const taxPct = toNumber(form.sale_tax_percent);
    const taxOnMargin = form.is_tax_on_margin;
    setVariantRows((prev) =>
      prev.map((row, i) => {
        if (i !== index) return row;
        const updated = { ...row, [field]: value };
        if (field === "selling_price_exc_tax") {
          return deriveVariantPrice(updated, "exc", taxPct, taxOnMargin);
        }
        if (field === "selling_price_inc_tax") {
          return deriveVariantPrice(updated, "inc", taxPct, taxOnMargin);
        }
        if (field === "purchase_cost") {
          return deriveVariantPrice(updated, "exc", taxPct, taxOnMargin);
        }
        return updated;
      }),
    );
  };

  // ── Electronics Details handlers (Phase 2) ──────────────────────────────────
  const handleElectronicsFieldChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = e.target;
    setElectronicsDetails((prev) => ({ ...prev, [name]: value }));
  };

  // Picking a Product Type also suggests the matching Tracking Mode
  // (Mobile Phone -> IMEI, Laptop/TV -> Serial, Accessories/Other ->
  // Quantity) -- but only until the user manually touches the Tracking
  // Mode select themselves, same "manual override always wins" rule as
  // showInKotTouched elsewhere in this form.
  const handleElectronicsProductTypeChange = (
    e: React.ChangeEvent<HTMLSelectElement>,
  ) => {
    const productType = e.target.value;
    setElectronicsDetails((prev) => ({ ...prev, product_type: productType }));
    if (!trackingModeTouched) {
      const suggested = ELECTRONICS_TRACKING_SUGGESTION[productType] ?? "quantity";
      setForm((prev) => ({ ...prev, tracking_mode: suggested }));
    }
  };

  const handleTrackingModeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setTrackingModeTouched(true);
    setForm((prev) => ({ ...prev, tracking_mode: e.target.value }));
  };

  const handleElectronicsSpecChange = (specKey: string, value: string) => {
    setElectronicsDetails((prev) => ({
      ...prev,
      key_specifications: { ...prev.key_specifications, [specKey]: value },
    }));
  };

  // Shared by both the Service and Product/Raw Material/Finished Good
  // layouts below — identical barcode-assignment UI either way.
  const renderBarcodeAssignment = () => (
    <div>
      <label className="label">Barcode</label>
      <div className="grid grid-cols-1 gap-2 mb-2 text-xs sm:grid-cols-2">
        {(
          [
            ["NONE", "No Barcode"],
            ["COMPANY", "Company / Manufacturer"],
            ["MANUAL", "Manual Internal"],
            ["ERP", "Generate PAYNTTAX Barcode"],
          ] as [BarcodeMode, string][]
        ).map(([value, label]) => (
          <label
            key={value}
            className={`flex items-center gap-1.5 rounded border px-2 py-1.5 cursor-pointer ${
              barcodeMode === value
                ? "border-[#0146AD] bg-blue-50 text-[#0146AD]"
                : "border-slate-300 text-slate-600"
            }`}
          >
            <input
              type="radio"
              name="barcodeMode"
              value={value}
              checked={barcodeMode === value}
              onChange={() => handleBarcodeModeChange(value)}
            />
            {label}
          </label>
        ))}
      </div>

      {barcodeMode === "COMPANY" || barcodeMode === "MANUAL" ? (
        <>
          <label className="mb-1 block text-[11px] font-medium text-gray-500">
            {barcodeMode === "COMPANY" ? "Manufacturer Barcode" : "Internal Barcode"}
          </label>
          <input
            name="barcode"
            className="input"
            placeholder={
              barcodeMode === "COMPANY"
                ? "Barcode printed on the item"
                : "Internal barcode"
            }
            value={form.barcode}
            onChange={handleChange}
          />
          {originalBarcode &&
          originalBarcode.barcode === form.barcode &&
          !originalBarcode.barcode_source ? (
            <p className="mt-1 text-xs text-amber-600">
              Existing barcode has no recorded source — stays unchanged unless you edit it.
            </p>
          ) : null}
        </>
      ) : null}

      {barcodeMode === "ERP" && hasAssignedErpBarcode ? (
        // Already has a real, server-assigned barcode -- no series picker
        // (nothing to pick, it's fixed) and no regenerate action (not a
        // supported business action; changing an assigned code would break
        // already-printed labels/scanner data for this item).
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-gray-500">Assigned Barcode</span>
          <div className="flex gap-2">
            <input
              className="input flex-1 font-mono tracking-wide"
              value={form.barcode}
              readOnly
            />
            <button
              type="button"
              onClick={handleCopyBarcode}
              disabled={!form.barcode}
              title="Copy barcode value"
              className="h-9 shrink-0 rounded border border-slate-300 px-3 text-xs font-medium text-slate-600 disabled:opacity-40"
            >
              {barcodeCopied ? "Copied" : "Copy"}
            </button>
          </div>
        </label>
      ) : null}

      {barcodeMode === "ERP" && !hasAssignedErpBarcode ? (
        <div className="flex flex-col gap-2">
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-gray-500">Series</span>
            <Select
              className="input"
              value={selectedSeriesId}
              onChange={(e) => setSelectedSeriesId(e.target.value)}
            >
              <option value="">Select series</option>
              {barcodeSeries.map((series: any) => (
                <option key={series.id} value={series.id}>
                  {series.name}
                </option>
              ))}
            </Select>
          </label>
          {!selectedSeriesId ? (
            <p className="text-xs text-amber-600">Select a barcode series first.</p>
          ) : null}

          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-gray-500">Next Barcode</span>
            <div className="flex gap-2">
              <input
                className="input flex-1 font-mono tracking-wide"
                placeholder={generatingBarcode ? "Loading…" : "Select a series above"}
                value={form.barcode}
                readOnly
              />
              <button
                type="button"
                onClick={handleCopyBarcode}
                disabled={!form.barcode}
                title="Copy barcode value"
                className="h-9 shrink-0 rounded border border-slate-300 px-3 text-xs font-medium text-slate-600 disabled:opacity-40"
              >
                {barcodeCopied ? "Copied" : "Copy"}
              </button>
            </div>
          </label>
          {/* Honest wording: only the previewed value is what gets sent in
              the save payload -- there's no evidence the backend reserves
              or atomically re-derives it at save time (separate backend
              concurrency concern, not a UI claim to make here). */}
          <p className="text-[11px] text-gray-500">System-generated barcode preview.</p>
        </div>
      ) : null}

      {/* Barcode Type: hidden for ERP (PAYNTTAX-generated) -- not something
          users should pick per item; the series has no symbology field of
          its own (see barcodeSeriesForm.tsx: name/local_name/digits/prefix/
          starting_number/suffix/is_active only), so this stays item-owned
          under the hood at its existing/default value ("Code128" unless an
          edited item already had another type stored) without exposing a
          control for it. Still shown for COMPANY/MANUAL, where the user is
          typing an arbitrary code and picking its symbology is legitimate. */}
      {barcodeMode === "COMPANY" || barcodeMode === "MANUAL" ? (
        <label className="mt-2 flex w-32 flex-col gap-1">
          <span className="text-[11px] font-medium text-gray-500">Barcode Type</span>
          <Select
            name="barcode_type"
            className="input"
            value={form.barcode_type}
            onChange={handleChange}
          >
            <option value="Code128">Code128</option>
            <option value="Code39">Code39</option>
            <option value="EAN13">EAN13</option>
            {/* UPC removed — no encoder exists (utils/barcode.ts only handles
                Code128/Code39/EAN13); selecting it used to silently fall
                through to Code39 with no error, producing a wrong barcode. */}
          </Select>
        </label>
      ) : null}

      {barcodeMode !== "NONE" && form.barcode ? (
        <div className="mt-2 flex flex-col items-center rounded border border-slate-200 bg-slate-50 px-3 py-2">
          <svg ref={barcodeSvgRef} className="max-w-full" />
          <span className="mt-1 font-mono text-[11px] text-slate-600">{form.barcode}</span>
        </div>
      ) : null}
    </div>
  );

  const itemTypeLabels: Record<string, string> = {
    service: "Service",
    raw_material: "Raw Material",
    product: "Product",
  };
  const itemLabel = itemTypeLabels[form.item_type] ?? "Product";
  const categoryLabel =
    form.item_type === "service" ? "Service Category" : `${itemLabel} Category`;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        {(["GENERAL", "ADDITIONAL"] as MainTab[]).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setMainTab(tab)}
            className={`rounded-md border border-slate-300 py-1.5 text-xs font-semibold ${
              mainTab === tab
                ? "bg-[#0146AD] text-white"
                : "bg-white text-[#0d254b]"
            }`}
          >
            {tab}
          </button>
        ))}
      </div>
      {mainTab === "GENERAL" ? (
      form.item_type === "service" ? (
      <div className="space-y-4 text-sm">
        <div className="flex gap-4">
          <div className="w-1/2">
            <label className="label">Item Type</label>
            <Select
              name="item_type"
              className="input"
              value={form.item_type}
              onChange={handleChange}
            >
              <option value="product">Product</option>
              <option value="raw_material">Raw Material</option>
              <option value="service">Service</option>
            </Select>
          </div>

          <div className="w-1/2 flex gap-2">
            <div className="flex-1">
              <label className="label">Service Category</label>
              <Select
                name="category_id"
                className="input"
                value={form.category_id}
                onChange={handleChange}
              >
                <option value="">General</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </Select>
            </div>
            {canCreateCategory && (
              <button
                type="button"
                aria-label="New category"
                onClick={() => {
                  setCategoryFormKey((key) => key + 1);
                  setOpenCategory(true);
                }}
                className="bg-[#0146AD] text-white px-3 rounded mt-4"
              >
                +
              </button>
            )}
          </div>
        </div>

        <div>
          <label className="label">Service Name</label>
          <input
            name="name"
            className="input"
            placeholder="Service Name"
            value={form.name}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="label">Service Code</label>
          <input
            name="code"
            className="input"
            placeholder="Service Code"
            value={form.code}
            onChange={handleChange}
          />
        </div>

        <div>
          <label className="label">Service Local Name</label>
          <input
            name="local_name"
            className="input"
            placeholder="Service Local Name"
            value={form.local_name}
            onChange={handleChange}
          />
        </div>

        {/* Services don't carry a barcode -- shared renderBarcodeAssignment()
            UI dropped here on request; Base Unit now takes the full row
            instead of sharing it with Barcode. */}
        <div className="flex gap-4">
          <div className="w-1/2 flex items-end gap-2">
            <div className="flex-1 min-w-0">
              <label htmlFor="service-base-unit" className="label">Base Unit</label>
              <SearchableSelect
                id="service-base-unit"
                placeholder="Number"
                value={form.unit_id}
                triggerClassName="rounded-md border-slate-300 focus:border-[#0146AD]"
                options={[
                  { value: "", label: "Number" },
                  ...units.map((unit) => ({
                    value: String(unit.id),
                    label:
                      unit.short_name && unit.short_name !== unit.name
                        ? `${unit.name} (${unit.short_name})`
                        : unit.name,
                  })),
                ]}
                onChange={(val) =>
                  setForm((prev) => ({ ...prev, unit_id: String(val ?? "") }))
                }
              />
            </div>
            <button
              type="button"
              aria-label="New base unit"
              onClick={() => {
                setUnitFormKey((key) => key + 1);
                setOpenUnit(true);
              }}
              className="h-9 bg-[#0146AD] text-white px-3 rounded"
            >
              +
            </button>
          </div>
        </div>

        <div className="mt-8 rounded-md bg-[#0146AD] py-2 text-center text-xs font-semibold text-white">
          PRICING
        </div>

        <div>
          {/* A service takes its tax from the Tax Master, like a product: a bare rate left the
              service invoice line "unmapped", with no tax ledger to post to. */}
          <label className="label">{getTenantTaxProfile().taxLabel} (Tax Master)</label>
          <Select
            name="default_sales_tax_id"
            className="input"
            value={form.default_sales_tax_id}
            onChange={handleChange}
          >
            <option value="">No tax</option>
            {taxes.map((tax) => (
              <option key={tax.id} value={tax.id}>
                {tax.tax_name} ({tax.sales_rate}{tax.calculation_type === "percentage" ? "%" : ""})
              </option>
            ))}
          </Select>
          {!form.default_sales_tax_id && toNumber(form.sale_tax_percent) > 0 && (
            <p className="mt-1 text-xs text-amber-700">
              Existing saved rate: {form.sale_tax_percent}% with no Tax Master. Select the Tax.
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="label">Service Charge (Tax Inc)</label>
            <input
              name="selling_price_inc_tax"
              disabled={!canPrice}
              title={canPrice ? undefined : PRICE_LOCKED_TITLE}
              type="number"
              className="input"
              placeholder="0"
              value={form.selling_price_inc_tax}
              onChange={handleServicePriceChange}
            />
          </div>

          <div>
            <label className="label">Service Charge (Tax Exc)</label>
            <input
              name="selling_price_exc_tax"
              disabled={!canPrice}
              title={canPrice ? undefined : PRICE_LOCKED_TITLE}
              type="number"
              className="input"
              placeholder="0"
              value={form.selling_price_exc_tax}
              onChange={handleServicePriceChange}
            />
          </div>

          <div>
            <label className="label">Minimum Service Charge</label>
            <input
              name="min_selling_rate"
              disabled={!canPrice}
              title={canPrice ? undefined : PRICE_LOCKED_TITLE}
              type="number"
              className="input"
              placeholder="0"
              value={form.min_selling_rate}
              onChange={handleChange}
            />
          </div>

          <div>
            <label className="label">Maximum Service Charge</label>
            <input
              name="max_selling_rate"
              disabled={!canPrice}
              title={canPrice ? undefined : PRICE_LOCKED_TITLE}
              type="number"
              className="input"
              placeholder="0"
              value={form.max_selling_rate}
              onChange={handleChange}
            />
          </div>
        </div>
      </div>
      ) : (
      <div className="space-y-4 text-sm">
        {/* ROW 1 — Item Type + Category */}
        <div className="flex gap-4">
          <div className="w-1/2">
            <label className="label">Item Type</label>
            <Select
              name="item_type"
              className="input"
              value={form.item_type}
              onChange={handleChange}
            >
              <option value="product">Product</option>
              <option value="raw_material">Raw Material</option>
              <option value="service">Service</option>
            </Select>
          </div>

          <div className="w-1/2 flex gap-2">
            <div className="flex-1">
              <label className="label">{categoryLabel}</label>
              <Select
                name="category_id"
                className="input"
                value={form.category_id}
                onChange={handleChange}
              >
                <option value="">Select</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </Select>
            </div>
            {canCreateCategory && (
              <button
                type="button"
                aria-label="New category"
                onClick={() => {
                  setCategoryFormKey((key) => key + 1);
                  setOpenCategory(true);
                }}
                className="bg-[#0146AD] text-white px-3 rounded mt-4"
              >
                +
              </button>
            )}
          </div>
        </div>

        {/* Portion/Size grid (Distinct-SKU model, 2026-09-03) — replaces
            manually typing variant_group_key/label/sort_order/is_base_variant
            on each of N separate product forms. Checking this box turns
            create into one POST /product/bulk-variants call (atomic — see
            create_product_variant_group) and turns edit into one
            PUT /product/variant-group/{key} call (upsert-by-id, guarded
            remove — see update_product_variant_group). Only meaningful for
            a sellable dish, not a raw material. Converting an ALREADY-SAVED
            single-size product into a group isn't supported here (no
            "adopt into a new group" endpoint exists) — the checkbox only
            appears when creating fresh or already editing a real group.
            Restricted to Restaurant/Cafe (2026-09-09, on request) -- portion
            sizing (Quarter/Half/Full) is a menu-item concept; other
            categories don't use it. */}
        {isRestaurantOrCafe &&
          form.item_type !== "raw_material" &&
          (mode === "create" || !!variantGroupKeyForEdit) && (
          <div className="rounded-md border border-slate-300 p-3 space-y-3">
            <label className="flex items-center gap-2 text-sm font-semibold text-[#0d254b]">
              <input
                type="checkbox"
                checked={portionEnabled}
                onChange={(e) => handleTogglePortionGrid(e.target.checked)}
                disabled={!!variantGroupKeyForEdit}
              />
              This item comes in multiple sizes (e.g. Quarter / Half / Full)
            </label>

            {variantGroupKeyForEdit && (
              <p className="text-xs text-slate-500">
                Editing an existing size group — rename, re-price, add, or remove sizes below.
              </p>
            )}
            {!portionEnabled && !variantGroupKeyForEdit && (
              <p className="text-xs text-slate-500">
                Leave unchecked for a normal single-size item.
              </p>
            )}

            {portionEnabled && (
              <div className="space-y-3">
                {/* Cards, not a cramped table — the RightDrawer is only
                    ~470px wide, so a 6-column table squeezed every input
                    down to illegible width. One full-width card per size
                    keeps every entered value (label, prices) readable at a
                    normal font size instead of clipped inside a 60px cell. */}
                {variantRows.map((row, index) => {
                  const isDefault = row.is_base_variant;
                  return (
                    <div
                      key={row.id ?? `new-${index}`}
                      className={`rounded-lg border-2 p-4 space-y-3 ${
                        row._removed
                          ? "border-slate-200 bg-slate-50 opacity-50"
                          : isDefault
                            ? "border-[#0146AD] bg-blue-50/60"
                            : "border-slate-300 bg-white"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="radio"
                          name="variant_base_row"
                          checked={isDefault}
                          disabled={row._removed}
                          onChange={() => setBaseVariant(index)}
                          className="h-4 w-4 shrink-0 accent-[#0146AD]"
                          title="Default size (shown on POS/KOT tile)"
                        />
                        <input
                          className="input flex-1 text-base font-semibold"
                          placeholder="Size label — e.g. Half"
                          value={row.label}
                          disabled={row._removed}
                          onChange={(e) => handleVariantFieldChange(index, "label", e.target.value)}
                        />
                        {row._removed ? (
                          <button
                            type="button"
                            onClick={() => undoRemoveVariantRow(index)}
                            className="shrink-0 rounded-md border border-[#0146AD] px-3 py-1.5 text-xs font-semibold text-[#0146AD]"
                          >
                            Undo
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => removeVariantRow(index)}
                            className="shrink-0 rounded-md p-2 text-red-500 hover:bg-red-50"
                            title="Remove size"
                          >
                            ✕
                          </button>
                        )}
                      </div>

                      {isDefault && !row._removed && (
                        <span className="inline-block rounded-full bg-[#0146AD] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                          Default size
                        </span>
                      )}

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label className="block text-[11px] font-medium text-slate-500 mb-1">Sort Order</label>
                          <input
                            type="number"
                            className="input"
                            value={row.sort_order}
                            disabled={row._removed}
                            onChange={(e) => handleVariantFieldChange(index, "sort_order", e.target.value)}
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-slate-500 mb-1">Purchase Cost</label>
                          <input
                            type="number"
                            className="input"
                            value={row.purchase_cost}
                            disabled={row._removed}
                            onChange={(e) => handleVariantPriceChange(index, "purchase_cost", e.target.value)}
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-slate-500 mb-1">Selling (Exc Tax)</label>
                          <input
                            type="number"
                            className="input text-base font-semibold"
                            value={row.selling_price_exc_tax}
                            disabled={row._removed}
                            onChange={(e) => handleVariantPriceChange(index, "selling_price_exc_tax", e.target.value)}
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-slate-500 mb-1">Selling (Inc Tax)</label>
                          <input
                            type="number"
                            className="input text-base font-semibold"
                            value={row.selling_price_inc_tax}
                            disabled={row._removed}
                            onChange={(e) => handleVariantPriceChange(index, "selling_price_inc_tax", e.target.value)}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}

                <button
                  type="button"
                  onClick={addVariantRow}
                  className="w-full rounded-md border-2 border-dashed border-[#0146AD] py-2.5 text-sm font-semibold text-[#0146AD] hover:bg-blue-50"
                >
                  + Add Size
                </button>

                {variantRows.filter((r) => !r._removed).length < 2 && (
                  <p className="text-xs text-red-500">At least 2 sizes are required.</p>
                )}
                {variantRows.filter((r) => !r._removed && r.is_base_variant).length !== 1 && (
                  <p className="text-xs text-red-500">Pick exactly one size as the default (shown on the POS/KOT tile).</p>
                )}
              </div>
            )}
          </div>
        )}

        {/* Product Name */}
        <div>
          <label className="label">{itemLabel} Name</label>
          <input
            name="name"
            className="input"
            placeholder={`${itemLabel} Name`}
            value={form.name}
            onChange={handleChange}
          />
        </div>

        {/* Product Code */}
        <div>
          <label className="label">{itemLabel} Code</label>
          <input
            name="code"
            className="input"
            placeholder={`${itemLabel} Code`}
            value={form.code}
            onChange={handleChange}
          />
        </div>

        {/* Local Name */}
        <div>
          <label className="label">{itemLabel} Local Name</label>
          <input
            name="local_name"
            className="input"
            placeholder={`${itemLabel} Local Name`}
            value={form.local_name}
            onChange={handleChange}
          />
        </div>

        {/* ROW — Manufacturer + Unit */}
        <div className="flex gap-4">
          <div className="w-1/2">
            <label className="label">Manufacturer</label>
            <input
              name="manufacturer_name"
              className="input"
              placeholder="Manufacturer"
              value={form.manufacturer_name}
              onChange={handleChange}
            />
          </div>

          <div className="w-1/2 flex items-end gap-2">
            <div className="flex-1 min-w-0">
              <label htmlFor="product-base-unit" className="label">Base Unit</label>
              <SearchableSelect
                id="product-base-unit"
                placeholder="Select"
                value={form.unit_id}
                triggerClassName="rounded-md border-slate-300 focus:border-[#0146AD]"
                options={[
                  { value: "", label: "Select" },
                  ...units.map((unit) => ({
                    value: String(unit.id),
                    label:
                      unit.short_name && unit.short_name !== unit.name
                        ? `${unit.name} (${unit.short_name})`
                        : unit.name,
                  })),
                ]}
                onChange={(val) =>
                  setForm((prev) => ({ ...prev, unit_id: String(val ?? "") }))
                }
              />
            </div>
            <button
              type="button"
              aria-label="New base unit"
              onClick={() => {
                setUnitFormKey((key) => key + 1);
                setOpenUnit(true);
              }}
              className="h-9 bg-[#0146AD] text-white px-3 rounded"
            >
              +
            </button>
          </div>
        </div>

        {/* Barcode */}
        {renderBarcodeAssignment()}

        {/* Non-Inventory */}
        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            name="is_non_inventory"
            checked={form.is_non_inventory}
            onChange={handleChange}
          />
          <span>Non-Inventory Item</span>
        </div>

        {/* Calculate Tax on Margin (2026-09-23): billing honours this flag
            -- Sales Invoice / POS tax the eligible margin over a frozen
            acquisition cost (backend services/billing/marginTaxService.py;
            preview mirror utils/taxCalculation.ts). Disabled for Service /
            Non-Inventory items: no acquisition cost to take a margin over. */}
        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            name="is_tax_on_margin"
            checked={form.is_tax_on_margin}
            disabled={!isTaxOnMarginAllowed(form.item_type, form.is_non_inventory)}
            onChange={handleChange}
          />
          <span>Calculate Tax on Margin</span>
          <InfoTooltip
            label="About Calculate Tax on Margin"
            text={
              isTaxOnMarginAllowed(form.item_type, form.is_non_inventory)
                ? "Tax is calculated on the eligible positive margin instead of the full selling value."
                : "Available only for inventory items with an acquisition cost."
            }
          />
        </div>

        {/* Show in KOT / Kitchen Station -- Restaurant/Cafe-only concepts.
            Was rendering unconditionally for every business_category
            (Grocery/Pharmacy/etc had no use for kitchen routing but saw
            these fields anyway). See
            project_kot_category_leak_2026_09_09.md. */}
        {isRestaurantOrCafe && (
          <>
            {/* Show in KOT — kitchen grid visibility */}
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                name="show_in_kot"
                checked={form.show_in_kot}
                onChange={handleChange}
              />
              <span>Show in KOT</span>
              <span className="text-xs text-gray-400">
                (appears in the kitchen ordering grid)
              </span>
            </div>

            {/* Requires Kitchen Preparation — OFF = direct-service item (bottled
                water, packaged drinks): sellable through Restaurant/Cafe POS with
                no kitchen assignment, never shown on KDS or kitchen tickets, still
                billed and stock-posted. Independent of Show in KOT. */}
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                name="requires_kitchen"
                checked={form.requires_kitchen}
                onChange={handleChange}
              />
              <span>Requires Kitchen Preparation</span>
              <span className="text-xs text-gray-400">
                (turn off for ready-to-serve items; no kitchen station needed)
              </span>
            </div>

            {/* Kitchen Station — which kot_kitchens row preps this item.
                Snapshot-copied onto KOTItem.kitchen_id at KOT creation, read by
                a kitchen_staff user's /kds queue (repository/billing/
                KotRepository.py::get_kitchen_queue). Only meaningful when Show
                in KOT is on, but left selectable regardless -- an admin might
                toggle Show in KOT later without re-visiting this field.
                Restricted to staff_role==admin -- cashier/waiter have ITEM
                permission on this form too but should not be reassigning
                kitchen routing. */}
            {/* A new item must get its station when saved (server refuses a kitchen item without one in a
                Restaurant/Cafe), so whoever creates it may choose it; re-routing an existing item stays admin-only. */}
            {(isAdminStaff || mode !== "edit") && form.requires_kitchen && (
              <div>
                <label className="label">Kitchen Station</label>
                <Select
                  name="kitchen_id"
                  value={form.kitchen_id}
                  className="input"
                  onChange={handleChange}
                >
                  <option value="">No Station Assigned</option>
                  {kitchens.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.name}
                    </option>
                  ))}
                </Select>
              </div>
            )}
          </>
        )}

        {/* ── SUB TABS ──────────────────────────────────────────────────────── */}
        {/* Non-Inventory Item follows the same "no stock tracking" ERP rule
            as a Service — Opening Stock / Stock Levels don't apply, so those
            tabs are hidden rather than shown-but-inert. */}
        <div className="flex gap-2 mt-4">
          {(
            form.is_non_inventory || portionEnabled
              ? (["PRICING", "IMAGE"] as SubTab[])
              : (
                  [
                    "PRICING",
                    "OPENING",
                    "STOCK",
                    ...(isElectronics ? (["ELECTRONICS"] as SubTab[]) : []),
                    "IMAGE",
                  ] as SubTab[]
                )
          ).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setSubTab(t)}
              className={`flex-1 py-2 rounded-md text-xs ${subTab === t ? "bg-[#0146AD] text-white" : "bg-gray-100"
                }`}
            >
              {t === "OPENING"
                ? "OPENING STOCK"
                : t === "STOCK"
                  ? "STOCK LEVELS"
                  : t}
            </button>
          ))}
        </div>

        {/* ── PRICING ───────────────────────────────────────────────────────── */}
        {subTab === "PRICING" && (
          <div className="grid grid-cols-1 gap-4 mt-4 text-sm sm:grid-cols-2">

            {/* Tax Master is the only tax source in this form. The selected rate is shown read-only
                (handleChange keeps it in sale_tax_percent / purchase_tax_percent, so calculations
                and payloads are unchanged). No master means no tax for a new item; a historical
                manual rate on an existing product is preserved and only displayed. */}
            <div className="sm:col-span-2 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:items-end">
              <div>
                <label htmlFor="hsn-sac-code" className="block mb-1 text-gray-600">{form.item_type === "service" ? "SAC Code" : "HSN Code"}</label>
                <input
                  id="hsn-sac-code"
                  className="input"
                  name="hsn_sac_code"
                  value={form.hsn_sac_code ?? ""}
                  onChange={handleChange}
                  placeholder="4-10 digits (optional)"
                  maxLength={14}
                  inputMode="numeric"
                  aria-describedby="hsn-sac-help"
                />
              </div>
              <p id="hsn-sac-help" className="text-xs text-slate-500 sm:pb-1">Optional product classification code. Saved on each invoice line for tax records.</p>
            </div>

            <div>
              <label className="block mb-1 text-gray-600">Sales Tax (Tax Master)</label>
              <Select
                name="default_sales_tax_id"
                className="input"
                value={form.default_sales_tax_id}
                onChange={handleChange}
              >
                <option value="">No tax</option>
                {taxes.map((tax) => (
                  <option key={tax.id} value={tax.id}>
                    {tax.tax_name} ({tax.sales_rate}{tax.calculation_type === "percentage" ? "%" : ""})
                  </option>
                ))}
              </Select>
              {(form.default_sales_tax_id || toNumber(form.sale_tax_percent) > 0) && (
                <p className="mt-1 text-xs text-slate-500">
                  {form.default_sales_tax_id
                    ? `Rate: ${form.sale_tax_percent}% (from Tax Master)`
                    : `Existing saved rate: ${form.sale_tax_percent}% (no Tax Master selected)`}
                </p>
              )}
            </div>

            <div>
              <label className="block mb-1 text-gray-600">Purchase Tax (Tax Master)</label>
              <Select
                name="default_purchase_tax_id"
                className="input"
                value={form.default_purchase_tax_id}
                onChange={handleChange}
              >
                <option value="">No tax</option>
                {taxes.map((tax) => (
                  <option key={tax.id} value={tax.id}>
                    {tax.tax_name} ({tax.purchase_rate}{tax.calculation_type === "percentage" ? "%" : ""})
                  </option>
                ))}
              </Select>
              {(form.default_purchase_tax_id || toNumber(form.purchase_tax_percent) > 0) && (
                <p className="mt-1 text-xs text-slate-500">
                  {form.default_purchase_tax_id
                    ? `Rate: ${form.purchase_tax_percent}% (from Tax Master)`
                    : `Existing saved rate: ${form.purchase_tax_percent}% (no Tax Master selected)`}
                </p>
              )}
            </div>

            {portionEnabled ? (
              <div className="col-span-2 rounded-md border border-slate-200 bg-slate-50 p-3 text-xs text-slate-500">
                Purchase Cost, Margin, and Selling Price are set per size in the
                grid above — not shared across the group.
              </div>
            ) : (
            <>
            <div>
              <label className="label">Purchase Cost</label>
              <input
                name="purchase_cost"
                type="number"
                min="0"
                className="input"
                placeholder="0"
                value={form.purchase_cost}
                onChange={handlePricingFieldChange}
              />
            </div>

            <div>
              <label className="label">Margin %</label>
              <input
                name="margin_percent"
                disabled={!canPrice}
                title={canPrice ? undefined : PRICE_LOCKED_TITLE}
                type="number"
                className="input"
                placeholder="0"
                value={form.margin_percent}
                onChange={handlePricingFieldChange}
              />
            </div>

            <div>
              <label className="label">Margin Amount</label>
              <input
                name="margin_amount"
                disabled={!canPrice}
                title={canPrice ? undefined : PRICE_LOCKED_TITLE}
                type="number"
                className="input"
                placeholder="0"
                value={form.margin_amount}
                onChange={handlePricingFieldChange}
              />
            </div>

            <div>
              <label className="label">Selling Price (Tax Exc)</label>
              <input
                name="selling_price_exc_tax"
                disabled={!canPrice}
                title={canPrice ? undefined : PRICE_LOCKED_TITLE}
                type="number"
                className="input"
                placeholder="0"
                value={form.selling_price_exc_tax}
                onChange={handlePricingFieldChange}
              />
              {(() => {
                // Allowed state (clearance, damaged/old stock, negotiated
                // price ...) -- an informational amber note, never a
                // validation error, and never blocks Create/Update.
                const below = belowCostInfo(form.selling_price_exc_tax, form.purchase_cost);
                if (!below) return null;
                const pct = parseFloat(below.lossPct.toFixed(2));
                return (
                  <p className="mt-1 text-xs text-amber-600" role="status">
                    Below purchase cost — expected loss{" "}
                    {currencySymbol}
                    {/^[A-Za-z]+$/.test(currencySymbol) ? " " : ""}
                    {formatMoney(below.loss)} ({pct}%).
                  </p>
                );
              })()}
            </div>

            <div>
              <label className="label">Selling Price (Tax Inc)</label>
              <input
                name="selling_price_inc_tax"
                disabled={!canPrice}
                title={canPrice ? undefined : PRICE_LOCKED_TITLE}
                type="number"
                className="input"
                placeholder="0"
                value={form.selling_price_inc_tax}
                onChange={handlePricingFieldChange}
              />
            </div>

            <div>
              <label className="label">MRP (Tax Inc)</label>
              <input
                name="mrp"
                disabled={!canPrice}
                title={canPrice ? undefined : PRICE_LOCKED_TITLE}
                type="number"
                min="0"
                className="input"
                placeholder="Printed maximum retail price"
                aria-label="MRP"
                value={form.mrp}
                onChange={handleChange}
              />
              {Number(form.mrp) > 0 && Number(form.selling_price_inc_tax) > Number(form.mrp) && (
                <p className="mt-1 text-xs text-amber-600" role="status">Selling price is above MRP.</p>
              )}
            </div>

            <div>
              <label className="label">Maximum Selling Rate</label>
              <input
                name="max_selling_rate"
                disabled={!canPrice}
                title={canPrice ? undefined : PRICE_LOCKED_TITLE}
                type="number"
                className="input"
                placeholder="0"
                value={form.max_selling_rate}
                onChange={handleChange}
              />
            </div>
            </>
            )}
          </div>
        )}

        {/* ── OPENING STOCK ─────────────────────────────────────────────────── */}
        {subTab === "OPENING" && !form.is_non_inventory && !portionEnabled && (
          <OpeningStockTab
            entries={openingStocks}
            setEntries={setOpeningStocks}
            units={units}
            trackingMode={form.tracking_mode}
            productId={mode === "edit" && initialData?.base_unit_id ? Number(initialData.id) : undefined}
          />
        )}

        {/* ── STOCK LEVEL ───────────────────────────────────────────────────── */}
        {subTab === "STOCK" && !form.is_non_inventory && !portionEnabled && (
          <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
            <div>
              <label className="label">Minimum Stock Qty</label>
              <input
                name="min_stock_qty"
                type="number"
                className="input"
                placeholder="0"
                value={form.min_stock_qty}
                onChange={handleChange}
              />
            </div>
            <div>
              <label className="label">Maximum Stock Qty</label>
              <input
                name="max_stock_qty"
                type="number"
                className="input"
                placeholder="0"
                value={form.max_stock_qty}
                onChange={handleChange}
              />
            </div>
            <div>
              <label className="label">Re Order Level</label>
              <input
                name="reorder_level"
                type="number"
                className="input"
                placeholder="0"
                value={form.reorder_level}
                onChange={handleChange}
              />
            </div>
            <div>
              <label className="label">Unit</label>
              <Select
                name="stock_unit_id"
                className="input"
                value={form.stock_unit_id}
                onChange={handleChange}
              >
                <option value="">Select</option>
                {units.map((unit) => (
                  <option key={unit.id} value={unit.id}>
                    {unit.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="col-span-2 flex items-start gap-2 rounded-md border border-slate-200 bg-white px-3 py-2">
              <input
                id="requires_batch"
                name="requires_batch"
                type="checkbox"
                checked={form.requires_batch}
                onChange={handleChange}
                className="mt-0.5"
              />
              <label htmlFor="requires_batch" className="text-sm text-slate-700">
                <span className="font-medium">Require batch on every sale</span>
                <div className="text-xs text-slate-500">
                  When checked, Invoice, POS, and Stock Adjustment (out) cannot sell/remove stock
                  of this product without a valid batch selected — enforced server-side. Leave
                  unchecked for products that don't need batch/expiry tracking.
                </div>
              </label>
            </div>
            <div className="col-span-2 rounded-md border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-500">
              Expiry dates are tracked per batch, not on the product itself — add or view expiry
              when creating/selecting a batch in Purchase, or check the Item Expiry Report.
            </div>
          </div>
        )}

        {/* ── ELECTRONICS ───────────────────────────────────────────────────── */}
        {subTab === "ELECTRONICS" && isElectronics && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="label">Product Type</label>
                <Select
                  name="product_type"
                  className="input"
                  value={electronicsDetails.product_type}
                  onChange={handleElectronicsProductTypeChange}
                >
                  <option value="">Select</option>
                  {Object.entries(ELECTRONICS_PRODUCT_TYPE_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="label">Tracking Mode</label>
                <Select
                  name="tracking_mode"
                  className="input"
                  value={form.tracking_mode}
                  onChange={handleTrackingModeChange}
                >
                  <option value="quantity">Quantity Tracked</option>
                  <option value="serial">Serial Tracked</option>
                  <option value="imei">IMEI Tracked</option>
                </Select>
              </div>
            </div>

            <div className="rounded-md border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-500">
              Serial Tracked and IMEI Tracked products get their actual Serial
              Number / IMEI captured per physical unit at Purchase — not here on
              the Product Master. This picks the tracking policy only.
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="label">Brand</label>
                <input
                  name="brand"
                  className="input"
                  placeholder="e.g. Samsung"
                  value={electronicsDetails.brand}
                  onChange={handleElectronicsFieldChange}
                />
              </div>
              <div>
                <label className="label">Model</label>
                <input
                  name="model"
                  className="input"
                  placeholder="e.g. Galaxy S25"
                  value={electronicsDetails.model}
                  onChange={handleElectronicsFieldChange}
                />
              </div>
              <div>
                <label className="label">Model Number</label>
                <input
                  name="model_number"
                  className="input"
                  value={electronicsDetails.model_number}
                  onChange={handleElectronicsFieldChange}
                />
              </div>
              <div>
                <label className="label">Country of Origin</label>
                <input
                  name="country_of_origin"
                  className="input"
                  value={electronicsDetails.country_of_origin}
                  onChange={handleElectronicsFieldChange}
                />
              </div>
              <div>
                <label className="label">Color</label>
                <input
                  name="color"
                  className="input"
                  value={electronicsDetails.color}
                  onChange={handleElectronicsFieldChange}
                />
              </div>
              <div>
                <label className="label">Variant</label>
                <input
                  name="variant"
                  className="input"
                  placeholder="e.g. 256GB"
                  value={electronicsDetails.variant}
                  onChange={handleElectronicsFieldChange}
                />
              </div>
              <div>
                <label className="label">Warranty Period (months)</label>
                <input
                  name="warranty_period"
                  type="number"
                  className="input"
                  placeholder="0"
                  value={electronicsDetails.warranty_period}
                  onChange={handleElectronicsFieldChange}
                />
              </div>
              <div>
                <label className="label">Warranty Type</label>
                <input
                  name="warranty_type"
                  className="input"
                  placeholder="e.g. Manufacturer, Onsite"
                  value={electronicsDetails.warranty_type}
                  onChange={handleElectronicsFieldChange}
                />
              </div>
            </div>

            {(ELECTRONICS_TYPE_FIELDS[electronicsDetails.product_type] ?? []).length > 0 && (
              <div>
                <div className="mb-2 rounded-md bg-[#0146AD] py-2 text-center text-xs font-semibold text-white">
                  KEY SPECIFICATIONS —{" "}
                  {ELECTRONICS_PRODUCT_TYPE_LABELS[electronicsDetails.product_type]}
                </div>
                <div className="grid grid-cols-2 gap-4">
                  {ELECTRONICS_TYPE_FIELDS[electronicsDetails.product_type].map((spec) => (
                    <div key={spec.key}>
                      <label className="label">{spec.label}</label>
                      <input
                        className="input"
                        value={electronicsDetails.key_specifications[spec.key] ?? ""}
                        onChange={(e) => handleElectronicsSpecChange(spec.key, e.target.value)}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── IMAGE ─────────────────────────────────────────────────────────── */}
        {subTab === "IMAGE" && (
          <div className="flex flex-col items-center gap-4 mt-6">
            {form.image_url && (
              <img
                src={form.image_url}
                alt="product"
                className="w-32 h-32 object-cover rounded border"
              />
            )}
            <label className="border px-6 py-3 rounded flex items-center gap-2 cursor-pointer">
              ☁️ Choose File
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => {
                    setForm((prev) => ({
                      ...prev,
                      image_url:
                        typeof reader.result === "string" ? reader.result : "",
                    }));
                  };
                  reader.readAsDataURL(file);
                }}
              />
            </label>
          </div>
        )}
      </div>
      )
      ) : (
        <div className="space-y-5 text-sm">
          <div>
            <label className="label">Specifications</label>
            <textarea
              name="specifications"
              className="input min-h-[140px] resize-y py-3"
              placeholder="Specifications"
              value={form.specifications}
              onChange={handleChange}
            />
          </div>

          <div className="border-t border-slate-200 pt-5">
            <p className="mb-3 font-semibold text-[#0d254b]">Custom Fields</p>
            <div className="w-full max-w-md rounded-md border border-slate-300 bg-white px-4 py-3 text-[#0d254b]">
              <p className="font-semibold">No Custom Fields Available!</p>
              <p className="mt-1 text-sm">
                To create custom fields goto : Settings &gt; Custom Fields
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ── DRAWERS ────────────────────────────────────────────────────────────── */}
      <RightDrawer
        open={openCategory}
        onClose={() => {
          setOpenCategory(false);
          setCategoryFormKey((key) => key + 1);
        }}
        title="Create Category"
        onSubmit={handleCreateCategory}
        submitLabel={creatingCategory ? "CREATING..." : "CREATE"}
        submitDisabled={creatingCategory}
      >
        <CategoryForm
          key={categoryFormKey}
          setFormData={setCategoryFormData}
          onSuccess={() => {
            setOpenCategory(false);
            setCategoryFormKey((key) => key + 1);
            loadCategories();
          }}
        />
      </RightDrawer>
      <RightDrawer
        open={openUnit}
        onClose={() => {
          setOpenUnit(false);
          setUnitFormData(null);
          setUnitFormKey((key) => key + 1);
        }}
        title="Create Unit"
        onSubmit={handleCreateUnit}
        submitLabel={creatingUnit ? "CREATING..." : "CREATE"}
        submitDisabled={creatingUnit}
      >
        <UnitForm
          key={unitFormKey}
          setFormData={setUnitFormData}
          onSuccess={() => {
            setOpenUnit(false);
            setUnitFormKey((key) => key + 1);
            loadUnits();
          }}
        />
      </RightDrawer>
    </div>
  );
}

// ─── Opening Stock Tab ────────────────────────────────────────────────────────

interface OpeningStockTabProps {
  entries: OpeningStockRow[];
  setEntries: React.Dispatch<React.SetStateAction<OpeningStockRow[]>>;
  units: any[];
  trackingMode: string;
  // Saved product with a verified base unit: unit choice and base quantity come from the server preview.
  productId?: number;
}

function OpeningStockTab({ entries, setEntries, units, trackingMode, productId }: OpeningStockTabProps) {
  const [locationId, setLocationId] = useState("");
  const [unitId, setUnitId] = useState("");
  const [qty, setQty] = useState("");
  const [content, setContent] = useState("");
  const [basePreview, setBasePreview] = useState<string | null>(null);
  const usesPicker = Boolean(productId) && trackingMode !== "serial" && trackingMode !== "imei";
  const [cost, setCost] = useState("");
  const [effectiveDate, setEffectiveDate] = useState(() => tenantToday());
  const [primaryIdentifiers, setPrimaryIdentifiers] = useState("");
  const [secondaryImeis, setSecondaryImeis] = useState("");
  const [stockLocations, setStockLocations] = useState<any[]>([]);
  const [stockLocationsLoading, setStockLocationsLoading] = useState(false);
  const [stockLocationsError, setStockLocationsError] = useState("");

  useEffect(() => {
    setStockLocationsLoading(true);
    setStockLocationsError("");
    getStockLocations()
      .then((res) => setStockLocations(getResponseList(res)))
      .catch(() => {
        setStockLocations([]);
        setStockLocationsError("Stock locations could not be loaded");
      })
      .finally(() => setStockLocationsLoading(false));
  }, []);

  const handleAdd = () => {
    if (!locationId || !unitId || !qty) {
      toast.error("Please fill stock location, unit and opening stock");
      return;
    }
    if (usesPicker && !basePreview) {
      toast.error("The quantity in this unit is not valid yet; fix the highlighted message first");
      return;
    }
    const quantity = Number(qty);
    const serialized = trackingMode === "serial" || trackingMode === "imei";
    let serializedUnits: OpeningStockRow["units"] = [];
    if (serialized) {
      if (!Number.isInteger(quantity) || quantity <= 0) {
        toast.error("Serialized opening stock must be a positive whole number");
        return;
      }
      const primary = primaryIdentifiers
        .split(/\r?\n/)
        .map((value) => value.trim())
        .filter(Boolean);
      if (primary.length !== quantity) {
        toast.error(`Enter exactly ${quantity} ${trackingMode === "imei" ? "IMEI1" : "serial"} identifier(s)`);
        return;
      }
      const secondary = secondaryImeis.split(/\r?\n/).map((value) => value.trim());
      while (secondary.length < quantity) secondary.push("");
      if (secondary.slice(quantity).some(Boolean)) {
        toast.error(`Enter no more than ${quantity} IMEI2 identifier(s)`);
        return;
      }
      const allIdentifiers = trackingMode === "imei"
        ? [...primary, ...secondary.slice(0, quantity).filter(Boolean)]
        : primary;
      const existingIdentifiers = entries.flatMap((entry) =>
        (entry.units || []).flatMap((unit) =>
          [unit.serial_number, unit.imei1, unit.imei2]
            .map((value) => (value || "").trim())
            .filter(Boolean),
        ),
      );
      const transactionIdentifiers = [...existingIdentifiers, ...allIdentifiers];
      if (new Set(transactionIdentifiers).size !== transactionIdentifiers.length) {
        toast.error("Serial/IMEI identifiers must be unique");
        return;
      }
      serializedUnits = primary.map((identifier, index) => trackingMode === "imei"
        ? { imei1: identifier, imei2: secondary[index] || null }
        : { serial_number: identifier });
    }
    const selectedLocation = stockLocations.find(
      (location) => String(location.id) === locationId,
    );
    const selectedUnit = units.find((u) => String(u.id) === unitId);
    setEntries((prev) => [
      ...prev,
      {
        location_id: Number(locationId) || 0,
        unit_id: Number(unitId),
        quantity,
        purchase_cost: parseFloat(cost) || 0,
        effective_date: effectiveDate || undefined,
        units: serializedUnits,
        location_label: selectedLocation?.name ?? locationId,
        unit_label: selectedUnit?.name ?? unitId,
        package_content_qty: content.trim() || null,
        base_qty_preview: basePreview,
      },
    ]);
    setLocationId("");
    setUnitId("");
    setQty("");
    setContent("");
    setBasePreview(null);
    setCost("");
    setEffectiveDate(tenantToday());
    setPrimaryIdentifiers("");
    setSecondaryImeis("");
    toast.success("Opening stock added");
  };

  const handleRemove = (index: number) =>
    setEntries((prev) => prev.filter((_, i) => i !== index));

  return (
    <div className="mt-4 space-y-4">
      <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
        <div>
          <label className="label">Stock Location *</label>
          <Select
            className="input"
            value={locationId}
            onChange={(e) => setLocationId(e.target.value)}
          >
            <option value="">Select</option>
            {stockLocationsLoading && (
              <option value="" disabled>
                Loading stock locations...
              </option>
            )}
            {!stockLocationsLoading && stockLocationsError && (
              <option value="" disabled>
                {stockLocationsError}
              </option>
            )}
            {!stockLocationsLoading && !stockLocationsError && stockLocations.length === 0 && (
              <option value="" disabled>
                No stock locations found
              </option>
            )}
            {stockLocations.map((location) => (
              <option key={location.id} value={location.id}>
                {location.name}
              </option>
            ))}
          </Select>
        </div>
        {(trackingMode === "serial" || trackingMode === "imei") && (
          <div className="sm:col-span-2 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">
                {trackingMode === "imei" ? "IMEI1" : "Serial Number"} — one per line *
              </label>
              <textarea
                className="input min-h-28"
                value={primaryIdentifiers}
                onChange={(event) => setPrimaryIdentifiers(event.target.value)}
                placeholder={trackingMode === "imei" ? "IMEI001-OPEN\nIMEI002-OPEN" : "SERIAL001-OPEN\nSERIAL002-OPEN"}
              />
            </div>
            {trackingMode === "imei" && (
              <div>
                <label className="label">IMEI2 — optional, matching line order</label>
                <textarea
                  className="input min-h-28"
                  value={secondaryImeis}
                  onChange={(event) => setSecondaryImeis(event.target.value)}
                  placeholder={"IMEI001-SLOT2\nIMEI002-SLOT2"}
                />
              </div>
            )}
          </div>
        )}
        <div>
          <label className="label">Opening Unit</label>
          {usesPicker ? (
            <UnitQuantityPicker
              productId={productId}
              unitId={unitId ? Number(unitId) : null}
              qty={qty}
              content={content}
              side="stock"
              applyDefault
              onChange={({ unit_id, package_content_qty }: { unit_id: number; package_content_qty: string }) => {
                setUnitId(String(unit_id));
                setContent(package_content_qty);
              }}
              onPreview={(snap: { base_qty?: string } | null) => setBasePreview(snap?.base_qty ?? null)}
            />
          ) : (
            <>
              <Select
                className="input"
                value={unitId}
                onChange={(e) => setUnitId(e.target.value)}
              >
                <option value="">Select</option>
                {units.map((unit) => (
                  <option key={unit.id} value={unit.id}>
                    {unit.name}
                  </option>
                ))}
              </Select>
              {trackingMode !== "serial" && trackingMode !== "imei" && (
                <input
                  className="input mt-2"
                  inputMode="decimal"
                  aria-label="Content per unit"
                  placeholder="Content per unit (Editable / Variable units only)"
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                />
              )}
            </>
          )}
        </div>
        <div>
          <label className="label">Opening Stock *</label>
          <input
            className="input"
            type="number"
            min={trackingMode === "serial" || trackingMode === "imei" ? 1 : undefined}
            step={trackingMode === "serial" || trackingMode === "imei" ? 1 : "any"}
            placeholder="Opening Stock"
            value={qty}
            onChange={(e) => setQty(e.target.value)}
          />
        </div>
        <div>
          <label className="label">Purchase Cost (per selected unit)</label>
          <input
            className="input"
            type="number"
            placeholder="Purchase Cost"
            value={cost}
            onChange={(e) => setCost(e.target.value)}
          />
        </div>
        <div>
          <label className="label">Effective Date</label>
          <input
            className="input"
            type="date"
            max={tenantToday()}
            value={effectiveDate}
            onChange={(e) => setEffectiveDate(e.target.value)}
          />
        </div>
      </div>

      <button
        type="button"
        onClick={handleAdd}
        className="rounded-md bg-[#0146AD] px-5 py-2 text-sm font-semibold text-white"
      >
        Add
      </button>

      <table className="w-full text-sm mt-3 border-collapse">
        <thead className="bg-slate-50 text-slate-600">
          <tr>
            <th className="border-b border-slate-200 p-3 text-left font-semibold">Location</th>
            <th className="border-b border-slate-200 p-3 text-left font-semibold">Stock</th>
            <th className="border-b border-slate-200 p-3 text-left font-semibold">Unit</th>
            <th className="border-b border-slate-200 p-3 text-left font-semibold">Purchase Cost</th>
            <th className="border-b border-slate-200 p-3 text-left font-semibold">Effective Date</th>
            <th className="border-b border-slate-200 p-3 text-left font-semibold">Identifiers</th>
            <th className="border-b border-slate-200 p-3 text-center font-semibold">Actions</th>
          </tr>
        </thead>
        <tbody>
          {entries.length === 0 ? (
            <tr>
              <td colSpan={7} className="border-b border-slate-200 p-8 text-center text-slate-500">
                No opening stock entries. Use the form above to add stock per location.
              </td>
            </tr>
          ) : (
            entries.map((e, i) => (
              <tr key={i} className="border-b border-slate-200">
                <td className="p-3 text-slate-700">
                  {e.location_label ?? (e.location_id === 0 ? "IN Store" : e.location_id)}
                </td>
                <td className="p-3 text-slate-700">
                  {e.quantity}
                  {e.base_qty_preview && String(e.base_qty_preview) !== String(e.quantity) && (
                    <span className="block text-xs text-slate-500">= {e.base_qty_preview} base</span>
                  )}
                </td>
                <td className="p-3 text-slate-700">
                  {e.unit_label ?? e.unit_id}
                  {e.package_content_qty && <span className="block text-xs text-slate-500">content {e.package_content_qty}</span>}
                </td>
                <td className="p-3 text-slate-700">{e.purchase_cost}</td>
                <td className="p-3 text-slate-700">{e.effective_date ? formatDisplayDate(e.effective_date) : "—"}</td>
                <td className="p-3 text-slate-700">
                  {(e.units || []).map((unit) => unit.imei1 || unit.serial_number).filter(Boolean).join(", ") || "—"}
                </td>
                <td className="p-3 text-center">
                  <button
                    type="button"
                    onClick={() => handleRemove(i)}
                    className="text-red-500 hover:underline text-xs"
                  >
                    ✕
                  </button>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      <button type="button" className="border px-4 py-2 rounded text-blue-600">
        Add Serial Number (Optional)
      </button>
    </div>
  );
}
