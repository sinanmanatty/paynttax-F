import { useEffect, useRef, useState } from "react";
import { useTotalRoundingStep } from "../../hooks/useTotalRoundingStep";
import { withPartyIdentity } from "../../utils/printPartyIdentity";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { ChevronDown, ChevronUp } from "lucide-react";
import toast from "react-hot-toast";

import Layout from "../../components/layout/Layout";
import { useUIStore } from "../../store/uiStore";
import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";
import ProductTable, { type InitialItem } from "../../components/Billing/ProductTable";
import { usePriceListResolver } from "../../components/Billing/usePriceListResolver";
import LandedCostSection, { chargeErrors, landedChargesTotal } from "../../components/inventory/LandedCostSection";
import PaymentSection from "../../components/Billing/PaymentSection";
import SummaryCard, { type AdjustmentLine } from "../../components/Billing/SummaryCard";
import DeleteConfirmPopup from "../../components/common/DeleteConfirmPopup";
import DraftsModal, { type DraftRow } from "../../components/common/DraftsModal";
import BillingField from "../../components/Billing/BillingField";
import { inputCls } from "../../components/Billing/billingStyles";
import SupplierSearchInput, { CASH_PURCHASE_ID } from "../../components/common/SupplierSearchInput";
import { useSupplierLedgerBalance } from "../../components/common/useSupplierLedgerBalance";
import TaxModeToggle from "../../components/Billing/TaxModeToggle";
import MoreSalesInfoDrawer from "../../components/Billing/MoreSalesInfoDrawer";
import CreateItemDrawer from "../../components/Billing/CreateItemDrawer";
import { usePrintModal } from "../../context/PrintModalContext";
import CreatePurchaseFromModal from "../../components/billing&inventory/Createpurchasefrommodal";
import { getProducts } from "../../services/creations/productService";
import { getSupplierById } from "../../services/creations/supplierService";
import {
  updateFormStateWithSharedMoreInfo,
  useSharedMoreInfoDefaults,
} from "../../components/Billing/sharedMoreInfo";
import { usePersistentBooleanState } from "../../hooks/usePersistentBooleanState";
import { useDocumentUnsavedWarning } from "../../hooks/useDocumentUnsavedWarning";
import { todayLocalDate } from "../../utils/localDate";
import { getTaxProfile } from "../../utils/taxLabels";

import {
  createPurchase,
  getNextPurchaseNo,
  getPurchaseById,
  updatePurchase,
  getPurchaseFromPO,
  getPurchaseDrafts,
  deleteDraftPurchase,
  type PurchaseCreate,
  type PurchaseItemCreate,
  type PurchaseSourceType,
} from "../../services/inventory/purchaseService";
import { createCheckoutStore, isUncertainOutcome } from "../../components/payment/checkoutIdempotency";
import { getPrintablePaymentMode } from "../../utils/printBankDetails";
import PurchaseOrderVarianceNotice from "../../components/Billing/PurchaseOrderVarianceNotice";
import { unmappedTaxLoadMessage, unmappedTaxSaveMessage } from "../../utils/purchaseOrderTaxMapping";
import {
  buildPurchaseOrderVariance,
  purchaseOrderReferenceFromPrefill,
  type PurchaseOrderReference,
} from "../../utils/purchaseOrderVariance";
import { createBasePrintSnapshot, getTenantCurrency, usePrintCompanyProfile } from "../../utils/printCompanyProfile";
import { printBranchOf } from "../../utils/printBranch";
import { buildSavedPurchasePrintSnapshot, unwrapSavedPurchase } from "../../utils/purchasePrint";
import { ADMIN_BRANCH_VIEW_ONLY_HINT, useAdminBranchViewOnly } from "../../store/useAdminBranchViewOnly";
import { currencyCode, formatMoney } from "../../utils/currency";
import { paymentSlack, roundMoney } from "../../utils/money";

// ─── Info Cell ────────────────────────────────────────────────────────────────

function InfoCell({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid min-w-0 grid-cols-[104px_minmax(0,1fr)] sm:grid-cols-[116px_minmax(0,1fr)] border border-slate-200">
      <div className="flex min-h-8 items-center justify-center bg-slate-100 px-2 py-1 text-center text-sm font-semibold leading-tight text-[#102c57]">
        {label}
      </div>
      <div className="flex h-8 items-center px-3 text-sm text-[#102c57]">
        {children}
      </div>
    </div>
  );
}

// ─── Purchase Form ────────────────────────────────────────────────────────────

interface PurchaseFormProps {
  formState: Record<string, any>;
  supplierBalance: import("../../components/Billing/useCustomers").CustomerLedgerBalance;
  tenantCurrency: string;
  onFormChange: (key: string, value: any) => void;
  purchaseNo: string;
  purchaseDate: string;
  onDateChange: (d: string) => void;
  onCreateFromPO: () => void;
  onMoreInfo: () => void;
  onReport: () => void;
  onPrint: () => void;
  onDrafts: () => void;
}

function PurchaseForm({
  formState,
  supplierBalance,
  tenantCurrency,
  onFormChange,
  purchaseNo,
  purchaseDate,
  onDateChange,
  onCreateFromPO,
  onMoreInfo,
  onReport,
  onPrint,
  onDrafts,
}: PurchaseFormProps) {
  const [basicOpen, setBasicOpen] = usePersistentBooleanState(
    "paynttax.purchase.header.basicOpen",
    true,
  );
  const [advancedOpen, setAdvancedOpen] = usePersistentBooleanState(
    "paynttax.purchase.header.advancedOpen",
    true,
  );

  const h = (key: string, val: any) => onFormChange(key, val);

  return (
    <div className="bg-white">
      {/* ── Header ─────────────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-start justify-between gap-4 px-4 py-3">
        <div>
          <h2 className="text-lg font-semibold text-[#102c57]">Purchase Invoice</h2>
          <p className="text-xs text-gray-400">To Manage Purchase Invoices.</p>
        </div>

        <div className="flex w-[760px] max-w-full flex-col items-end gap-2">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setAdvancedOpen((o) => !o)}
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0146AD] text-white shadow-sm transition-colors hover:bg-[#003f98]"
              title={advancedOpen ? "Hide form fields" : "Show form fields"}
            >
              {advancedOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
            </button>
            <button
              type="button"
              onClick={() => setBasicOpen((o) => !o)}
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0146AD] text-white shadow-sm transition-colors hover:bg-[#003f98]"
              title={basicOpen ? "Hide header info" : "Show header info"}
            >
              {basicOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
            </button>
          </div>

          {basicOpen && (
            <>
              <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2">
                <InfoCell label="Purchase No">
                  <span>{purchaseNo || "—"}</span>
                </InfoCell>
                <InfoCell label="Date">
                  <input
                    type="date"
                    value={purchaseDate}
                    onChange={(e) => onDateChange(e.target.value)}
                    className="h-7 w-full bg-transparent text-sm outline-none"
                  />
                </InfoCell>
                <InfoCell label="Employee">
                  <input
                    readOnly
                    value={formState.employee_name || "Default"}
                    className="h-7 w-full bg-transparent text-sm text-slate-400 outline-none cursor-default"
                  />
                </InfoCell>
                <InfoCell label="Stock Location">
                  <input
                    readOnly
                    value={formState.stock_location_name || "—"}
                    className="h-7 w-full bg-transparent text-sm text-slate-400 outline-none cursor-default"
                  />
                </InfoCell>
              </div>

              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={onDrafts}
                  className="h-9 rounded-md bg-[#0146AD] px-3 text-sm font-bold text-white transition-colors hover:bg-[#003f98]"
                >
                  Drafts
                </button>
                <button
                  type="button"
                  onClick={onCreateFromPO}
                  className="h-9 rounded-md bg-[#0146AD] px-3 text-sm font-bold text-white transition-colors hover:bg-[#003f98]"
                >
                  Create Purchase From
                </button>
                <button
                  type="button"
                  onClick={onMoreInfo}
                  className="h-9 rounded-md bg-[#0146AD] px-3 text-sm font-bold text-white transition-colors hover:bg-[#003f98]"
                >
                  More Info
                </button>
                <button
                  type="button"
                  onClick={onReport}
                  className="h-9 rounded-md bg-[#0146AD] px-3 text-sm font-bold text-white transition-colors hover:bg-[#003f98]"
                >
                  Report
                </button>
                <button
                  type="button"
                  onClick={onPrint}
                  className="flex h-9 w-9 items-center justify-center rounded-md bg-[#0146AD] text-white transition-colors hover:bg-[#003f98]"
                  aria-label="Print"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="6 9 6 2 18 2 18 9" /><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" /><rect x="6" y="14" width="12" height="8" />
                  </svg>
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {advancedOpen && (
        <div className="space-y-4 border-t border-gray-200 px-4 pb-4 pt-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <BillingField label="Invoice Number *">
              <input
                value={formState.invoice_number || ""}
                onChange={(e) => h("invoice_number", e.target.value)}
                placeholder="Invoice Number"
                className={inputCls}
              />
            </BillingField>

            <BillingField label="Invoice Date *">
              <input
                type="date"
                value={formState.invoice_date || ""}
                onChange={(e) => h("invoice_date", e.target.value)}
                className={inputCls}
              />
            </BillingField>

            <BillingField label="Purchase Order Number">
              <input
                value={formState.purchase_order_no || ""}
                onChange={(e) => h("purchase_order_no", e.target.value)}
                placeholder="Purchase Order Number"
                className={inputCls}
              />
            </BillingField>

            <BillingField label="Purchase Order Date">
              <input
                type="date"
                value={formState.purchase_order_date || ""}
                onChange={(e) => h("purchase_order_date", e.target.value)}
                className={inputCls}
              />
            </BillingField>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <SupplierSearchInput
                value={formState.supplier_id ?? null}
                balance={supplierBalance}
                currency={tenantCurrency}
                label={formState.supplier_name || ""}
                onChange={(id, supplier) => {
                  h("supplier_id", id);
                  h("supplier_name", supplier.name);
                  h("phone", id === CASH_PURCHASE_ID ? "" : supplier.phone || "");
                  if (id === CASH_PURCHASE_ID && (!formState.payment_method || formState.payment_method === "CREDIT")) {
                    h("payment_method", "CASH");
                  }
                }}
                onClear={() => {
                  h("supplier_id", undefined);
                  h("supplier_name", "");
                  h("phone", "");
                }}
              />
            </div>

            <BillingField label="Phone Number">
              <input
                value={formState.phone || ""}
                onChange={(e) => h("phone", e.target.value)}
                placeholder="Phone Number"
                className={inputCls}
              />
            </BillingField>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function PurchasePage() {
  const { collapsed: sidebarCollapsed } = useUIStore();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const poIdFromUrl = searchParams.get("from_po");
  const type = "purchase";
  const { openPrintForm } = usePrintModal();

  const [purchaseNo, setPurchaseNo] = useState("");
  const [purchaseDate, setPurchaseDate] = useState(todayLocalDate());
  // Tracks whatever invoice_date the form was last reset to (blank-form
  // default, not a user edit) so the unsaved-changes guard below can tell
  // "today's date, auto-filled on load" apart from "user actually picked
  // a date" -- without this, invoice_date alone made every fresh page
  // visit look dirty, since the guard has no other way to know it's just
  // the default.
  const [defaultInvoiceDate, setDefaultInvoiceDate] = useState(todayLocalDate());
  const [formState, setFormState] = useState<Record<string, any>>({ invoice_date: defaultInvoiceDate });
  // Bumped whenever a purchase is loaded or the form is cleared, so
  // PaymentSection re-derives Multiple Mode from the new payments.
  const [paymentLoadKey, setPaymentLoadKey] = useState(0);
  useSharedMoreInfoDefaults(setFormState);

  // Tenant's own resolved currency, fetched once. Below, the fallback
  // chain ends in `|| undefined` (never a literal like "INR") -- if this
  // hasn't resolved yet when Save is pressed, `currency` is omitted from
  // the payload entirely rather than sending a fake explicit value, so the
  // backend's own resolver (utils.countryConfig.resolve_tenant_currency)
  // is the one that decides, instead of "explicit INR" winning by
  // accident over a real tenant/country-derived currency. Ref (not state)
  // since it's only read at load/submit time, not rendered.
  const tenantCurrencyRef = useRef<string>("");
  const [tenantCurrency, setTenantCurrency] = useState("");
  const purchaseListPriceResolver = usePriceListResolver(undefined, purchaseDate, false, {
    supplierId: formState.supplier_id,
    listType: "purchase",
    branchId: formState.branch_id,
    currency: formState.currency || tenantCurrency,
  });
  const supplierBalance = useSupplierLedgerBalance(
    Number(formState.supplier_id) > 0 ? Number(formState.supplier_id) : null,
  );
  useEffect(() => {
    getTenantCurrency().then((currency) => {
      tenantCurrencyRef.current = currency;
      setTenantCurrency(currency);
    });
  }, []);
  const [saving, setSaving] = useState(false);
  // Admin looking at another branch: saving is refused by the server, so Save is disabled.
  const branchViewOnly = useAdminBranchViewOnly();
  const saveTitle = branchViewOnly ? ADMIN_BRANCH_VIEW_ONLY_HINT : undefined;
  const [showFromSource, setShowFromSource] = useState(false);
  const [loadingSource, setLoadingSource] = useState(false);
  const [moreInfoOpen, setMoreInfoOpen] = useState(false);
  const [draftsOpen, setDraftsOpen] = useState(false);
  const [itemDrawerOpen, setItemDrawerOpen] = useState(false);
  const [prefillItems, setPrefillItems] = useState<InitialItem[] | null>(null);
  const [productTableResetKey, setProductTableResetKey] = useState(0);

  const [subTotal, setSubTotal] = useState(0);
  const [taxAmount, setTaxAmount] = useState(0);
  // Presentation only (SummaryCard "Taxable Amount" / "GST Amount (18%)" rows), same wiring as Sales Invoice.
  const [taxableTotal, setTaxableTotal] = useState(0);
  const [taxRate, setTaxRate] = useState<number | "multiple" | null>(null);
  const companyTaxProfile = usePrintCompanyProfile();
  const [taxComponents, setTaxComponents] = useState<{ component_name: string; amount: number }[]>([]);
  const [itemsTotal, setItemsTotal] = useState(0);
  const [grandTotal, setGrandTotal] = useState(0);

  const [discountAmount, setDiscountAmount] = useState(0);
  // A saved (posted) purchase from before ACC-06H2 (tax_calc_version null) keeps its legacy numbers on screen;
  // everything that will be saved from here (new, draft, PO conversion) uses the header-discount-before-VAT rule.
  const [legacyTaxPolicy, setLegacyTaxPolicy] = useState(false);
  // Reference figures of the Purchase Order being converted (ACC-06H2B): the PO-vs-invoice notice compares them
  // with the live invoice totals before saving. Informational only; null when no PO is being converted.
  const [poReference, setPoReference] = useState<PurchaseOrderReference | null>(null);
  const [adjustmentAmount, setAdjustmentAmount] = useState(0);
  // Adjustment Entry ledger lines (each posts to its own ledger); adjustmentAmount is their signed total.
  const [adjustmentLines, setAdjustmentLines] = useState<AdjustmentLine[]>([]);
  const roundingStep = useTotalRoundingStep();
  // Reverse charge: from the selected supplier on a new purchase; the saved snapshot on a loaded one.
  const [reverseCharge, setReverseCharge] = useState(false);
  const loadedReverseChargeRef = useRef<boolean | null>(null);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [successOpen, setSuccessOpen] = useState(false);
  const [savedPurchaseNo, setSavedPurchaseNo] = useState("");
  const [editingPurchaseId, setEditingPurchaseId] = useState<number | null>(null);

  // New purchase: follow the selected supplier's reverse charge flag (also for PO prefill). A loaded
  // purchase keeps its saved snapshot.
  useEffect(() => {
    if (editingPurchaseId) return; // loaded purchase: the loader set the saved snapshot
    const id = Number(formState.supplier_id);
    if (!(id > 0)) {
      setReverseCharge(false);
      return;
    }
    let cancelled = false;
    getSupplierById(id)
      .then((res) => {
        const s = res?.data?.data ?? res?.data;
        if (!cancelled) setReverseCharge(!!s?.reverse_charge);
      })
      .catch(() => {
        if (!cancelled) setReverseCharge(false);
      });
    return () => {
      cancelled = true;
    };
  }, [formState.supplier_id, editingPurchaseId]);

  // UOM v3 S11 landed cost: charges on this bill, whether the feature is effective, and the loaded status
  // (a posted purchase keeps its charges read-only).
  const [landedCharges, setLandedCharges] = useState<any[]>([]);
  const [landedAvailable, setLandedAvailable] = useState(false);
  const [landedOpen, setLandedOpen] = useState(false);
  const [loadedStatus, setLoadedStatus] = useState<string | null>(null);
  const landedTotal = landedChargesTotal(landedCharges);
  const payableTotal = roundMoney(grandTotal + landedTotal);
  // Totals-box "Landed cost" row: opens the charge editor, starting a first Freight charge when there is none.
  const openLandedCost = () => {
    setLandedOpen(true);
    if (landedCharges.length === 0 && loadedStatus !== "posted") {
      setLandedCharges([{ charge_type: "FREIGHT", basis: "QUANTITY", amount: "", description: "" }]);
    }
  };
  const unsavedNavigationWarning = useDocumentUnsavedWarning({
    formState,
    pageName: "Purchase",
    prefillItems,
    totals: [subTotal, taxAmount, itemsTotal, grandTotal, discountAmount, adjustmentAmount],
    defaultValues: { invoice_date: defaultInvoiceDate },
  });

  const getItemsRef = useRef<(() => PurchaseItemCreate[]) | null>(null);
  const printAfterSaveRef = useRef(false);
  // `saving` state is async: a fast double click can enter performSave twice before it renders.
  const saveInFlightRef = useRef(false);
  // Frozen key + request for a new purchase whose outcome was uncertain (timeout / no response).
  const purchaseStoreRef = useRef(createCheckoutStore<PurchaseCreate>());
  const loadedPurchaseIdRef = useRef<number | null>(null);
  const routeState = location.state as
    | {
        source?: string;
        purchaseId?: number;
        purchaseNo?: string;
      }
    | null;
  const isPurchaseReportEdit =
    routeState?.source === "purchase-report-edit" && Boolean(routeState.purchaseId);

  const loadNextPurchaseNo = () => {
    getNextPurchaseNo()
      .then((res) => setPurchaseNo(res.data?.data?.purchase_no ?? "PINV-0001"))
      .catch(() => { });
  };

  useEffect(() => {
    if (!isPurchaseReportEdit) loadNextPurchaseNo();
  }, [isPurchaseReportEdit]);

  const handleFormChange = (key: string, value: any) =>
    updateFormStateWithSharedMoreInfo(setFormState, key, value);

  // ── Load from a source document (Purchase Order / GRN), mirrors BillingPage's handleLoadFromSource ──
  const handleLoadFromSource = async (
    sourceType: PurchaseSourceType,
    _supplierId: number,
    sourceId: number,
  ) => {
    setLoadingSource(true);
    try {
      const [res, productResponse] = await Promise.all([
        getPurchaseFromPO(sourceId),
        getProducts(),
      ]);
      const trackingByProductId = new Map<number, string>(
        (productResponse.data?.data || []).map((product: { id: number; tracking_mode?: string }) => [
          product.id,
          product.tracking_mode || "quantity",
        ]),
      );
      const prefill = res.data?.data;
      if (!prefill) {
        toast.error("Could not load selected document");
        return;
      }
      setFormState((prev) => ({
        ...prev,
        supplier_id: prefill.supplier_id,
        supplier_name: prefill.supplier_name,
        phone: prefill.phone,
        currency: prefill.currency,
        tax_mode: prefill.tax_mode,
        purchase_order_id: prefill.purchase_order_id,
        purchase_order_no: prefill.purchase_order_no,
        purchase_order_date: String(prefill.purchase_order_date || "").split("T")[0] || prev.purchase_order_date,
        stock_location_id: prefill.stock_location_id ?? prev.stock_location_id,
        source_type: sourceType,
        source_id: sourceId,
        source_no: prefill.source_no,
      }));
      // The order's header discount / adjustment convert with it, so the invoice total matches the order.
      setDiscountAmount(Number(prefill.discount_amount || 0));
      setAdjustmentAmount(Number(prefill.adjustment_amount || 0));
      setAdjustmentLines([]);
      setPoReference(purchaseOrderReferenceFromPrefill(prefill));
      if (prefill.items?.length) {
        setPrefillItems(
          prefill.items.map((item: any) => ({
            product_id: item.product_id,
            product_name: item.product_name,
            product_code: item.product_code,
            tracking_mode: trackingByProductId.get(Number(item.product_id)) || "quantity",
            qty: Number(item.qty || 0),
            unit: item.unit || "Nos",
            purchase_unit_id: item.entered_unit_id || undefined,
            package_content_qty: item.package_content_qty == null ? undefined : String(item.package_content_qty),
            rate: Number(item.rate || 0),
            discount_pct: Number(item.discount_pct || 0),
            tax_pct: Number(item.tax_pct || 0),
            // Tax Master classification resolved by the server only when unambiguous (ACC-06J).
            tax_id: item.tax_id ?? null,
          })),
        );
      }
      const sourceLabel = sourceType === "purchase_order" ? "Purchase Order" : sourceType === "grn" ? "GRN" : "the source document";
      const sourceNo = prefill.source_no ?? prefill.purchase_order_no ?? prefill.grn_no ?? "";
      toast.success(`Loaded from ${sourceLabel}${sourceNo ? ` ${sourceNo}` : ""}`);
      const unmappedNotice = unmappedTaxLoadMessage(
        prefill.items || [],
        getTaxProfile(companyTaxProfile.country).taxLabel,
      );
      if (unmappedNotice) toast(unmappedNotice, { icon: "⚠️", duration: 9000 });
    } catch (err: any) {
      // 409 = Purchase Order is cancelled / converted: say so now instead of failing at Save.
      toast.error(
        err?.response?.status === 409 && err?.response?.data?.detail
          ? err.response.data.detail
          : "Failed to load source document",
      );
    } finally {
      setLoadingSource(false);
    }
  };

  useEffect(() => {
    if (poIdFromUrl) handleLoadFromSource("purchase_order", 0, Number(poIdFromUrl));
  }, [poIdFromUrl]);

  // Reusable loader — used by the route-state edit effect AND by "Load Draft".
  // Single code path so a loaded draft is edited in place, never duplicated.
  const loadPurchaseById = (purchaseId: number, fallbackNo?: string) => {
    setEditingPurchaseId(purchaseId);
    setLoadingSource(true);
    Promise.all([getPurchaseById(purchaseId), getProducts()])
      .then(([res, productResponse]) => {
        const trackingByProductId = new Map<number, string>(
          (productResponse.data?.data || []).map((product: { id: number; tracking_mode?: string }) => [
            product.id,
            product.tracking_mode || "quantity",
          ]),
        );
        const loaded = res.data?.data ?? res.data;
        loadedReverseChargeRef.current = !!loaded.reverse_charge;
        setReverseCharge(!!loaded.reverse_charge);
        setPurchaseNo(loaded.purchase_no || fallbackNo || "");
        setPurchaseDate(String(loaded.purchase_date || "").split("T")[0] || todayLocalDate());
        setFormState((prev) => ({
          ...prev,
          supplier_id: loaded.supplier_id || "",
          supplier_name: loaded.supplier_name || "",
          phone: loaded.phone || "",
          invoice_number: loaded.invoice_number || "",
          invoice_date: String(loaded.invoice_date || "").split("T")[0] || "",
          employee_id: loaded.employee_id || "",
          stock_location_id: loaded.stock_location_id || "",
          currency: loaded.currency || tenantCurrencyRef.current || undefined,
          tax_mode: loaded.tax_mode || "exclusive",
          payment_method: loaded.payment_method || "CREDIT",
          bank_id: loaded.bank_id ?? null,
          payments: loaded.payments || [],
          purchase_order_id: loaded.purchase_order_id || "",
          purchase_order_no: loaded.purchase_order_no || "",
          source_type: loaded.source_type || undefined,
          source_id: loaded.source_id || undefined,
          source_no: loaded.source_no || loaded.purchase_order_no || undefined,
          narration: loaded.narration || "",
        }));
        setPrefillItems(
          (loaded.items || []).map((item: any) => ({
            product_id: item.product_id,
            product_name: item.product_name,
            product_code: item.product_code,
            tracking_mode: trackingByProductId.get(Number(item.product_id)) || "quantity",
            qty: Number(item.qty || 0),
            unit: item.unit || "Nos",
            purchase_unit_id: item.entered_unit_id || undefined,
            package_content_qty: item.package_content_qty == null ? undefined : String(item.package_content_qty),
            rate: Number(item.rate || 0),
            discount_pct: Number(item.discount_pct || 0),
            tax_pct: Number(item.tax_pct || 0),
            // Keep the saved Tax Master classification so a reloaded purchase/draft re-saves with the same tax.
            tax_id: item.tax_id ?? null,
          })),
        );
        setDiscountAmount(Number(loaded.discount_amount || 0));
        setLegacyTaxPolicy(loaded.tax_calc_version == null && loaded.status !== "draft");
        setPoReference(null);   // a loaded saved purchase is not a conversion in progress
        setAdjustmentAmount(Number(loaded.adjustment_amount || 0));
        const savedLines: { ledger_id: number | string; ledger_name?: string | null; side?: string;
                            amount: number | string }[] = loaded.adjustment_lines || [];
        setAdjustmentLines(savedLines.map((l) => ({
          ledger_id: Number(l.ledger_id),
          ledger_name: l.ledger_name || `Ledger #${l.ledger_id}`,
          side: l.side === "CREDIT" ? "CREDIT" : "DEBIT",
          amount: Number(l.amount),
        })));
        setLoadedStatus(loaded.status || null);
        setLandedCharges((loaded.landed_costs || []).map((c: any) => ({
          charge_type: c.charge_type, basis: c.basis, amount: String(c.amount ?? ""), description: c.description || "",
        })));
        // PaymentSection re-derives Multiple Mode from THIS purchase's splits.
        setPaymentLoadKey((k) => k + 1);
        toast.success(`Loaded ${loaded.purchase_no || fallbackNo || "purchase"}`);
      })
      .catch(() => toast.error("Failed to load purchase"))
      .finally(() => setLoadingSource(false));
  };

  useEffect(() => {
    if (routeState?.source !== "purchase-report-edit" || !routeState.purchaseId) {
      return;
    }

    const purchaseId = Number(routeState.purchaseId);
    if (loadedPurchaseIdRef.current === purchaseId) return;

    loadedPurchaseIdRef.current = purchaseId;
    loadPurchaseById(purchaseId, routeState.purchaseNo);
  }, [routeState]);

  // "Load Draft" from the Drafts modal — same loader, so editing continues
  // on the same record (no duplicate document is ever created).
  const handleLoadDraft = (purchaseId: number) => {
    setDraftsOpen(false);
    loadedPurchaseIdRef.current = purchaseId;
    loadPurchaseById(purchaseId);
  };

  const getValidItems = () =>
    (getItemsRef.current ? getItemsRef.current() : []).filter(
      (i) => i.product_id && i.product_id !== 0
    );

  const isPartySelected = () =>
    formState.supplier_id !== undefined &&
    formState.supplier_id !== null &&
    formState.supplier_id !== "";

  const validate = () => {
    if (!isPartySelected()) { toast.error("Please select a Supplier or Cash Purchase"); return false; }
    const validItems = getValidItems();
    if (validItems.length === 0) { toast.error("Please add at least one item"); return false; }
    const badQtyItem = validItems.find((item) => !(Number(item.qty) > 0));
    if (badQtyItem) {
      toast.error(`${badQtyItem.product_name || "Item"}: quantity must be greater than 0`);
      return false;
    }
    const invalidTrackedItem = validItems.find(
      (item) =>
        (item.tracking_mode === "serial" || item.tracking_mode === "imei") &&
        (!Number.isInteger(Number(item.qty)) || Number(item.qty) <= 0),
    );
    if (invalidTrackedItem) {
      toast.error(`${invalidTrackedItem.product_name}: quantity must be a positive whole number`);
      return false;
    }
    const missingContent = validItems.find((item) =>
      item.purchase_unit_id && item.package_content_qty !== undefined &&
      !(Number(item.package_content_qty) > 0));
    if (missingContent) {
      toast.error(`${missingContent.product_name}: enter positive content per package`);
      return false;
    }
    // PO conversion: a line carrying tax with no Tax Master entry would post to a legacy tax ledger -- the user
    // must select the Tax first (ACC-06J). Applies only while a Purchase Order is being converted.
    if (poReference) {
      const unmappedMessage = unmappedTaxSaveMessage(
        validItems,
        getTaxProfile(companyTaxProfile.country).taxLabel,
      );
      if (unmappedMessage) { toast.error(unmappedMessage); return false; }
    }
    if (landedAvailable && loadedStatus !== "posted" && chargeErrors(landedCharges).some(Boolean)) {
      toast.error("Landed cost: every charge needs an amount greater than zero");
      return false;
    }
    if (!formState.employee_id) {
      toast.error("Please select an employee");
      setMoreInfoOpen(true);
      return false;
    }
    return true;
  };

  // Supplier bill number is required to post (drafts may leave it blank).
  const validateInvoiceNumber = () => {
    if (!String(formState.invoice_number ?? "").trim()) {
      toast.error("Invoice Number is required");
      return false;
    }
    return true;
  };

  const handleSaveClick = () => {
    if (!isPartySelected()) { toast.error("Please select a Supplier or Cash Purchase"); return; }
    const items = getItemsRef.current ? getItemsRef.current() : [];
    if (items.filter((i) => i.product_id && i.product_id !== 0).length === 0) {
      toast.error("Please add at least one item");
      return;
    }
    const splits = formState.payments || [];
    if (splits.length > 0) {
      const paid = splits.reduce((s: number, p: any) => s + p.amount, 0);
      if (Math.abs(paid - payableTotal) > paymentSlack()) {
        toast.error(`Split payments (${formatMoney(paid)}) must equal Grand Total (${formatMoney(payableTotal)})`);
        return;
      }
    }
    if (!validate() || !validateInvoiceNumber()) return;
    printAfterSaveRef.current = false;
    setConfirmOpen(true);
  };

  const handleSaveAndPrint = () => {
    if (!validate() || !validateInvoiceNumber()) return;
    printAfterSaveRef.current = true;
    setConfirmOpen(true);
  };

  const buildPrintSnapshotBase = async (no: string) => {
    const base = await createBasePrintSnapshot({
      documentTitle: "Purchase Invoice",
      invoiceNo: no,
      invoiceDate: purchaseDate,
      dueDate: purchaseDate,
      branchId: printBranchOf(formState),
    });
    return {
      ...base,
      // Party slot is the supplier here, not a customer — see
      // PurchaseOrderPage.tsx buildPrintSnapshot for why the template prop
      // is still named customerName/customerAddress.
      customerName: formState.supplier_name || "",
      customerPhone: formState.phone || "",
      partyLabel: "Supplier" as const,
      paymentMode: getPrintablePaymentMode(formState, "CREDIT"),
      salesman: formState.employee_name || "",
      items: getValidItems().map((i) => ({
        name: i.product_name,
        description: (i as any).specification || "",
        qty: i.qty,
        price: i.rate,
        tax: i.tax_pct,
        total: i.qty * i.rate,
      })),
      subtotal: subTotal,
      taxAmount,
      discount: discountAmount,
      adjustment: adjustmentAmount,
      total: payableTotal,
      amountInWords: "",
      terms: formState.narration || "",
    };
  };

  const buildPrintSnapshot = async (
    ...args: Parameters<typeof buildPrintSnapshotBase>
  ) =>
    withPartyIdentity(
      await buildPrintSnapshotBase(...args),
      "supplier",
      Number(formState.supplier_id) || null,
    );

  // Save & Print prefers the PERSISTED purchase returned by the save call
  // (same builder as history reprint), so the printed discount, adjustment,
  // line totals and grand total are exactly what was saved. Fields that only
  // exist on the form (employee, document date) keep their previous source.
  const buildSavedPrintSnapshot = async (
    response: unknown,
    fallback: Awaited<ReturnType<typeof buildPrintSnapshot>> | null,
  ) => {
    const saved = unwrapSavedPurchase(response);
    if (!saved) return fallback;
    const snapshot = await buildSavedPurchasePrintSnapshot(saved);
    return {
      ...snapshot,
      invoiceDate: purchaseDate,
      dueDate: purchaseDate,
      salesman: formState.employee_name || "",
    };
  };

  // Single save path shared by Save, Save & Print and Save Draft — the only
  // difference between a draft and a posted Purchase is the `status` field.
  // Same create/update service, same validation, same payload mapping.
  const performSave = async (status: "draft" | "posted", shouldPrint: boolean) => {
    if (saveInFlightRef.current) return;
    saveInFlightRef.current = true;
    setSaving(true);

    const validItems = getValidItems();

    const splits: { id: number; mode: string; amount: number; bank_id?: number | null }[] =
      formState.payments || [];

    try {
      const printSnapshot = shouldPrint ? await buildPrintSnapshot(purchaseNo) : null;
      const payload: PurchaseCreate = {
        // Cash Purchase (id 0) -> omit so backend resolves the sentinel supplier.
        supplier_id:
          formState.supplier_id === CASH_PURCHASE_ID
            ? undefined
            : Number(formState.supplier_id),
        invoice_number: formState.invoice_number || undefined,
        invoice_date: formState.invoice_date || undefined,
        purchase_date: purchaseDate,
        purchase_order_id: formState.purchase_order_id ? Number(formState.purchase_order_id) : undefined,
        // PO conversion: ask the server to validate the Tax Master classification of every taxed line (ACC-06J).
        require_tax_classification: formState.purchase_order_id ? true : undefined,
        purchase_order_no: formState.purchase_order_no || undefined,
        employee_id: formState.employee_id ? Number(formState.employee_id) : undefined,
        stock_location_id: formState.stock_location_id ? Number(formState.stock_location_id) : undefined,
        currency: formState.currency || tenantCurrencyRef.current || undefined,
        tax_mode: formState.tax_mode || "exclusive",
        payment_method:
          splits.length > 1 ? "MULTIPLE"
            : splits.length === 1 ? splits[0].mode
              : (formState.payment_method || "CREDIT"),
        // Only meaningful for the single-mode BANK path — split payments
        // (MULTIPLE) don't carry a single bank_id today.
        bank_id: splits.length === 0 ? (formState.bank_id || undefined) : undefined,
        // Split payment rows (BANK 50,000 + CREDIT 50,000, etc). Previously
        // computed above only to derive payment_method, then dropped —
        // backend received "MULTIPLE" with no split data, persisted zero
        // PurchasePayment rows, and the posting rule fell back to crediting
        // the supplier for the full total. Send the actual rows.
        payments: splits.length > 0
          ? splits.map(({ mode, amount, bank_id }) => ({ mode, amount, bank_id: bank_id ?? undefined }))
          : undefined,
        discount_amount: discountAmount,
        adjustment_amount: adjustmentAmount,
        // Always sent: the lines on screen replace a draft's saved lines; a posted purchase re-sends its own.
        adjustment_lines: adjustmentLines.map((l) => ({ ledger_id: l.ledger_id, side: l.side, amount: String(l.amount) })),
        narration: formState.narration || undefined,
        status,
        items: validItems,
        // Same-bill landed cost: only while the feature is on and the purchase is not posted. The server
        // re-validates (net of tax, positive amounts, feature switch) and recomputes the allocation.
        ...(landedAvailable && loadedStatus !== "posted"
          ? { landed_costs: landedCharges.map((c) => ({ charge_type: c.charge_type, basis: c.basis,
                                                        amount: String(c.amount), description: c.description || null })) }
          : {}),
      };

      let saveResponse: any;
      if (editingPurchaseId) {
        saveResponse = await updatePurchase(editingPurchaseId, payload);
      } else {
        // New purchase: one idempotency key per logical save. After an uncertain outcome the
        // original key AND request are resent unchanged so a retry can never double-post.
        const store = purchaseStoreRef.current;
        const resumed = store.resume(payload);
        if (resumed.kind === "conflict") {
          toast.error(
            "The previous save was not confirmed and the form has changed. Check Purchase History for the earlier purchase, then press Save again to save the changed purchase.",
            { duration: 8000 },
          );
          return;
        }
        let key: string;
        let sendPayload: PurchaseCreate;
        if (resumed.kind === "resume") {
          key = resumed.key;
          sendPayload = resumed.payload;
        } else {
          sendPayload = payload;
          key = store.start(payload, payload).key;
        }
        try {
          saveResponse = await createPurchase({ ...sendPayload, idempotency_key: key });
        } catch (err: any) {
          store.settle(isUncertainOutcome(err) ? "uncertain" : "rejected");
          if (isUncertainOutcome(err)) {
            toast.error("Save not confirmed. Press Save again to retry safely, or check Purchase History.", { duration: 8000 });
            return;
          }
          throw err;
        }
        store.settle("success");
      }

      // The number shown to the user is the one the server issued, not the preview.
      const savedNo = saveResponse?.data?.data?.purchase_no || purchaseNo;
      setSavedPurchaseNo(savedNo);

      if (status === "draft") {
        toast.success(`Draft ${savedNo} saved`);
      } else if (shouldPrint) {
        printAfterSaveRef.current = false;
        // The purchase is already saved and posted here. A print-preparation failure (company
        // profile fetch, ...) must not reach the generic catch below: it would report "Failed to
        // create", keep the filled form, and a second Save would post a duplicate purchase.
        try {
          openPrintForm(
            "purchase",
            await buildSavedPrintSnapshot(saveResponse, printSnapshot),
          );
        } catch {
          toast.error(`Purchase ${savedNo} was saved, but the print view could not be opened. Reprint it from Purchase History.`, { duration: 8000 });
        }
      } else {
        setSuccessOpen(true);
      }

      {
        const freshDate = todayLocalDate();
        setFormState({ invoice_date: freshDate });
        setDefaultInvoiceDate(freshDate);
      }
      setPurchaseDate(todayLocalDate());
      setSubTotal(0);
      setTaxAmount(0);
      setItemsTotal(0);
      setGrandTotal(0);
      setDiscountAmount(0);
      setLegacyTaxPolicy(false);
      setPoReference(null);
      setAdjustmentAmount(0);
      setAdjustmentLines([]);
      setEditingPurchaseId(null);
      loadedReverseChargeRef.current = null;
      setLandedCharges([]);
      setLandedOpen(false);
      setLoadedStatus(null);
      setPrefillItems(null);
      setProductTableResetKey((key) => key + 1);
      setPaymentLoadKey((k) => k + 1);
      loadNextPurchaseNo();
    } catch (err: any) {
      toast.error(
        err?.response?.data?.detail ||
          (editingPurchaseId ? "Failed to update Purchase" : "Failed to create Purchase"),
      );
    } finally {
      saveInFlightRef.current = false;
      setSaving(false);
    }
  };

  const handleConfirmedSave = async () => {
    setConfirmOpen(false);
    await performSave("posted", printAfterSaveRef.current);
  };

  // Save Draft — no stock/ledger side effects, so it skips the confirm dialog.
  const handleSaveDraftClick = () => {
    if (!validate()) return;
    printAfterSaveRef.current = false;
    performSave("draft", false);
  };

  const handleReset = () => {
    const freshDate = todayLocalDate();
    setFormState({ invoice_date: freshDate });
    setDefaultInvoiceDate(freshDate);
    setPurchaseDate(freshDate);
    setSubTotal(0);
    setTaxAmount(0);
    setItemsTotal(0);
    setGrandTotal(0);
    setDiscountAmount(0);
    setLegacyTaxPolicy(false);
    setPoReference(null);
    setAdjustmentAmount(0);
    setAdjustmentLines([]);
    setEditingPurchaseId(null);
    loadedReverseChargeRef.current = null;
    setLandedCharges([]);
    setLandedOpen(false);
    setLoadedStatus(null);
    setPrefillItems(null);
    setProductTableResetKey((key) => key + 1);
    setPaymentLoadKey((k) => k + 1);
  };

  return (
    <Layout>
      <div className="space-y-2">
        <Breadcrumb type="purchase" />
        <ModuleTabs type="inventory" />

        <div className="min-w-0 bg-white rounded-xl shadow">
          {loadingSource && (
            <div className="mx-4 mt-2 px-3 py-2 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-700">
              Loading source document data...
            </div>
          )}

          <PurchaseForm
            supplierBalance={supplierBalance}
            tenantCurrency={tenantCurrency}
            formState={formState}
            onFormChange={handleFormChange}
            purchaseNo={purchaseNo}
            purchaseDate={purchaseDate}
            onDateChange={setPurchaseDate}
            onCreateFromPO={() => setShowFromSource(true)}
            onMoreInfo={() => setMoreInfoOpen(true)}
            onReport={() => navigate("/report/purchase-report")}
            onPrint={async () => openPrintForm("purchase", await buildPrintSnapshot(purchaseNo || "—"))}
            onDrafts={() => setDraftsOpen(true)}
          />

          <MoreSalesInfoDrawer
            open={moreInfoOpen}
            onClose={() => setMoreInfoOpen(false)}
            title="More Purchase Info"
            variant="purchase"
            date={purchaseDate}
            onDateChange={setPurchaseDate}
            formState={formState}
            onFormChange={handleFormChange}
          />

          <div className="space-y-4 p-3 pb-40 sm:p-4 sm:pb-24">
            <ProductTable
              key={productTableResetKey}
              type="purchase"
              enableBarcodeScanner
              taxMode={formState.tax_mode || "exclusive"}
              headerDiscount={discountAmount}
              headerDiscountBeforeTax={!legacyTaxPolicy}
              flagUnmappedTax={Boolean(poReference)}
              salesStockLocationId={Number(formState.stock_location_id) || undefined}
              salesStockLocationName={formState.stock_location_name || undefined}
              initialItems={prefillItems ?? undefined}
              resolveListPrice={purchaseListPriceResolver}
              onCreateItemClick={() => setItemDrawerOpen(true)}
              toolbarRight={
                <TaxModeToggle
                  value={formState.tax_mode}
                  onChange={(mode) => handleFormChange("tax_mode", mode)}
                />
              }
              onGetItems={(fn) => { getItemsRef.current = fn; }}
              onTotalChange={setItemsTotal}
              onSubTotalChange={setSubTotal}
              onTaxChange={setTaxAmount}
              onTaxableChange={setTaxableTotal}
              onTaxRateChange={setTaxRate}
              onTaxComponentsChange={setTaxComponents}
            />

            {poReference && (
              <PurchaseOrderVarianceNotice
                variance={buildPurchaseOrderVariance(poReference, grandTotal, taxAmount)}
                country={companyTaxProfile.country}
              />
            )}

            <div className="grid grid-cols-12 gap-4 border border-gray-200 rounded-xl p-3 bg-[#ebf2fe]">
              <div className="col-span-7">
                <PaymentSection
                  type={type}
                  loadKey={paymentLoadKey}
                  supplierBalance={supplierBalance}
                  currency={tenantCurrency}
                  saleTotal={payableTotal}
                  paymentMethod={formState.payment_method || "CREDIT"}
                  onPaymentMethodChange={(m) => handleFormChange("payment_method", m)}
                  payments={formState.payments || []}
                  onPaymentsChange={(p) => handleFormChange("payments", p)}
                  narration={formState.narration || ""}
                  onNarrationChange={(n) => handleFormChange("narration", n)}
                  bankId={formState.bank_id ?? null}
                  onBankIdChange={(id) => handleFormChange("bank_id", id)}
                />
              </div>
              <div className="col-span-5">
                <SummaryCard
                  type={type}
                  subTotal={subTotal}
                  taxAmount={taxAmount}
                  taxableAmount={taxableTotal}
                  taxRate={taxRate}
                  country={companyTaxProfile.country}
                  taxComponents={taxComponents}
                  itemsTotal={itemsTotal}
                  taxMode={formState.tax_mode || "exclusive"}
                  discountAmount={discountAmount}
                  onDiscountChange={(_pct, amt) => setDiscountAmount(amt)}
                  adjustmentAmount={adjustmentAmount}
                  onAdjustmentChange={setAdjustmentAmount}
                  adjustmentLines={adjustmentLines}
                  onAdjustmentLinesChange={setAdjustmentLines}
                  onGrandTotalChange={setGrandTotal}
                  roundingStep={editingPurchaseId ? 0 : roundingStep}
                  reverseCharge={reverseCharge}
                  landedCostAmount={landedTotal}
                  onLandedCostClick={landedAvailable || landedTotal > 0 ? openLandedCost : undefined}
                  landedCostPanel={
                    <LandedCostSection
                      charges={landedCharges}
                      onChange={setLandedCharges}
                      getItems={getValidItems}
                      taxMode={formState.tax_mode || "exclusive"}
                      locked={loadedStatus === "posted"}
                      onAvailabilityChange={setLandedAvailable}
                      hidden={!landedOpen}
                      compact
                    />
                  }
                />
              </div>
            </div>
          </div>

          <div
            className={`fixed inset-x-0 bottom-0 z-20 flex flex-col gap-2 border-t border-gray-200 bg-white pl-3 pr-24 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-md transition-all duration-300 sm:inset-x-2 sm:flex-row sm:items-center sm:justify-between sm:pl-4 sm:pr-28 ${
              sidebarCollapsed ? "md:left-[6.5rem]" : "md:left-[16.5rem]"
            }`}
          >
            <div className="flex items-baseline justify-between gap-3 sm:block sm:space-y-0.5">
              <p className="text-sm font-medium text-gray-700">Grand Total : {currencyCode()} {formatMoney(payableTotal)}</p>
              {landedTotal > 0 && (
                <p className="text-xs text-gray-500">Includes landed cost : {currencyCode()} {formatMoney(landedTotal)}</p>
              )}
              <p className="text-xs text-gray-400">Tax Amount : {currencyCode()} {formatMoney(taxAmount)}</p>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center [&>*:last-child:nth-child(odd)]:col-span-2">
              <button
                onClick={handleReset}
                className="h-10 w-full whitespace-nowrap px-3 sm:h-9 sm:w-auto sm:px-4 rounded-lg bg-gray-700 text-white text-sm hover:bg-gray-800 transition-colors"
              >
                Reset
              </button>
              <button
                onClick={handleSaveDraftClick}
                disabled={saving || branchViewOnly}
                title={saveTitle}
                className="h-10 w-full whitespace-nowrap px-3 sm:h-9 sm:w-auto sm:px-4 rounded-lg border border-gray-400 text-gray-600 text-sm hover:bg-gray-50 disabled:opacity-60 transition-colors"
              >
                {saving ? "Saving..." : "Save Draft"}
              </button>
              <button
                onClick={handleSaveAndPrint}
                disabled={branchViewOnly}
                title={saveTitle}
                className="h-10 w-full whitespace-nowrap px-3 sm:h-9 sm:w-auto sm:px-4 rounded-lg border border-[#0146AD] text-[#0146AD] text-sm hover:bg-blue-50 disabled:opacity-60 transition-colors"
              >
                Save &amp; Print
              </button>
              <button
                onClick={handleSaveClick}
                disabled={saving || branchViewOnly}
                title={saveTitle}
                className="h-10 w-full whitespace-nowrap px-3 sm:h-9 sm:w-auto sm:px-6 rounded-lg bg-[#0146AD] text-white text-sm hover:bg-[#003f98] disabled:opacity-60 transition-colors"
              >
                {saving ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
        </div>
      </div>

      <CreateItemDrawer
        open={itemDrawerOpen}
        onClose={() => setItemDrawerOpen(false)}
      />

      <CreatePurchaseFromModal
        open={showFromSource}
        onClose={() => setShowFromSource(false)}
        onConfirm={handleLoadFromSource}
      />

      <DraftsModal
        open={draftsOpen}
        onClose={() => setDraftsOpen(false)}
        title="Purchase Drafts"
        docNoLabel="Purchase No"
        partyLabel="Supplier"
        fetchDrafts={() =>
          getPurchaseDrafts().then((res) =>
            (res.data?.data || []).map((p: any): DraftRow => ({
              id: p.id,
              docNo: p.purchase_no,
              date: p.purchase_date || p.invoice_date || "",
              partyName: p.supplier_name || "Cash Purchase",
              netAmount: Number(p.grand_total || 0),
              updatedAt: p.updated_at,
            })),
          )
        }
        onLoad={handleLoadDraft}
        onDelete={(id) => deleteDraftPurchase(id).then(() => {})}
      />

      <DeleteConfirmPopup
        open={confirmOpen}
        title="Save Purchase Invoice"
        message={`Are you sure you want to save Purchase Invoice ${purchaseNo || ""}?`}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmedSave}
        successOpen={successOpen}
        successMessage={`✓ Purchase Invoice ${savedPurchaseNo} saved! Stock has been updated.`}
        successDuration={3000}
        onSuccessClose={() => {
          setSuccessOpen(false);
          navigate("/inventory/purchase");
        }}
      />
      {unsavedNavigationWarning}
    </Layout>
  );
}
