import { taxDocumentOf } from "../../utils/gccTaxInvoice";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSalesRounding } from "../../hooks/useTotalRoundingStep";
import { withPartyIdentity } from "../../utils/printPartyIdentity";
import { todayLocalDate } from "../../utils/localDate";
import { useAuthStore } from "../../store/authStore";
import { useLocation, useNavigate } from "react-router-dom";
import { usePrintModal } from "../../context/PrintModalContext";
import toast from "react-hot-toast";
import {
  ChevronDown,
  ChevronUp,
  Printer,
} from "lucide-react";

import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";
import PriceApprovalPanel from "../../components/Billing/PriceApprovalPanel";
import { usePriceListResolver } from "../../components/Billing/usePriceListResolver";
import ProductTable, {
  type InitialItem,
} from "../../components/Billing/ProductTable";
import { splitComponents } from "../../components/Billing/taxComponentPreview";
import PaymentSection from "../../components/Billing/PaymentSection";
import { hasRetiredPayment } from "../../services/billing/paymentModes";
import CustomerSelect, { CASH_SALE_ID } from "../../components/Billing/CustomerSelect";
import CustomerCreationDrawer from "../../components/Billing/CustomerCreationDrawer";
import BillingField from "../../components/Billing/BillingField";
import { inputCls } from "../../components/Billing/billingStyles";
import { useCustomers, useCustomerLedgerBalance, type CustomerLedgerBalance } from "../../components/Billing/useCustomers";
import { creditLimitWarning, newUnpaidCredit } from "./creditLimitWarning";
import SummaryCard from "../../components/Billing/SummaryCard";
import { mapInvoiceItemsForEdit } from "./invoiceEditMapping";
import {
  buildInvoicePaymentPayload,
  mapInvoicePaymentForEdit,
  splitPaymentMismatch,
} from "./invoicePaymentMapping";
import { completeInvoiceSave, isHistoricalInvoice, savedInvoicePrintFields } from "./invoiceEditSafety";
import ActionFooter from "../../components/Billing/ActionFooter";
import TaxModeToggle from "../../components/Billing/TaxModeToggle";
import CreateItemDrawer from "../../components/Billing/CreateItemDrawer";
import DeleteConfirmPopup from "../../components/common/DeleteConfirmPopup";
import DraftsModal, { type DraftRow } from "../../components/common/DraftsModal";
import CreateInvoiceFromModal from "../../components/billing&inventory/Createinvoicefrommodal";
import MoreSalesInfoDrawer from "../../components/Billing/MoreSalesInfoDrawer";
import { usePersistentBooleanState } from "../../hooks/usePersistentBooleanState";
import { useUnsavedNavigationWarning } from "../../hooks/useUnsavedNavigationWarning";
import { preferenceDefaultKeys } from "../../hooks/useDocumentUnsavedWarning";
import {
  updateFormStateWithSharedMoreInfo,
  useSharedMoreInfoDefaults,
} from "../../components/Billing/sharedMoreInfo";

import {
  createInvoice,
  getInvoiceById,
  getNextInvoiceNo,
  postInvoice,
  updateInvoice,
  getInvoiceDrafts,
  deleteDraftInvoice,
  type InvoiceCreate,
  type InvoiceOut,
  type InvoiceItemCreate,
  type InvoiceSourceType,
} from "../../services/billing/invoiceService";
import { loadInvoiceFromSource } from "../../services/billing/Mergeinvoicesources";
import { useOfferPreviews } from "../../components/hooks/useOfferPreviews";
import { useCartPromotionPreviews } from "../../components/hooks/useCartPromotionPreviews";
import { offerPreviewKey, selectedPreviewRewardLines, setOfferApplied } from "../../services/billing/promotionSelection";
import { calcPreviewSalesLine } from "../../utils/marginPreview";
import type { PurchaseOrderItemCreate } from "../../services/inventory/purchaseOrderService";
import {
  getPrintablePaymentMode,
  resolvePrintBankDetails,
  usePrintableBanks,
} from "../../utils/printBankDetails";
import { createBasePrintSnapshot, getTenantCurrency, usePrintCompanyProfile } from "../../utils/printCompanyProfile";
import { printBranchOf } from "../../utils/printBranch";
import { taxRegistrationLabel, taxRegistrationPlaceholder } from "../../utils/taxLabels";

type KotInvoiceState =
  | {
    source: "kot";
    kotIds: number[];
    kots: Record<string, any>[];
    items: InitialItem[];
    kotId?: number;
    kot?: Record<string, any>;
  }
  | {
    source: "kot-merge";
    kotIds: number[];
    kots: Record<string, any>[];
    items: InitialItem[];
  };

type ReportInvoiceEditState = {
  source: "sales-report-edit";
  invoiceId: number;
  invoiceNo?: string;
};

type PendingKotInvoice = {
  ids: number[];
};

function mapKotItemToInitialItem(item: Record<string, any>): InitialItem {
  const qty = Number(item.qty || 0);
  const billedQty = Number(item.billed_qty || 0);
  const remainingQty = Math.max(qty - billedQty, 0);

  return {
    product_id: item.product_id ?? undefined,
    product_name: item.product_name || "KOT Item",
    product_code: item.product_code || "",
    qty: remainingQty,
    unit: item.unit || "Nos",
    rate: Number(item.rate || 0),
    discount_pct: Number(item.discount_pct || 0),
    tax_pct: Number(item.tax_pct || 0),
    specification: item.specification || "",
    kot_item_id: item.id,
    ordered_qty: qty,
    billed_qty: billedQty,
  };
}

function isValidInvoiceItem(item: PurchaseOrderItemCreate) {
  const hasProductId = Boolean(item.product_id && Number(item.product_id) !== 0);
  const hasNamedItem = Boolean(
    item.product_name && String(item.product_name).trim() && Number(item.qty || 0) > 0,
  );

  return hasProductId || hasNamedItem;
}

const Field = BillingField;
const sharedDefaultKeys = new Set([
  "credit_period",
  "sales_ledger",
  "purchase_ledger",
  "pricelist",
]);

function hasMeaningfulFormValue(formState: Record<string, any>) {
  return Object.entries(formState).some(([key, value]) => {
    if (sharedDefaultKeys.has(key)) return false;
    // Employee / stock location are pre-filled from the saved preference.
    if (preferenceDefaultKeys.has(key)) return false;
    if (key === "tax_mode") return value && value !== "exclusive";
    if (Array.isArray(value)) return value.length > 0;
    if (typeof value === "number") return value !== 0;
    if (typeof value === "string") return value.trim() !== "";
    return Boolean(value);
  });
}

// ─── Info cell ───────────────────────────────────────────────────────────────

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

// ─── Sales Invoice Form ─────────────────────────────────────────────────────────

interface InvoiceFormProps {
  formState: Record<string, any>;
  customerBalance: CustomerLedgerBalance;
  currency: string;
  onFormChange: (key: string, value: any) => void;
  invoiceNo: string;
  invoiceNoIsPreview: boolean;
  invoiceDate: string;
  onDateChange: (d: string) => void;
  onCreateInvoiceFrom: () => void;
  onPrint?: () => void;
  onDrafts: () => void;
}

function InvoiceForm({
  formState,
  customerBalance,
  currency,
  onFormChange,
  invoiceNo,
  invoiceNoIsPreview,
  invoiceDate,
  onDateChange,
  onCreateInvoiceFrom,
  onDrafts,
}: InvoiceFormProps) {
  const navigate = useNavigate();
  const { customers, reloadCustomers } = useCustomers();
  // Live tenant company country (drives GSTIN/TRN/generic tax
  // terminology via utils/taxLabels.ts::getTaxProfile) -- this is a
  // data-entry form for a NEW/in-progress document, so the CURRENT
  // company profile is correct here (no historical-invariance concern
  // -- that only applies to reprinting an already-posted document,
  // see buildPrintSnapshot()).
  const companyTaxProfile = usePrintCompanyProfile();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [basicOpen, setBasicOpen] = usePersistentBooleanState(
    "paynttax.billing.header.basicOpen",
    true,
  );
  const [advancedOpen, setAdvancedOpen] = usePersistentBooleanState(
    "paynttax.billing.header.advancedOpen",
    true,
  );
  const [moreInfoOpen, setMoreInfoOpen] = useState(false);

  const h = (key: string, val: any) => onFormChange(key, val);

  const handleCustomerChange = (id: string) => {
    if (String(formState.customer_id || "") !== id) {
      h("payments", (formState.payments || []).filter((payment: { uses_existing_ledger_credit?: boolean }) =>
        !payment.uses_existing_ledger_credit));
    }
    if (id === CASH_SALE_ID) {
      // Cash Sale -> no customer linked, no Customer Outstanding.
      h("customer_id", "");
      h("customer_name", "Cash Sale");
      h("trn_no", "");
      h("phone", "");
      h("email", "");
      return;
    }
    const found = customers.find((c) => String(c.id) === id);
    h("customer_id", id);
    h("customer_name", found?.name || "");
    h("trn_no", found?.trn || "");
    h("phone", found?.phone || "");
    h("email", found?.email || "");
    // Default the invoice Credit Period from the customer's terms (still editable in More Info).
    if (found?.creditPeriod != null) h("credit_period", String(found.creditPeriod));
  };

  const toggleBasicOpen = () => {
    setBasicOpen((open) => {
      const next = !open;
      return next;
    });
  };

  const toggleAdvancedOpen = () => {
    setAdvancedOpen((open) => {
      const next = !open;
      return next;
    });
  };

  return (
    <>
      <div className="bg-white">
        <div className="flex flex-wrap items-start justify-between gap-4 px-4 py-3">
          <div>
            <h2 className="text-lg font-semibold text-[#102c57]">Sales Invoice</h2>
          </div>

          <div className="flex w-[760px] max-w-full flex-col items-end gap-2">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={toggleAdvancedOpen}
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0146AD] text-white shadow-sm transition-colors hover:bg-[#003f98]"
                title={advancedOpen ? "Hide advanced info" : "Show advanced info"}
              >
                {advancedOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
              </button>
              <button
                type="button"
                onClick={toggleBasicOpen}
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0146AD] text-white shadow-sm transition-colors hover:bg-[#003f98]"
                title={basicOpen ? "Hide basic info" : "Show basic info"}
              >
                {basicOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
              </button>
            </div>

            {basicOpen && (
              <>
                <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2">
                  <InfoCell label="Invoice No">
                    <span>{invoiceNo || (invoiceNoIsPreview ? "-" : "Draft")}</span>
                  </InfoCell>
                  <InfoCell label="Date">
                    <input
                      type="date"
                      value={invoiceDate}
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
                      value={formState.stock_location_name || "IN Store"}
                      className="h-7 w-full bg-transparent text-sm text-slate-400 outline-none cursor-default"
                    />
                  </InfoCell>
                </div>

                <div className="flex flex-wrap justify-end gap-2">
                  <button type="button" onClick={onDrafts} className="h-9 rounded-md bg-[#0146AD] px-3 text-sm font-bold text-white transition-colors hover:bg-[#003f98]">
                    Drafts
                  </button>
                  <button type="button" onClick={onCreateInvoiceFrom} className="h-9 rounded-md bg-[#0146AD] px-3 text-sm font-bold text-white transition-colors hover:bg-[#003f98]">
                    Create Invoice From
                  </button>
                  <button type="button" onClick={() => setMoreInfoOpen(true)} className="h-9 rounded-md bg-[#0146AD] px-3 text-sm font-bold text-white transition-colors hover:bg-[#003f98]">
                    More Info
                  </button>
                  <button type="button" onClick={() => navigate("/report/sales-report")} className="h-9 rounded-md bg-[#0146AD] px-3 text-sm font-bold text-white transition-colors hover:bg-[#003f98]">
                    Report
                  </button>
                  <button type="button" onClick={() => navigate("/settings/print")} className="flex h-9 w-9 items-center justify-center rounded-md bg-[#0146AD] text-white transition-colors hover:bg-[#003f98]" aria-label="Print">
                    <Printer size={16} />
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        {advancedOpen && (
          <div className="grid grid-cols-1 gap-4 border-t border-gray-200 px-4 pb-4 pt-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-gray-500">
                  Customer *
                </label>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  className="flex items-center gap-1 text-[#0146AD] text-xs font-medium hover:opacity-80 transition-opacity"
                >
                  <span className="text-base leading-none">+</span> New Customer
                </button>
              </div>
              <CustomerSelect
                customers={customers}
                value={formState.customer_id || ""}
                displayValue={formState.customer_name || ""}
                selectedBalance={customerBalance}
                currency={currency}
                onChange={(c) => handleCustomerChange(String(c.id))}
                onClear={() => {
                  h("payments", (formState.payments || []).filter((payment: { uses_existing_ledger_credit?: boolean }) =>
                    !payment.uses_existing_ledger_credit));
                  h("customer_id", ""); h("customer_name", ""); h("trn_no", ""); h("phone", ""); h("email", "");
                }}
              />
            </div>

            <Field label="Phone">
              <input
                value={formState.phone || ""}
                onChange={(e) => h("phone", e.target.value)}
                placeholder="Phone Number"
                className={inputCls}
              />
            </Field>

            <Field label={taxRegistrationLabel(companyTaxProfile.country)}>
              <input
                value={formState.trn_no || ""}
                onChange={(e) => h("trn_no", e.target.value)}
                placeholder={taxRegistrationPlaceholder(companyTaxProfile.country)}
                className={inputCls}
              />
            </Field>

            <Field label="Source Ref">
              <input
                readOnly
                value={formState.source_no || ""}
                placeholder="Auto-filled from Sales Order / Quotation / Delivery Note / KOT"
                className={`${inputCls} cursor-not-allowed bg-gray-50 text-gray-500`}
              />
            </Field>
          </div>
        )}
      </div>

      <MoreSalesInfoDrawer
        open={moreInfoOpen}
        onClose={() => setMoreInfoOpen(false)}
        title="More Sales Info"
        variant="sale"
        date={invoiceDate}
        onDateChange={onDateChange}
        formState={formState}
        onFormChange={onFormChange}
      />

      <CustomerCreationDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onCreated={(c) => {
          reloadCustomers();
          h("customer_id", String(c.id));
          h("customer_name", c.name);
          h("trn_no", c.trn);
          h("phone", c.phone);
          h("email", c.email);
        }}
      />
    </>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function BillingPage() {
  const billingPerfStart = useRef(performance.now());
  useEffect(() => {
    if (!import.meta.env.DEV || new URLSearchParams(window.location.search).get("billingPerf") !== "1") return;
    const frame = requestAnimationFrame(() => {
      console.info("[billing-perf] first committed paint", JSON.stringify({
        pageMs: Math.round(performance.now() - billingPerfStart.current),
      }));
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  const navigate = useNavigate();
  const location = useLocation();
  const type = "billing";
  const currentUserId = useAuthStore((s) => s.userId);
  const { openPrintForm } = usePrintModal();
  // Live tenant company country -- drives India (GST)/UAE (VAT)/
  // generic Tax terminology on the totals summary (see SummaryCard
  // `country` prop below). New-document form, so the CURRENT company
  // profile is correct here (no historical-invariance concern). The
  // InvoiceForm sub-component below already has its own copy for the
  // TRN field label -- this is a separate call in the outer page
  // component's own scope, where ProductTable/SummaryCard render.
  const companyTaxProfile = usePrintCompanyProfile();

  // invoiceNo is either the REAL number of a loaded/saved invoice, or the
  // advisory preview from GET /sale/next-no (invoiceNoIsPreview). The real
  // number is only ever assigned by the backend when the invoice is posted.
  const [invoiceNo, setInvoiceNo] = useState("");
  useEffect(() => {
    if (!invoiceNo || !import.meta.env.DEV || new URLSearchParams(window.location.search).get("billingPerf") !== "1") return;
    const frame = requestAnimationFrame(() => {
      console.info("[billing-perf] invoice number rendered", JSON.stringify({
        pageMs: Math.round(performance.now() - billingPerfStart.current),
      }));
    });
    return () => cancelAnimationFrame(frame);
  }, [invoiceNo]);
  const [invoiceNoIsPreview, setInvoiceNoIsPreview] = useState(true);
  const [invoiceDate, setInvoiceDate] = useState(
    todayLocalDate(),
  );
  const [formState, setFormState] = useState<Record<string, any>>({});
  // Bumped whenever a document is loaded or the form is cleared, so
  // PaymentSection re-derives Multiple Mode from the new payments.
  const [paymentLoadKey, setPaymentLoadKey] = useState(0);
  const selectedCustomerId = Number(formState.customer_id || 0) || null;
  const { balance: customerBalance } = useCustomerLedgerBalance(selectedCustomerId);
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
  // Reactive mirror of tenantCurrencyRef, for UI-display usage only
  // (e.g. ActionFooter). The ref above stays the source of truth for
  // save-payload/data-load logic; this state exists purely so the
  // resolved tenant currency re-renders the footer the instant the
  // fetch below resolves, instead of waiting on an unrelated re-render.
  const [tenantCurrency, setTenantCurrency] = useState("");
  useEffect(() => {
    getTenantCurrency().then((currency) => {
      tenantCurrencyRef.current = currency;
      setTenantCurrency(currency);
    });
  }, []);
  const [saving, setSaving] = useState(false);
  const submissionKey = useRef(crypto.randomUUID());
  const [showFromSource, setShowFromSource] = useState(false);
  const [loadingSource, setLoadingSource] = useState(false);

  // Items loaded in from the selected source document, fed into ProductTable
  const [prefillItems, setPrefillItems] = useState<InitialItem[] | null>(null);
  // ProductTable owns its item rows internally, so clearing parent state does
  // not clear them. Bumping this key remounts ONLY the table (fresh empty row)
  // after a successful save or a manual Reset.
  const [tableResetKey, setTableResetKey] = useState(0);

  // ── Totals ────────────────────────────────────────────────────────────────
  const [subTotal, setSubTotal] = useState(0);
  // Taxable value (differs from Sub Total only for Tax-on-Margin rows).
  const [taxableTotal, setTaxableTotal] = useState(0);
  const [taxAmount, setTaxAmount] = useState(0);
  // Real single tax rate across active taxable rows (from
  // ProductTable.onTaxRateChange) -- "multiple" when 2+ distinct
  // rates apply, null when none/not-yet-known. Feeds SummaryCard's
  // optional "GST 18%"-style suffix; never fabricated.
  const [taxRate, setTaxRate] = useState<number | "multiple" | null>(null);
  const [taxComponents, setTaxComponents] = useState<{ component_name: string; amount: number }[]>([]);
  const [itemsTotal, setItemsTotal] = useState(0); // subTotal + tax, pre discount/adjustment
  const [grandTotal, setGrandTotal] = useState(0); // final total, owned by SummaryCard

  const [discountAmount, setDiscountAmount] = useState(0);
  const [adjustmentAmount, setAdjustmentAmount] = useState(0);
  const { step: roundingStep, mode: roundingMode } = useSalesRounding();

  // ── Popups ────────────────────────────────────────────────────────────────
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [successOpen, setSuccessOpen] = useState(false);
  const [itemDrawerOpen, setItemDrawerOpen] = useState(false);
  const [draftsOpen, setDraftsOpen] = useState(false);
  const [savedInvoiceNo, setSavedInvoiceNo] = useState("");
  const [savedWasUpdate, setSavedWasUpdate] = useState(false);
  const [editingInvoiceId, setEditingInvoiceId] = useState<number | null>(null);
  const [loadedInvoice, setLoadedInvoice] = useState<InvoiceOut | null>(null);
  const historicalInvoice = isHistoricalInvoice(loadedInvoice?.status) ? loadedInvoice : null;
  // D-02: warn (never block) when this sale takes the customer above their credit limit. Skipped while
  // editing an already-posted invoice, whose amount the customer's ledger balance already includes.
  const creditWarning = loadedInvoice?.status === "posted" || historicalInvoice
    ? null
    : creditLimitWarning({
        creditLimit: customerBalance.creditLimit,
        balance: customerBalance,
        newCredit: newUnpaidCredit(formState.payment_method, formState.payments, grandTotal),
        currency: tenantCurrency,
      });
  // UOM v3 S7: price list for newly picked lines (never for a historical invoice).
  const priceListIdRef = useRef<number | null>(null);
  const listPriceResolver = usePriceListResolver(
    formState.customer_id,
    invoiceDate,
    Boolean(historicalInvoice),
    { branchId: formState.branch_id, currency: formState.currency || tenantCurrency },
  );
  const [pendingKotInvoice, setPendingKotInvoice] =
    useState<PendingKotInvoice | null>(null);
  const banks = usePrintableBanks();

  const getItemsRef = useRef<(() => PurchaseOrderItemCreate[]) | null>(null);
  // Reactive snapshot of ProductTable's current rows, captured purely by
  // observing the onGetItems callback ProductTable already re-fires whenever
  // its internal rows change. This drives product-level offer previews.
  // Submit still reads paid rows through getItemsRef.current().
  const [billingItems, setBillingItems] = useState<PurchaseOrderItemCreate[]>([]);
  const [stockError, setStockError] = useState<string | null>(null);
  // Raised each time the server refuses a save for a below-minimum price; opens the approval panel.
  const [priceRefusals, setPriceRefusals] = useState(0);
  const [declinedOfferCampaignIds, setDeclinedOfferCampaignIds] = useState<number[]>([]);
  const [selectedBundleIds, setSelectedBundleIds] = useState<number[]>([]);
  // Stable identity across renders (empty deps -- getItemsRef is a ref and
  // setBillingItems is a setState setter, both guaranteed stable by React,
  // so this never needs to change). ProductTable's "expose getItems to
  // parent" effect (ProductTable.tsx, `[rows, onGetItems, isPresetMode]`
  // deps) re-runs whenever the onGetItems prop's identity changes. Passing
  // a fresh inline arrow here on every render made that effect re-run every
  // render too, and since the effect body called this callback which in
  // turn called setBillingItems (a state update), that update triggered
  // another BillingPage render, producing a brand new inline function again
  // -- an unbounded render -> effect -> setState -> render loop ("Maximum
  // update depth exceeded"). useCallback keeps this handler's reference
  // stable so the effect only re-runs when `rows` (or isPresetMode) itself
  // actually changes, exactly as it's meant to.
  const handleGetItems = useCallback((fn: () => PurchaseOrderItemCreate[]) => {
    getItemsRef.current = fn;
    setBillingItems(fn());
  }, []);
  const offerLimitToastRef = useRef<Record<number, string>>({});
  const loadedInvoiceIdRef = useRef<number | null>(null);
  const loadedRouteStateRef = useRef(false);
  const printAfterSaveRef = useRef(false);
  const routeState = location.state as KotInvoiceState | ReportInvoiceEditState | null;
  const isSalesReportEdit =
    routeState?.source === "sales-report-edit" && Boolean(routeState.invoiceId);
  const hasUnsavedChanges =
    hasMeaningfulFormValue(formState) ||
    Boolean(prefillItems?.length) ||
    subTotal !== 0 ||
    taxAmount !== 0 ||
    itemsTotal !== 0 ||
    grandTotal !== 0 ||
    discountAmount !== 0 ||
    adjustmentAmount !== 0;

  const unsavedNavigationWarning = useUnsavedNavigationWarning(
    hasUnsavedChanges,
    "Sale",
  );

  // ── Offer Campaigns preview (display-only) ──────────────────────────────
  // Same hook already used by pos.tsx / RestaurantCafePOS.tsx -- reuses the
  // server's own resolve_offer() batch endpoint, no client-side offer calc.
  const offerPreviewLines = billingItems.map((it) => ({
    product_id: it.product_id,
    qty: Number(it.qty || 0),
    bundle_id: (it as InitialItem).bundle_id,
    bundle_instance_id: (it as InitialItem).bundle_instance_id,
    sales_unit_id: (it as { sales_unit_id?: number | string | null }).sales_unit_id
      ? Number((it as { sales_unit_id?: number | string | null }).sales_unit_id) : undefined,
  }));
  const offerPreviews = useOfferPreviews(
    historicalInvoice || formState.source_type === "kot" ? [] : offerPreviewLines,
    formState.customer_id ? Number(formState.customer_id) : null,
    declinedOfferCampaignIds,
    selectedBundleIds,
    formState.tax_mode || "exclusive",
  );
  const cartPromotionPreviews = useCartPromotionPreviews(
    historicalInvoice || formState.source_type === "kot" ? [] : offerPreviewLines,
    formState.customer_id ? Number(formState.customer_id) : null,
    formState.tax_mode || "exclusive",
    declinedOfferCampaignIds,
    selectedBundleIds,
    setSelectedBundleIds,
  );
  useEffect(() => {
    if (offerPreviewLines.length === 0) {
      const timer = setTimeout(() => { setDeclinedOfferCampaignIds([]); setSelectedBundleIds([]); }, 0);
      return () => clearTimeout(timer);
    }
  }, [offerPreviewLines.length]);
  const toggleCartPromotion = (campaignId: number, apply: boolean) => {
    setDeclinedOfferCampaignIds((ids) => setOfferApplied(ids, campaignId, apply));
    if (campaignId < 0) setSelectedBundleIds((ids) => apply
      ? [...new Set([...ids, -campaignId])] : ids.filter((id) => id !== -campaignId));
  };

  // Lines that currently have an applying Offer drive the Gross/Discount
  // aggregate fed into SummaryCard.
  // Combines same-product-id billing rows first (mirrors useOfferPreviews'
  // own combine-by-product behaviour) so a product split across two rows
  // isn't double-counted against the single preview entry for it.
  const offerLineByProduct = new Map<string, { qty: number; label: string; rateTotal: number }>();
  for (const it of billingItems) {
    const pid = it.product_id;
    const qty = Number(it.qty || 0);
    if (!pid || qty <= 0) continue;
    const key = offerPreviewKey(pid, (it as InitialItem).bundle_id, (it as InitialItem).bundle_instance_id,
      Number((it as { sales_unit_id?: number | string | null }).sales_unit_id) || undefined);
    const preview = offerPreviews[key];
    if (!preview || !preview.applies || !(preview.eligible_qty > 0)) continue;
    const existing = offerLineByProduct.get(key);
    offerLineByProduct.set(key, {
      qty: (existing?.qty || 0) + qty,
      label: it.product_name || String(pid),
      rateTotal: (existing?.rateTotal || 0) + Number(it.rate || 0) * qty,
    });
  }

  const appliedOfferRows = Array.from(offerLineByProduct.entries()).map(([pid, info]) => {
    const preview = offerPreviews[pid];
    const eligibleQty = Math.min(preview.eligible_qty, info.qty);
    const normalRate = Number(preview.normal_rate || 0);
    const offerRate = formState.tax_mode === "inclusive"
      ? normalRate * (1 - Number(preview.offer_percent || 0) / 100)
      : Number(preview.offer_rate ?? preview.normal_rate ?? 0);
    const discountAmt = Math.max(0, normalRate - offerRate) * eligibleQty;
    const discountPct = normalRate > 0 ? ((normalRate - offerRate) / normalRate) * 100 : 0;
    return {
      productId: pid,
      productName: info.label,
      campaignName: preview.campaign_name || "Offer",
      normalRate,
      offerRate,
      discountPct,
      discountAmt,
      eligibleQty,
      reason: preview.reason,
      message: preview.message,
    };
  });

  const offerDiscountAmount = historicalInvoice
    ? historicalInvoice.items.filter((item) => item.promotion_snapshot || item.offer_campaign_id)
      .reduce((sum, item) => sum + item.discount_amt, 0)
    : appliedOfferRows.reduce((sum, r) => sum + r.discountAmt, 0);
  const appliedRewardLines = cartPromotionPreviews.filter((offer) => offer.selected && !declinedOfferCampaignIds.includes(offer.campaign_id))
    .flatMap((offer) => offer.reward_lines || []);
  const displayRewardLines = selectedPreviewRewardLines(cartPromotionPreviews, declinedOfferCampaignIds);
  const rewardTotals = appliedRewardLines.map((line) => calcPreviewSalesLine(line,
      formState.tax_mode === "inclusive" ? "inclusive" : "exclusive"));
  const rewardTax = rewardTotals.reduce((sum, row) => sum + row.tax_amt, 0);
  const rewardNet = rewardTotals.reduce((sum, row) => sum + row.net, 0);
  const rewardTotal = rewardTotals.reduce((sum, row) => sum + row.total, 0);
  const rewardTaxable = rewardTotals.reduce((sum, row) => sum + row.taxable_base, 0);
  const combinedTaxComponents = new Map(taxComponents.map((component) => [component.component_name, component.amount]));
  appliedRewardLines.forEach((line, index) => {
    const components = splitComponents(rewardTotals[index].tax_amt, line.tax_pct,
      line.components.map((component) => ({ ...component, id: component.tax_component_id, rate: component.component_rate })), "sales");
    components.forEach((component) => {
      if (!component.component_name) return;
      combinedTaxComponents.set(component.component_name,
        (combinedTaxComponents.get(component.component_name) || 0) + component.component_amount);
    });
  });

  // Customer offer-limit notification (Part 3) -- UX only, never the
  // enforcement path (the backend rejects/caps an over-limit sale
  // regardless of anything shown here). Dedup by product_id + reason so a
  // qty tick or unrelated re-render never re-fires the same toast.
  useEffect(() => {
    const seen = offerLimitToastRef.current;
    const activeIds = new Set<number>();
    for (const [pidStr, preview] of Object.entries(offerPreviews)) {
      const pid = parseInt(pidStr, 10); // keys may carry a unit or combo suffix (offerPreviewKey)
      if (preview.reason !== "limit_exhausted" && preview.reason !== "partial_limit") continue;
      activeIds.add(pid);
      if (seen[pid] === preview.reason) continue; // already shown for this state
      seen[pid] = preview.reason;
      const message =
        preview.message ||
        (preview.reason === "limit_exhausted"
          ? "Offer limit reached for this customer."
          : "Offer limit: remaining quantity will be charged at normal price.");
      toast(message, { icon: preview.reason === "limit_exhausted" ? "⚠️" : "ℹ️" });
    }
    // Clear dedup state for products no longer in a limited state, so the
    // toast can fire again if the same limit is hit again later.
    for (const pid of Object.keys(seen)) {
      if (!activeIds.has(Number(pid))) delete seen[Number(pid)];
    }
  }, [offerPreviews]);

  // ── Load next invoice number ────────────────────────────────────────────
  const loadNextNo = () => {
    getNextInvoiceNo()
      .then((res) => {
        setInvoiceNo(res.data?.data?.invoice_no ?? "");
        setInvoiceNoIsPreview(true);
      })
      .catch(() => { });
  };

  useEffect(() => {
    if (isSalesReportEdit) return;
    loadNextNo();
  }, [isSalesReportEdit]);

  // Reusable loader — used by the route-state edit effect AND by "Load Draft".
  // Single code path so a loaded draft is edited in place, never duplicated.
  const loadInvoiceById = (invoiceId: number, fallbackNo?: string) => {
    setEditingInvoiceId(invoiceId);
    setLoadingSource(true);
    getInvoiceById(invoiceId)
      .then((res) => {
        const loaded = res.data?.data ?? res.data;
        setLoadedInvoice(loaded);
        setInvoiceNo(loaded.invoice_no || "");  // drafts have no number yet
        setInvoiceNoIsPreview(false);
        setInvoiceDate(String(loaded.invoice_date || "").split("T")[0] || todayLocalDate());
        setFormState((prev) => ({
          ...prev,
          customer_id: loaded.customer_id || "",
          customer_name: loaded.customer_name || "",
          trn_no: loaded.trn_no || "",
          phone: loaded.phone || "",
          email: loaded.email || "",
          employee_id: loaded.employee_id || "",
          branch_id: loaded.branch_id || "",
          branch_name: loaded.branch_name || "",
          series: loaded.series || "BL-SALE",
          credit_period: loaded.credit_period || "",
          sales_ledger: loaded.sales_ledger || "SALE",
          pricelist: loaded.pricelist || "Default",
          stock_location_name: loaded.stock_location || loaded.store_location || "",
          stock_location_id: loaded.stock_location_id || "",
          store_location: loaded.store_location || loaded.stock_location || "",
          currency: loaded.currency || tenantCurrencyRef.current || undefined,
          // Immutable historical tax-country snapshot from the
          // backend (Invoice.tax_country) -- NULL for a draft or for
          // an invoice posted before this field existed. Consumed by
          // buildPrintSnapshot() below so reprinting/browsing an
          // already-posted invoice shows ITS tax terminology, not
          // whatever the tenant's live company profile says today.
          tax_country: loaded.tax_country ?? null,
          // Frozen india/uae/generic classification -- preferred over
          // tax_country above for print resolution (see
          // utils/taxLabels.ts::resolvePrintTaxProfile).
          tax_profile_key: loaded.tax_profile_key ?? null,
          tax_mode: loaded.tax_mode || "exclusive",
          // payment_method + the saved invoice-level bank_id + splits (each
          // with its own bank_id) -- see invoicePaymentMapping.ts.
          ...mapInvoicePaymentForEdit(loaded),
          narration: loaded.narration || "",
          source_type: loaded.source_type || undefined,
          source_id: loaded.source_id || undefined,
          source_ids: loaded.source_ids || undefined,
          source_no: loaded.source_no || undefined,
        }));
        // Keeps every line's saved identity (tax_id, batch, units, ...)
        // -- see invoiceEditMapping.ts.
        setPrefillItems(mapInvoiceItemsForEdit(loaded));
        setDiscountAmount(Number(loaded.discount_amount || 0));
        setAdjustmentAmount(Number(loaded.adjustment_amount || 0));
        // PaymentSection re-derives Multiple Mode from THIS document's splits.
        setPaymentLoadKey((k) => k + 1);
        toast.success(`Loaded ${loaded.invoice_no || fallbackNo || "invoice"}`);
      })
      .catch(() => toast.error("Failed to load invoice"))
      .finally(() => setLoadingSource(false));
  };

  // "Load Draft" from the Drafts modal — same loader, so editing continues
  // on the same record (no duplicate document is ever created).
  const handleLoadDraft = (invoiceId: number) => {
    setDraftsOpen(false);
    loadedInvoiceIdRef.current = invoiceId;
    loadInvoiceById(invoiceId);
  };

  useEffect(() => {
    const state = routeState;
    if (!state) {
      return;
    }

    if (state.source === "sales-report-edit" && state.invoiceId) {
      const invoiceId = Number(state.invoiceId);
      if (loadedInvoiceIdRef.current === invoiceId) return;

      loadedInvoiceIdRef.current = invoiceId;
      loadInvoiceById(invoiceId, state.invoiceNo);
      return;
    }

    if (loadedRouteStateRef.current) return;
    loadedRouteStateRef.current = true;

    if (state.source !== "kot" && state.source !== "kot-merge") {
      return;
    }

    if (state.source === "kot") {
      const kots = state.kots?.length ? state.kots : state.kot ? [state.kot] : [];
      const kot = kots[0] ?? {};
      const kotIds = state.kotIds?.length
        ? state.kotIds
        : state.kotId
          ? [state.kotId]
          : kots.map((item) => item.id).filter(Boolean);
      const sourceNos = kots.map((item) => item.kot_no).filter(Boolean);
      const items =
        state.items && state.items.length > 0
          ? state.items
          : kots.flatMap((item) =>
            (item.items ?? []).map(mapKotItemToInitialItem),
          );

      setFormState((prev) => ({
        ...prev,
        customer_id: kot.customer_id || "",
        customer_name: kot.customer_name || "Cash Sale",
        trn_no: kot.trn_no || "",
        phone: kot.phone || "",
        email: kot.email || "",
        employee_id: kot.employee_id || "",
        branch_id: kot.branch_id || "",
        branch_name: kot.branch_name || "",
        currency: kot.currency || tenantCurrencyRef.current || undefined,
        tax_mode: kot.tax_mode || "exclusive",
        narration: kot.narration || "",
        source_type: "kot",
        source_id: kot.id,
        source_ids: kotIds,
        source_no: sourceNos.join(", ") || kot.kot_no,
      }));

      setPrefillItems(items);
      setPendingKotInvoice({ ids: kotIds });
      toast.success(`Loaded ${kotIds.length || 1} KOT into invoice`);
      return;
    }

    const firstKot = state.kots[0] ?? {};
    const sourceNos = state.kots.map((kot) => kot.kot_no).filter(Boolean);
    const items =
      state.items && state.items.length > 0
        ? state.items
        : state.kots.flatMap((kot) =>
          (kot.items ?? []).map(mapKotItemToInitialItem),
        );

    setFormState((prev) => ({
      ...prev,
      customer_id: firstKot.customer_id || "",
      customer_name: firstKot.customer_name || "Cash Sale",
      trn_no: firstKot.trn_no || "",
      phone: firstKot.phone || "",
      email: firstKot.email || "",
      employee_id: firstKot.employee_id || "",
      branch_id: firstKot.branch_id || "",
      branch_name: firstKot.branch_name || "",
      currency: firstKot.currency || tenantCurrencyRef.current || undefined,
      tax_mode: firstKot.tax_mode || "exclusive",
      source_type: "kot",
      source_id: state.kotIds[0],
      source_ids: state.kotIds,
      source_no: sourceNos.join(", "),
    }));

    setPrefillItems(items);
    setPendingKotInvoice({ ids: state.kotIds });
    toast.success(`Loaded ${state.kotIds.length} KOTs into invoice`);
  }, [routeState]);

  const handleFormChange = (key: string, value: any) =>
    updateFormStateWithSharedMoreInfo(setFormState, key, value);

  // ── Load from a single source document (Sales Order / Quotation / Delivery Note / KOT) ──
  const handleLoadFromSource = async (
    sourceType: InvoiceSourceType,
    _customerId: number,
    sourceId: number,
  ) => {
    setLoadingSource(true);
    try {
      const loaded = await loadInvoiceFromSource(sourceType, sourceId);
      if (!loaded) {
        toast.error("Could not load selected document");
        return;
      }
      setFormState((prev) => ({
        ...prev,
        customer_id: loaded.customer_id,
        customer_name: loaded.customer_name,
        trn_no: loaded.trn_no,
        phone: loaded.phone,
        email: loaded.email,
        employee_id: loaded.employee_id,
        branch_id: loaded.branch_id,
        branch_name: loaded.branch_name,
        currency: loaded.currency,
        tax_mode: loaded.tax_mode,
        source_type: loaded.source_type,
        source_id: loaded.source_id,
        source_no: loaded.source_no,
      }));
      setPrefillItems(loaded.items as InitialItem[]);
      toast.success(`Loaded from ${loaded.source_no ?? sourceType}`);
    } catch {
      toast.error("Failed to load source document");
    } finally {
      setLoadingSource(false);
    }
  };

  // ── Save ──────────────────────────────────────────────────────────────────
  const handleSaveClick = () => {
    if (stockError) { toast.error(stockError); return; }
    if (loadingSource) return;
    if (loadedInvoice?.status === "cancelled") { toast.error("Cancelled invoices cannot be edited."); return; }
    const isCashSale = formState.customer_name === "Cash Sale";
    if (!formState.customer_id && !isCashSale && !pendingKotInvoice) {
      toast.error("Please select a Customer or Cash Sale");
      return;
    }
    if (!formState.employee_id) {
      toast.error("Please select an employee in More Info");
      return;
    }

    const items = getItemsRef.current ? getItemsRef.current() : [];
    const validItems = items.filter(isValidInvoiceItem);

    if (validItems.length === 0) {
      toast.error("Please add at least one item");
      return;
    }
    const missingBatch = validItems.find(
      (i: any) => i.requires_batch && !i.batch_id,
    );
    if (missingBatch) {
      toast.error(
        `Select a batch for "${missingBatch.product_name || "item"}" — this product requires a batch on every sale.`,
      );
      return;
    }
    const splits = formState.payments || [];
    if (!historicalInvoice && hasRetiredPayment(formState.payment_method || "CASH", splits)) {
      toast.error("Select a current payment method. The historical tender is no longer available.");
      return;
    }
    const splitError = splitPaymentMismatch(formState.payments, grandTotal);
    if (splitError) {
      toast.error(splitError);
      return;
    }
    setConfirmOpen(true);
  };

  // Single save path shared by Save, Save & Print and Save Draft — the only
  // difference between a draft and a posted Invoice is the `status` field.
  // Same create/update service, same validation, same payload mapping.
  const performSave = async (status: "draft" | "posted", shouldPrint: boolean) => {
    if (status === "posted" && stockError) { toast.error(stockError); return; }
    if (loadingSource) return;
    if (loadedInvoice?.status === "cancelled") { toast.error("Cancelled invoices cannot be edited."); return; }
    if (!historicalInvoice && hasRetiredPayment(formState.payment_method || "CASH", formState.payments || [])) {
      toast.error("Select a current payment method. The historical tender is no longer available.");
      return;
    }
    const items = getItemsRef.current ? getItemsRef.current() : [];
    const validItems = items.filter(isValidInvoiceItem);

    // A delivery note / proforma line whose unit is not matched would be billed, and deducted, as base units.
    const unresolved = validItems.find((i) => (i as { unit_unresolved?: boolean }).unit_unresolved);
    if (unresolved) {
      toast.error(`Choose a sales unit for ${unresolved.product_name} before saving.`);
      return;
    }
    setSaving(true);

    try {
      const payload: InvoiceCreate = {
        idempotency_key: submissionKey.current,
        customer_id: formState.customer_id
          ? Number(formState.customer_id)
          : undefined,
        customer_name: formState.customer_name || undefined,
        trn_no: formState.trn_no || undefined,
        phone: formState.phone || undefined,
        email: formState.email || undefined,
        employee_id: formState.employee_id
          ? Number(formState.employee_id)
          : undefined,
        invoice_date: invoiceDate,
        branch_id: formState.branch_id
          ? Number(formState.branch_id)
          : undefined,
        branch_name: formState.branch_name || undefined,
        stock_location: formState.stock_location_name || undefined,
        stock_location_id: formState.stock_location_id ? Number(formState.stock_location_id) : undefined,
        // More Info fields
        // series is assigned by the backend (numbering series), never sent
        user_id: currentUserId ?? undefined,
        credit_period: formState.credit_period
          ? Number(formState.credit_period)
          : undefined,
        sales_ledger: formState.sales_ledger || "SALE",
        pricelist: formState.pricelist || "Default",
        price_list_id: priceListIdRef.current ?? undefined,
        currency: formState.currency || tenantCurrencyRef.current || undefined,
        tax_mode: formState.tax_mode || "exclusive",
        // payment_method / bank_id / payments -- see invoicePaymentMapping.ts.
        ...buildInvoicePaymentPayload(formState),
        discount_amount: discountAmount,
        declined_offer_campaign_ids: formState.source_type === "kot" ? [] : declinedOfferCampaignIds,
        selected_bundle_ids: formState.source_type === "kot" ? [] : selectedBundleIds,
        adjustment_amount: adjustmentAmount,
        narration: formState.narration || undefined,
        source_type: formState.source_type || undefined,
        source_id: formState.source_id || undefined,
        source_ids: formState.source_ids || undefined,
        source_no: formState.source_no || undefined,
        kot_items:
          formState.source_type === "kot"
            ? validItems
              .filter(
                (i) => Number((i as any).kot_item_id || 0) > 0,
              )
              .map((i) => ({
                id: Number((i as any).kot_item_id),
                billed_qty: Number(i.qty || 0),
              }))
            : undefined,
        status,
        items: validItems.map((i): InvoiceItemCreate => ({
          invoice_item_id: editingInvoiceId && (i as any).invoice_item_id
            ? Number((i as any).invoice_item_id)
            : undefined,
          product_id: i.product_id || undefined,
          kot_item_id: (i as any).kot_item_id ? Number((i as any).kot_item_id) : undefined,
          bundle_id: (i as InitialItem).bundle_id,
          bundle_instance_id: (i as InitialItem).bundle_instance_id,
          bundle_name: (i as InitialItem).bundle_name,
          bundle_price: (i as InitialItem).bundle_price,
          product_name: i.product_name || "KOT Item",
          product_code: i.product_code || "",
          qty: Number(i.qty || 0),
          unit: i.unit || "Nos",
          rate: Number(i.rate || 0),
          sales_unit_id: (i as any).sales_unit_id ? Number((i as any).sales_unit_id) : undefined,
          package_content_qty: (i as any).package_content_qty || undefined,
          discount_pct: Number(i.discount_pct || 0),
          server_offer_preview: Boolean(i.server_offer_preview),
          tax_id: i.tax_id ?? null,
          tax_pct: Number(i.tax_pct || 0),
          components: i.components ?? [],
          batch_id: (i as any).batch_id ? Number((i as any).batch_id) : undefined,
          // Phase 3D — exact InventoryUnit ids selected for a serial/IMEI
          // tracked line (ProductTable's inventoryUnitMode="sell" picker
          // above). Undefined for a normal quantity-tracked line.
          unit_ids: Array.isArray((i as any).unit_ids) && (i as any).unit_ids.length > 0
            ? (i as any).unit_ids.map(Number)
            : undefined,
        })),
      };

      const response = editingInvoiceId
        ? await updateInvoice(editingInvoiceId, payload)
        : await createInvoice(payload);
      const savedInvoice = await completeInvoiceSave(status, response.data?.data, postInvoice);
      submissionKey.current = crypto.randomUUID();

      const expiryWarnings = [...new Set<string>([
        ...(response.data?.data?.expiryWarnings || []), ...(savedInvoice.expiryWarnings || []),
      ])];
      expiryWarnings.forEach((message) => toast.error(message, { duration: 6000 }));

      if (status === "draft") {
        setEditingInvoiceId(savedInvoice.id);
        setLoadedInvoice(savedInvoice);
        setInvoiceNo("");
        setInvoiceNoIsPreview(false);
        setPrefillItems(mapInvoiceItemsForEdit(savedInvoice));
        toast.success(`Draft #${savedInvoice.id} saved`);
        return;
      }

      if (pendingKotInvoice) {
        toast.success("Related KOTs marked as billed");
      }

      // Numbers shown/printed always come from the backend save response.
      const authoritativeInvoiceNo = savedInvoice?.invoice_no;
      if (!authoritativeInvoiceNo) {
        throw new Error("Invoice response did not include the persisted invoice number");
      }
      setSavedInvoiceNo(authoritativeInvoiceNo);
      setSavedWasUpdate(Boolean(editingInvoiceId));

      setSuccessOpen(true);

      if (status === "posted" && shouldPrint) {
        printAfterSaveRef.current = false;
        openPrintForm("invoice", await buildPrintSnapshot(savedInvoice));
      }

      setFormState({});
      setPrefillItems(null);
      setTableResetKey((k) => k + 1);
      setPaymentLoadKey((k) => k + 1);
      setPendingKotInvoice(null);
      setInvoiceDate(todayLocalDate());
      setSubTotal(0);
      setTaxAmount(0);
      setItemsTotal(0);
      setGrandTotal(0);
      setDiscountAmount(0);
      setAdjustmentAmount(0);
      setEditingInvoiceId(null);
      setLoadedInvoice(null);
      setInvoiceNo("");
      loadNextNo();
    } catch (err: any) {
      printAfterSaveRef.current = false;
      const detail = err?.response?.data?.detail;
      if (typeof detail === "string" && detail.includes("below the minimum")) setPriceRefusals((n) => n + 1);
      // 409 = invoice has linked sales returns: the backend explains which
      // edits are blocked and what to do -- show it verbatim, long enough
      // to read. Non-string details (e.g. 422 validation arrays) fall back.
      toast.error(
        typeof detail === "string" && detail
          ? detail
          : (editingInvoiceId ? "Failed to update Invoice" : "Failed to create Invoice"),
        err?.response?.status === 409 ? { duration: 9000 } : undefined,
      );
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmedSave = async () => {
    setConfirmOpen(false);
    await performSave("posted", printAfterSaveRef.current);
  };

  // Save Draft — no stock/ledger side effects, so it skips the confirm dialog.
  const handleSaveDraftClick = () => {
    if (loadingSource) return;
    if (historicalInvoice) { toast.error("Posted, paid and cancelled invoices cannot be saved as drafts."); return; }
    const isCashSale = formState.customer_name === "Cash Sale";
    if (!formState.customer_id && !isCashSale && !pendingKotInvoice) {
      toast.error("Please select a Customer or Cash Sale");
      return;
    }
    if (!formState.employee_id) {
      toast.error("Please select an employee in More Info");
      return;
    }
    const items = getItemsRef.current ? getItemsRef.current() : [];
    if (items.filter(isValidInvoiceItem).length === 0) {
      toast.error("Please add at least one item");
      return;
    }
    printAfterSaveRef.current = false;
    performSave("draft", false);
  };

  const buildPrintSnapshotBase = async (saved?: InvoiceOut) => {
    const authoritative = saved || historicalInvoice;
    if (authoritative) {
      const base = await createBasePrintSnapshot({ documentTitle: "Invoice",
        invoiceNo: authoritative.invoice_no || "", invoiceDate: authoritative.invoice_date,
        branchId: printBranchOf(authoritative, null) });
      const fields = savedInvoicePrintFields(authoritative);
      const savedBanks = authoritative.bank_id
        ? banks.filter((bank) => "id" in bank && Number(bank.id) === authoritative.bank_id)
        : banks;
      return { ...base, ...fields, country: fields.country || base.country,
        taxDocument: taxDocumentOf(authoritative, base.country),
        customerAddress: "", customerTaxId: authoritative.trn_no || "",
        salesman: "", amountInWords: "", terms: "",
        bankDetails: fields.paymentMode === "CUSTOMER_CREDIT" ? null
          : resolvePrintBankDetails(savedBanks, fields.paymentMode) };
    }
    const items = getItemsRef.current ? getItemsRef.current() : [];
    const paymentMode = getPrintablePaymentMode(formState, "CASH");
    const base = await createBasePrintSnapshot({
      documentTitle: "Invoice",
      invoiceNo: invoiceNoIsPreview ? "" : invoiceNo,
      invoiceDate,
      dueDate: invoiceDate,
      branchId: printBranchOf(formState),
    });
    return {
      ...base,
      // Historical tax-country resolution order (see
      // utils/taxLabels.ts::resolvePrintTaxProfile): this invoice's own
      // immutable tax_profile_key first (immune to future alias-table
      // changes), its raw tax_country next (legacy rows stamped before
      // tax_profile_key existed), current company profile country
      // (already `base.country`, from createBasePrintSnapshot) as the
      // fallback for drafts/legacy rows that never got either stamped.
      country: formState.tax_profile_key || formState.tax_country || base.country,
      customerName: formState.customer_name || "",
      customerPhone: formState.phone || "",
      // No customer-address field exists anywhere in the Invoice
      // create/response payload (only customer_name/trn_no/phone/email —
      // see schemas/billing/invoiceSchema.py). Was previously showing the
      // customer's own TRN here, which is wrong data, not just a missing
      // one. Left blank rather than faked until an actual address source
      // is wired into the invoice form/schema.
      customerAddress: "",
      customerTaxId: formState.trn_no || "",
      paymentMode,
      bankDetails: resolvePrintBankDetails(banks, paymentMode, formState.bank_id),
      salesman: formState.employee_name || "",
      items: items
        .filter((i) => i.product_id && Number(i.product_id) !== 0 || (i.product_name && Number(i.qty || 0) > 0))
        .map((i) => ({
          name: i.product_name,
          description: (i as any).specification || "",
          qty: i.qty,
          price: i.rate,
          tax: i.tax_pct,
          total: i.qty * i.rate,
          components: (i as any).components || [],
          // Every saved line carries taxable_base/tax_amt from the backend
          // (repository/billing/invoiceRepository.py::_serialize), margin
          // or not -- always forward the saved values, never re-derive
          // them here (print/DesignerCanvas falls back to qty*price only
          // when these are missing).
          taxableAmount: Number((i as any).taxable_base ?? 0),
          taxAmount: Number((i as any).tax_amt ?? 0),
        })),
      subtotal: subTotal,
      taxAmount,
      discount: discountAmount,
      adjustment: adjustmentAmount,
      total: grandTotal,
      amountInWords: "",
      terms: "",
    };
  };

  const buildPrintSnapshot = async (
    ...args: Parameters<typeof buildPrintSnapshotBase>
  ) =>
    withPartyIdentity(
      await buildPrintSnapshotBase(...args),
      "customer",
      Number(formState.customer_id) || null,
    );

  const handleReset = () => {
    setFormState({});
    setPrefillItems(null);
    setTableResetKey((k) => k + 1);
    setPaymentLoadKey((k) => k + 1);
    setPendingKotInvoice(null);
    setInvoiceDate(todayLocalDate());
    setSubTotal(0);
    setTaxAmount(0);
    setItemsTotal(0);
    setGrandTotal(0);
    setDiscountAmount(0);
    setAdjustmentAmount(0);
    setEditingInvoiceId(null);
    setLoadedInvoice(null);
    loadNextNo();
  };

  // Throws away a saved draft whose price request was refused.
  const handleCancelRefusedDraft = async () => {
    if (!editingInvoiceId || !window.confirm("Cancel this bill? The draft is deleted.")) return;
    try {
      await deleteDraftInvoice(editingInvoiceId);
      submissionKey.current = crypto.randomUUID();
      handleReset();
      toast.success("Bill cancelled");
    } catch (err: any) {
      const detail = err?.response?.data?.detail;
      toast.error(typeof detail === "string" && detail ? detail : "Could not cancel the bill");
    }
  };

  return (
    <Layout>
      <div className="space-y-2">
        <Breadcrumb type={type} />
        <ModuleTabs type="billing" />

        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow">
          {loadingSource && (
            <div className="mx-4 mt-2 px-3 py-2 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-700">
              Loading source document data...
            </div>
          )}

          <InvoiceForm
            formState={formState}
            customerBalance={customerBalance}
            currency={tenantCurrency}
            onFormChange={handleFormChange}
            invoiceNo={invoiceNo}
            invoiceNoIsPreview={invoiceNoIsPreview}
            invoiceDate={invoiceDate}
            onDateChange={setInvoiceDate}
            onCreateInvoiceFrom={() => setShowFromSource(true)}
            onPrint={async () => openPrintForm("invoice", await buildPrintSnapshot())}
            onDrafts={() => setDraftsOpen(true)}
          />

          <div className="space-y-3 p-3 pb-40 sm:p-4 sm:pb-24">
            <ProductTable
              historicalInvoice={historicalInvoice}
              key={tableResetKey}
              type="billing"
              inventoryUnitMode="sell"
              inventoryUnitLocationId={
                formState.stock_location_id ? Number(formState.stock_location_id) : null
              }
              taxMode={formState.tax_mode || "exclusive"}
              initialItems={prefillItems ?? undefined}
              onCreateItemClick={historicalInvoice ? undefined : () => setItemDrawerOpen(true)}
              toolbarRight={
                historicalInvoice ? <span className="text-xs">Saved tax mode: {historicalInvoice.tax_mode}</span> : <TaxModeToggle
                  value={formState.tax_mode}
                  onChange={(mode) => handleFormChange("tax_mode", mode)}
                />
              }
              onGetItems={handleGetItems}
              onStockError={setStockError}
              salesStockLocationId={formState.stock_location_id ? Number(formState.stock_location_id) : null}
              onTotalChange={setItemsTotal}
              onSubTotalChange={setSubTotal}
              onTaxableChange={setTaxableTotal}
              onTaxChange={setTaxAmount}
              headerDiscount={discountAmount}
              offerPreviews={offerPreviews}
              cartPromotionPreviews={cartPromotionPreviews}
              declinedOfferCampaignIds={declinedOfferCampaignIds}
              onToggleCartPromotion={toggleCartPromotion}
              offerCurrency={formState.currency || tenantCurrency || undefined}
              resolveListPrice={listPriceResolver}
              priceCustomerId={formState.customer_id}
              onPriceListApplied={(id) => { priceListIdRef.current = id; }}
              rewardDisplayLines={displayRewardLines.map((line) => {
                const priced = calcPreviewSalesLine(line, formState.tax_mode === "inclusive" ? "inclusive" : "exclusive");
                return { line, taxAmount: priced.tax_amt, total: priced.total };
              })}
              onTaxRateChange={setTaxRate}
              onTaxComponentsChange={setTaxComponents}
            />

            {!historicalInvoice && (
              <PriceApprovalPanel
                // The lines Save sends (same filter and order) and the invoice discount, so each line's net
                // unit price is computed exactly as posting will (audit F2).
                getItems={() => (getItemsRef.current ? getItemsRef.current() : []).filter(isValidInvoiceItem)}
                getHeaderDiscount={() => discountAmount}
                customerId={formState.customer_id || null}
                taxMode={formState.tax_mode || "exclusive"}
                documentKey={submissionKey.current}
                invoiceId={editingInvoiceId}
                openSignal={priceRefusals}
                loadedItems={prefillItems}
                // A bill waiting for a price decision is kept as a draft, so a refresh or reset cannot lose it.
                onRequested={handleSaveDraftClick}
                onCancelBill={handleCancelRefusedDraft}
              />
            )}

            {creditWarning && (
              <div
                role="alert"
                data-testid="credit-limit-warning"
                className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm font-medium text-amber-800"
              >
                {creditWarning}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 border border-gray-200 rounded-xl p-2 bg-[#ebf2fe] lg:grid-cols-12">
              <div className="lg:col-span-7">
                <PaymentSection
                  type={type}
                  loadKey={paymentLoadKey}
                  saleTotal={grandTotal}
                  customerBalance={customerBalance}
                  currency={tenantCurrency}
                  billingPaymentUi
                  paymentMethod={formState.payment_method || "CASH"}
                  onPaymentMethodChange={(m) => handleFormChange("payment_method", m)}
                  bankId={formState.bank_id ?? null}
                  onBankIdChange={(id) => handleFormChange("bank_id", id)}
                  payments={formState.payments || []}
                  onPaymentsChange={(p) => handleFormChange("payments", p)}
                  narration={formState.narration || ""}
                  onNarrationChange={(n) => handleFormChange("narration", n)}
                />
              </div>
              <div className="lg:col-span-5 flex flex-col justify-end">
                <SummaryCard
                  type={type}
                  subTotal={subTotal + offerDiscountAmount + rewardNet}
                  taxableAmount={taxableTotal + rewardTaxable}
                  taxAmount={taxAmount + rewardTax}
                  taxComponents={Array.from(combinedTaxComponents, ([component_name, amount]) => ({ component_name, amount }))}
                  itemsTotal={itemsTotal + rewardTotal}
                  taxMode={formState.tax_mode || "exclusive"}
                  country={historicalInvoice?.tax_profile_key || historicalInvoice?.tax_country || companyTaxProfile.country}
                  taxRate={taxRate}
                  discountAmount={discountAmount}
                  onDiscountChange={(_pct, amt) => setDiscountAmount(amt)}
                  adjustmentAmount={adjustmentAmount}
                  onAdjustmentChange={setAdjustmentAmount}
                  onGrandTotalChange={setGrandTotal}
                  roundingStep={loadedInvoice ? 0 : roundingStep}
                  roundingMode={roundingMode}
                  offerDiscountAmount={offerDiscountAmount}
                  offerDiscountIncludedInItems
                />
              </div>
            </div>
          </div>

          {stockError && <p role="alert" className="px-4 py-2 text-sm text-red-700">{stockError}</p>}
          <ActionFooter
            actionsDisabled={Boolean(stockError)}
            sticky
            grandTotal={grandTotal}
            taxAmount={taxAmount + rewardTax}
            currency={formState.currency || tenantCurrency || ""}
            onTertiary={handleReset}
            onSaveDraft={handleSaveDraftClick}
            saveDraftLoading={saving}
            onSecondary={() => {
              printAfterSaveRef.current = true;
              handleSaveClick();
            }}
            onPrimary={() => {
              printAfterSaveRef.current = false;
              handleSaveClick();
            }}
            primaryLoading={saving}
          />
        </div>
      </div>

      <CreateInvoiceFromModal
        open={showFromSource}
        onClose={() => setShowFromSource(false)}
        onConfirm={handleLoadFromSource}
      />

      <DraftsModal
        open={draftsOpen}
        onClose={() => setDraftsOpen(false)}
        title="Invoice Drafts"
        docNoLabel="Invoice No"
        partyLabel="Customer"
        fetchDrafts={() =>
          getInvoiceDrafts().then((res) =>
            (res.data?.data || []).map((inv: any): DraftRow => ({
              id: inv.id,
              docNo: inv.invoice_no || "Draft",
              date: inv.invoice_date || "",
              partyName: inv.customer_name || "Cash Sale",
              netAmount: Number(inv.grand_total || 0),
              updatedAt: inv.updated_at,
            })),
          )
        }
        onLoad={handleLoadDraft}
        onDelete={(id) => deleteDraftInvoice(id).then(() => { })}
      />

      <CreateItemDrawer
        open={itemDrawerOpen}
        onClose={() => setItemDrawerOpen(false)}
      />

      <DeleteConfirmPopup
        open={confirmOpen}
        title="Save Invoice"
        message="Are you sure you want to save this invoice?"
        onClose={() => {
          printAfterSaveRef.current = false;
          setConfirmOpen(false);
        }}
        onConfirm={handleConfirmedSave}
        successOpen={successOpen}
        successMessage={`✓ Invoice ${savedInvoiceNo ? `${savedInvoiceNo} ` : ""}${savedWasUpdate ? "updated" : "created"} successfully!`}
        successDuration={3000}
        onSuccessClose={() => { setSuccessOpen(false); navigate("/billing"); }} />

      {unsavedNavigationWarning}
    </Layout>
  );
}
