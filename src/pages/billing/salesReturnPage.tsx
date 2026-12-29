import { useEffect, useRef, useState } from "react";
import { withPartyIdentity } from "../../utils/printPartyIdentity";
import { useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { useAuthStore } from "../../store/authStore";
import { usePrintModal } from "../../context/PrintModalContext";
import { todayLocalDate } from "../../utils/localDate";
import CustomerSelect from "../../components/Billing/CustomerSelect";
import {
  CASH_SALE_ID,
  CASH_SALE_NAME,
  hasReturnCustomer,
  resolveReturnCustomerId,
} from "./salesReturnCustomer";
import { isWalkInBill, planWalkInRefund } from "./walkInRefund";
import ReturnChargesPanel from "./ReturnChargesPanel";
import { addComponents, chargeProblem, chargesOfReturn, chargesPaidBack, followGoods, sharedRate, type ReturnCharge } from "./returnCharges";
import CustomerCreationDrawer from "../../components/Billing/CustomerCreationDrawer";
import BillingField from "../../components/Billing/BillingField";
import { inputCls, readOnlyCls } from "../../components/Billing/billingStyles";
import { useCustomers } from "../../components/Billing/useCustomers";

import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import BillingBasicInfoFields from "../../components/Billing/BillingBasicInfoFields";
import ProductTable, { type InitialItem } from "../../components/Billing/ProductTable";
import { getInventoryFeatures } from "../../services/inventory/uomV3Service";
import SummaryCard from "../../components/Billing/SummaryCard";
import ActionFooter from "../../components/Billing/ActionFooter";
import TaxModeToggle from "../../components/Billing/TaxModeToggle";
import CreateItemDrawer from "../../components/Billing/CreateItemDrawer";
import DeleteConfirmPopup from "../../components/common/DeleteConfirmPopup";
import DraftsModal, { type DraftRow } from "../../components/common/DraftsModal";
import CreateSalesReturnFromModal from "../../components/billing&inventory/Createsalesreturnfrommodal";
import NoBillReturnModal from "../../components/Billing/NoBillReturnModal";
import {
  createSalesReturn,
  getNextReturnNo,
  getSalesReturnById,
  updateSalesReturn,
  getSalesReturnDrafts,
  deleteDraftSalesReturn,
  type SalesReturnCreate,
  type SalesReturnItemCreate,
  type SalesReturnSourceType,
} from "../../services/billing/salesReturnService";
import { loadSalesReturnFromSource } from "../../services/billing/Mergesalesreturnsources ";
import { readWithRetry } from "../../utils/readRetry";
import { apiErrorMessage } from "../../utils/apiError";
import type { PurchaseOrderItemCreate } from "../../services/inventory/purchaseOrderService";
import PaymentSection from "../../components/Billing/PaymentSection";
import RefundMethodSection from "../../components/Billing/RefundMethodSection";
import MoreSalesInfoDrawer from "../../components/Billing/MoreSalesInfoDrawer";
import { usePersistentBooleanState } from "../../hooks/usePersistentBooleanState";
import { useDocumentUnsavedWarning } from "../../hooks/useDocumentUnsavedWarning";
import {
  updateFormStateWithSharedMoreInfo,
  useSharedMoreInfoDefaults,
} from "../../components/Billing/sharedMoreInfo";
import {
  getPrintablePaymentMode,
  resolvePrintBankDetails,
  usePrintableBanks,
} from "../../utils/printBankDetails";
import { createBasePrintSnapshot, getTenantCurrency, usePrintCompanyProfile } from "../../utils/printCompanyProfile";
import { printBranchOf } from "../../utils/printBranch";
import { taxRegistrationLabel, taxRegistrationPlaceholder } from "../../utils/taxLabels";
import { formatMoney } from "../../utils/currency";
import { paymentSlack } from "../../utils/money";

const Field = BillingField;

// ─── Sales Return Form ─────────────────────────────────────────────────────────

interface ReturnFormProps {
  formState: Record<string, any>;
  onFormChange: (key: string, value: any) => void;
  returnNo: string;
  returnDate: string;
  onDateChange: (d: string) => void;
  basicOpen: boolean;
  advancedOpen: boolean;
}

function ReturnForm({
  formState, onFormChange, returnNo, returnDate, onDateChange, basicOpen, advancedOpen,
}: ReturnFormProps) {
  const { customers, reloadCustomers } = useCustomers();
  // Live tenant company country (drives GSTIN/TRN/generic tax
  // terminology via utils/taxLabels.ts::getTaxProfile) -- this is a
  // data-entry form for a NEW/in-progress document, so the CURRENT
  // company profile is correct here (no historical-invariance concern
  // -- that only applies to reprinting an already-posted document,
  // see buildPrintSnapshot()).
  const companyTaxProfile = usePrintCompanyProfile();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const h = (key: string, val: any) => onFormChange(key, val);

  const handleCustomerChange = (id: string) => {
    if (id === CASH_SALE_ID) {
      // Cash Sale -> no customer linked (customer_id stays empty).
      h("customer_id", "");
      h("customer_name", CASH_SALE_NAME);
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
  };

  return (
    <>
      {(basicOpen || advancedOpen) && (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {basicOpen && (
          <>
        <Field label="Return No">
          <input
            readOnly
            value={returnNo || "—"}
            className={`${inputCls} bg-gray-50 text-gray-500 cursor-not-allowed`}
          />
        </Field>

        <Field label="Return Date">
          <input
            type="date"
            value={returnDate}
            onChange={(e) => onDateChange(e.target.value)}
            className={inputCls}
          />
        </Field>

        <Field label="Stock Location">
          <input readOnly value={formState.stock_location_name || formState.branch_name || "IN Store"} className={readOnlyCls} />
        </Field>

        <Field label="Employee">
          <input readOnly value={formState.employee_name || "Default"} className={readOnlyCls} />
        </Field>
          </>
        )}

        {advancedOpen && (
          <>
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-gray-500">Customer *</label>
            {!isWalkInBill(formState) && (
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="flex items-center gap-1 text-[#0146AD] text-xs font-medium hover:opacity-80 transition-opacity"
              >
                <span className="text-base leading-none">+</span> New Customer
              </button>
            )}
          </div>
          {isWalkInBill(formState) ? (
            <input readOnly aria-label="Customer" value={`${formState.customer_name || CASH_SALE_NAME} (walk-in)`} className={readOnlyCls} />
          ) : (
            <CustomerSelect
              customers={customers}
              value={formState.customer_id || ""}
              displayValue={formState.customer_name || ""}
              onChange={(c) => handleCustomerChange(String(c.id))}
              onClear={() => { h("customer_id", ""); h("customer_name", ""); h("trn_no", ""); h("phone", ""); h("email", ""); }}
            />
          )}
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
            placeholder="Auto-filled from Sales Invoice / Delivery Note"
            className={`${inputCls} bg-gray-50 text-gray-500 cursor-not-allowed`}
          />
        </Field>
          </>
        )}
      </div>
      )}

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

export default function SalesReturnPage() {
  const businessCategory = useAuthStore((state) => state.businessCategory);

  const navigate = useNavigate();
  const location = useLocation();
  const { openPrintForm } = usePrintModal();
  const type = "sales_return";
  const currentUserId = useAuthStore((s) => s.userId);
  const banks = usePrintableBanks();
  // Live tenant company country -- drives India (GST)/UAE (VAT)/
  // generic Tax terminology on the totals summary (see SummaryCard
  // `country` prop below). New-document form, so the CURRENT company
  // profile is correct here (no historical-invariance concern). The
  // ReturnForm sub-component below already has its own copy for the
  // TRN field label -- this is a separate call in the outer page
  // component's own scope, where ProductTable/SummaryCard render.
  const companyTaxProfile = usePrintCompanyProfile();
  const printAfterSaveRef = useRef(false);
  const loadedRouteStateRef = useRef(false);
  const loadedReturnIdRef = useRef<number | null>(null);
  const routeState = location.state as
    | {
        source?: string;
        sourceType?: SalesReturnSourceType;
        sourceId?: number;
        returnId?: number;
      }
    | null;
  const isSalesReturnReportOpen =
    routeState?.source === "sales-return-report-open" && Boolean(routeState.returnId);

  const [returnNo, setReturnNo] = useState("");
  const [returnDate, setReturnDate] = useState(todayLocalDate());
  const [formState, setFormState] = useState<Record<string, any>>({ refund_method: "CREDIT_NOTE" });
  useSharedMoreInfoDefaults(setFormState);

  // Tenant's own resolved currency, fetched once. Below, the fallback
  // chain ends in `|| undefined` (never a literal like "INR") -- if this
  // hasn't resolved yet when Save is pressed, `currency` is omitted from
  // the payload entirely rather than sending a fake explicit value, so the
  // backend's own resolver (utils.countryConfig.resolve_tenant_currency)
  // is the one that decides, instead of "explicit INR" winning by
  // accident over a real tenant/country-derived currency.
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
  const historicalReturn = useRef(false);
  // UOM v3 S10 (K11): receipt mode is offered only while RETURN_RECEIPTS is effective (release + tenant switch).
  const [receiptsAvailable, setReceiptsAvailable] = useState(false);
  useEffect(() => {
    let alive = true;
    getInventoryFeatures()
      .then((res: any) => {
        const row = (res.data?.data || []).find((f: any) => f.feature === "RETURN_RECEIPTS");
        if (alive) setReceiptsAvailable(Boolean(row?.effective));
      })
      .catch(() => { if (alive) setReceiptsAvailable(false); });
    return () => { alive = false; };
  }, []);
  const [showFromSource, setShowFromSource] = useState(false);
  // Phase 3E.2 PART 6 -- "Return by IMEI / Serial" no-bill entry point.
  const [showNoBillReturn, setShowNoBillReturn] = useState(false);
  const [loadingSource, setLoadingSource] = useState(false);
  const [moreInfoOpen, setMoreInfoOpen] = useState(false);

  // Items loaded in from the selected source document, fed into ProductTable
  const [prefillItems, setPrefillItems] = useState<InitialItem[] | null>(null);
  // Forces ProductTable to remount (clearing its internally-owned
  // `rows` state) after a save/reset -- ProductTable's initialItems
  // seed effect only ever SEEDS rows, it never clears them when
  // initialItems goes back to null/empty. Same pattern as the
  // working Sales Invoice page (billingPage.tsx tableResetKey).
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

  // POS charges of the bill (packaging, service charge, a government fee) stand outside the item table and are paid back
  // by amount. The states above are the goods alone; the card, the refund and the print need both.
  const [chargesOfBill, setReturnCharges] = useState<ReturnCharge[]>([]);
  const returnCharges = followGoods(chargesOfBill, subTotal);
  const chargesBack = chargesPaidBack(returnCharges, formState.tax_mode || "exclusive");
  const returnSubTotal = subTotal + chargesBack.net;
  const returnTax = taxAmount + chargesBack.tax;

  const [discountAmount, setDiscountAmount] = useState(0);
  const [adjustmentAmount, setAdjustmentAmount] = useState(0);

  // ── Popups ────────────────────────────────────────────────────────────────
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [successOpen, setSuccessOpen] = useState(false);
  const [itemDrawerOpen, setItemDrawerOpen] = useState(false);
  const [draftsOpen, setDraftsOpen] = useState(false);
  const [savedReturnNo, setSavedReturnNo] = useState("");
  const [editingReturnId, setEditingReturnId] = useState<number | null>(null);
  const [basicOpen, setBasicOpen] = usePersistentBooleanState(
    "paynttax.salesReturn.header.basicOpen",
    true,
  );
  const [advancedOpen, setAdvancedOpen] = usePersistentBooleanState(
    "paynttax.salesReturn.header.advancedOpen",
    true,
  );

  // A walk-in bill has no account to credit. ORIGINAL (the default) lets the server pay it back the way it was paid.
  const walkInRefund = !editingReturnId && isWalkInBill(formState);
  // Money leaves the shop: the server asks for a reason then.
  const payout = Boolean(formState.source_id) && !historicalReturn.current && (formState.refund_method || "CREDIT_NOTE") !== "CREDIT_NOTE";
  const originalRefund = walkInRefund && formState.refund_method === "ORIGINAL";
  const refundPlan = planWalkInRefund(formState.refund_tenders || [], grandTotal);
  const refundText = !originalRefund ? formatMoney(grandTotal) : refundPlan.splits.map((s) => `${s.label} ${formatMoney(s.amount)}`).join(" + ");

  const getItemsRef = useRef<(() => PurchaseOrderItemCreate[]) | null>(null);
  const unsavedNavigationWarning = useDocumentUnsavedWarning({
    formState,
    pageName: "Sales Return",
    prefillItems,
    totals: [subTotal, taxAmount, itemsTotal, grandTotal, discountAmount, adjustmentAmount],
    defaultValues: { refund_method: "CREDIT_NOTE" },
  });

  // ── Load next return number ─────────────────────────────────────────────
  const loadNextNo = () => {
    getNextReturnNo()
      .then((res) => setReturnNo(res.data?.data?.return_no ?? "RET-0001"))
      .catch(() => { });
  };

  useEffect(() => {
    if (!isSalesReturnReportOpen) loadNextNo();
  }, [isSalesReturnReportOpen]);

  const handleFormChange = (key: string, value: any) =>
    updateFormStateWithSharedMoreInfo(setFormState, key, value);

  // ── Load from a single source document (Sales Invoice / Delivery Note) ──
  const handleLoadFromSource = async (
    sourceType: SalesReturnSourceType,
    _customerId: number,
    sourceId: number
  ) => {
    historicalReturn.current = false;
    submissionKey.current = crypto.randomUUID();
    setLoadingSource(true);
    try {
      const loaded = await readWithRetry(
        () => loadSalesReturnFromSource(sourceType, sourceId),
      );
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
        stock_location_id: loaded.stock_location_id,
        currency: loaded.currency,
        tax_mode: loaded.tax_mode,
        source_type: loaded.source_type,
        source_id: loaded.source_id,
        source_no: loaded.source_no,
        walk_in: loaded.walk_in,
        refund_tenders: loaded.refund_tenders,
        // A walk-in (Cash Sale) invoice has no customer account: pay it back the way it was paid by default.
        refund_method: loaded.customer_id ? "CREDIT_NOTE" : loaded.refund_tenders.length > 0 ? "ORIGINAL" : "CASH",
        refund_bank_id: null,
        payments: [],
      }));
      setPrefillItems(loaded.items as InitialItem[]);
      setReturnCharges(loaded.charges);
      toast.success(`Loaded from ${loaded.source_no ?? sourceType}`);
      if (loaded.left_out_lines.length > 0) {
        toast.error(`Cannot be returned here, left out: ${loaded.left_out_lines.join(", ")}`);
      }
    } catch (error) {
      // Surface the backend's actual reason (e.g. a real 404 "Source
      // document not found" from a stale/wrong-tenant id) instead of a
      // one-size-fits-all message that hides why this particular
      // invoice failed to load.
      toast.error(apiErrorMessage(error, "Failed to load source document"));
    } finally {
      setLoadingSource(false);
    }
  };

  // ── Save ──────────────────────────────────────────────────────────────────
  useEffect(() => {
    const state = routeState;

    if (!state?.source) {
      return;
    }

    if (
      state.source === "sales-report-return" &&
      state.sourceType === "invoice" &&
      state.sourceId
    ) {
      if (loadedRouteStateRef.current) return;
      loadedRouteStateRef.current = true;
      handleLoadFromSource("invoice", 0, Number(state.sourceId));
      return;
    }

    if (state.source === "sales-return-report-open" && state.returnId) {
      const returnId = Number(state.returnId);
      if (loadedReturnIdRef.current === returnId) return;

      loadedReturnIdRef.current = returnId;
      loadSalesReturnById(returnId);
    }
  }, [routeState]);

  // Reusable loader — used by the route-state edit effect AND by "Load Draft".
  // Single code path so a loaded draft is edited in place, never duplicated.
  function loadSalesReturnById(returnId: number) {
    setEditingReturnId(returnId);
    setLoadingSource(true);
    getSalesReturnById(returnId)
      .then(async (res) => {
        const loaded = res.data?.data ?? res.data;
        historicalReturn.current = loaded?.status !== "draft";
        const freshSource = loaded?.status === "draft" && loaded.source_type === "invoice" && loaded.source_id
          ? await loadSalesReturnFromSource("invoice", Number(loaded.source_id)) : null;
        if (loaded?.can_edit === false || loaded?.is_edit_locked) {
          setEditingReturnId(null);
          toast.error("This sales return was already edited once and cannot be edited again.");
          navigate("/report/sales-return-report");
          return;
        }
        setReturnNo(loaded.return_no || "");
        setReturnDate(String(loaded.return_date || "").split("T")[0] || todayLocalDate());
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
          stock_location_id: loaded.stock_location_id || "",
          receipt_mode: Boolean(loaded.receipt_mode),
          currency: loaded.currency || tenantCurrencyRef.current || undefined,
          tax_mode: loaded.tax_mode || "exclusive",
          refund_method: loaded.refund_method || "CASH",
          refund_bank_id: ((loaded.payments || [])[0] as { bank_id?: number | null } | undefined)?.bank_id ?? null,
          payments: ((loaded.payments || []) as { mode: string; amount: number; bank_id?: number | null }[])
            .map((payment, index) => ({
            id: index + 1,
            mode: payment.mode,
            amount: Number(payment.amount),
            bank_id: payment.bank_id ?? null,
          })),
          reason: loaded.reason || "",
          narration: loaded.narration || "",
          series: loaded.series || "BL SALE RETURN",
          sales_ledger: loaded.sales_ledger || "SALE RETURN",
          pricelist: loaded.pricelist || "Default",
          source_type: loaded.source_type || undefined,
          source_id: loaded.source_id || undefined,
          source_no: loaded.source_no || undefined,
          walk_in: freshSource?.walk_in ?? false,
          refund_tenders: [],
        }));
        setReturnCharges(chargesOfReturn(loaded.items || [], freshSource?.charges ?? null));
        setPrefillItems(
          (loaded.items || []).filter((item: any) => !item.charge_treatment).map((item: any) => {
            const remaining = freshSource?.items.find((source) => source.source_invoice_item_id === item.source_invoice_item_id);
            return ({
            product_id: item.product_id,
            product_name: item.product_name,
            product_code: item.product_code,
            tracking_mode: item.tracking_mode || "quantity",
            inventory_unit_id: item.inventory_unit_id ?? null,
            qty: remaining ? Math.min(Number(item.qty || 0), remaining.remaining_qty ?? remaining.qty) : Number(item.qty || 0),
            original_qty: remaining?.original_qty,
            returned_qty: remaining?.returned_qty,
            remaining_qty: remaining?.remaining_qty,
            unit: item.unit || "Nos",
            entered_unit_name: remaining?.entered_unit_name ?? item.entered_unit_name,
            conversion_factor: remaining?.conversion_factor ?? item.conversion_factor,
            package_content_qty: remaining?.package_content_qty ?? item.package_content_qty,
            base_unit_cost: remaining?.base_unit_cost ?? item.base_unit_cost,
            batch_allocations: remaining?.batch_allocations ?? item.batch_allocations,
            batch_id: item.batch_id ?? undefined,
            rate: Number(item.rate || 0),
            discount_pct: Number(item.discount_pct || 0),
            tax_pct: Number(item.tax_pct || 0),
            tax_id: item.tax_id ?? null,
            source_invoice_item_id: item.source_invoice_item_id ?? undefined,
            is_tax_on_margin: Boolean(item.is_tax_on_margin),
            cost_basis: item.cost_basis ?? null,
            header_discount_per_unit: Number(item.header_discount_per_unit || 0),
          }); }),
        );
        setDiscountAmount(Number(loaded.discount_amount || 0));
        setAdjustmentAmount(Number(loaded.adjustment_amount || 0));
        toast.success(`Loaded ${loaded.return_no || "sales return"}`);
      })
      .catch(() => toast.error("Failed to load sales return"))
      .finally(() => setLoadingSource(false));
  }

  // "Load Draft" from the Drafts modal — same loader, so editing continues
  // on the same record (no duplicate document is ever created).
  const handleLoadDraft = (returnId: number) => {
    setDraftsOpen(false);
    loadedReturnIdRef.current = returnId;
    loadSalesReturnById(returnId);
  };

  /** Something to return, and no charge with an amount that cannot be paid back. */
  const hasLinesToReturn = () => {
    const items = getItemsRef.current ? getItemsRef.current() : [];
    const problem = chargeProblem(returnCharges) || (!items.some((i) => i.product_id) && chargesBack.lines.length === 0
      ? "Please add at least one item to return, or tick a charge" : "");
    if (problem) toast.error(problem);
    return !problem;
  };

  const handleSaveClick = () => {
    if (!editingReturnId && (formState.source_type !== "invoice" || !formState.source_id)) {
      toast.error("Select the original sales invoice for this return");
      setShowFromSource(true);
      return;
    }
    if (!isWalkInBill(formState) && !hasReturnCustomer(formState)) {
      toast.error("Please select a Customer");
      return;
    }
    if (!hasLinesToReturn()) return;
    if (payout && !String(formState.reason || "").trim()) {
      toast.error("Enter the reason for this refund");
      return;
    }
    if (originalRefund && refundPlan.short > 0) {
      toast.error(`The refund is ${formatMoney(refundPlan.short)} more than what is left of the money paid on this bill`);
      return;
    }
    if (formState.refund_method === "MULTIPLE") {
      const splits = formState.payments || [];
      const paid = splits.reduce((s: number, p: any) => s + (Number(p.amount) || 0), 0);
      if (splits.length < 2) {
        toast.error("A split refund needs at least two parts");
        return;
      }
      if (Math.abs(paid - grandTotal) > paymentSlack()) {
        toast.error(`Split refunds (${formatMoney(paid)}) must equal Refund Total (${formatMoney(grandTotal)})`);
        return;
      }
    }
    setConfirmOpen(true);
  };

  // Was previously spreading the raw createSalesReturn/updateSalesReturn
  // API response straight into openPrintForm — that response is
  // snake_case create-payload shape (customer_name, not customerName) and
  // had no company letterhead fields at all (companyName/companyAddress/
  // companyPhone/trn/currencySymbol), so every Sales Return print rendered
  // with a blank header and the party name blank too. Mirrors
  // PurchaseReturn.tsx's buildPrintSnapshot: build the invoice-shaped
  // payload from formState + createBasePrintSnapshot, captured before the
  // form gets cleared post-save.
  const buildPrintSnapshotBase = async (returnNo: string) => {
    const base = await createBasePrintSnapshot({
      documentTitle: "Sales Return",
      invoiceNo: returnNo,
      invoiceDate: returnDate,
      dueDate: returnDate,
      branchId: printBranchOf(formState),
    });
    // Original document this return was created from (when linked).
    const sourceNo = String(formState.source_no || "").trim();

    const items = getItemsRef.current ? getItemsRef.current() : [];
    const validItems = items.filter((i) => i.product_id && i.product_id !== 0);

    return {
      ...base,
      numberLabel: "Return No",
      ...(sourceNo
        ? {
            referenceLabel:
              formState.source_type === "delivery_note" ? "Original Delivery Note" : "Original Invoice",
            referenceNo: sourceNo,
          }
        : {}),
      customerName: formState.customer_name || "",
      customerPhone: formState.phone || "",
      customerAddress: "",
      customerTaxId: formState.trn_no || "",
      paymentMode: getPrintablePaymentMode(formState, "CREDIT_NOTE"),
      salesman: "",
      // ProductTable's calcRow() already computes taxable_base/tax_amt for
      // EVERY row (margin or normal -- see calcSalesTaxLine/calcRow in
      // ProductTable.tsx), the same shared frontend tax calculation the
      // live grid totals use, so this print snapshot forwards it as-is
      // rather than recomputing anything. Once this return is actually
      // saved, printSaved (below) supersedes this pre-save snapshot with
      // the backend-persisted values.
      items: validItems.map((i) => ({
        name: i.product_name,
        description: (i as any).specification || "",
        qty: i.qty,
        price: i.rate,
        tax: i.tax_pct,
        total: i.qty * i.rate,
        taxableAmount: Number((i as any).taxable_base ?? 0),
        taxAmount: Number((i as any).tax_amt ?? 0),
      })).concat(chargesBack.rows.map(({ charge, net, tax }) => ({
        name: charge.name, description: "", qty: 1, price: net, tax: charge.tax_pct, total: net, taxableAmount: net, taxAmount: tax,
      }))),
      subtotal: returnSubTotal,
      taxAmount: returnTax,
      discount: discountAmount,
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

  // Single save path shared by Save, Save & Print and Save Draft — the only
  // difference between a draft and a posted Sales Return is the `status`
  // field. Same create/update service, same validation, same payload mapping.
  const performSave = async (status: "draft" | "posted", shouldPrint: boolean) => {
    setSaving(true);

    // capture before state is cleared
    const printSnapshot = shouldPrint ? await buildPrintSnapshot(returnNo) : null;

    const items = getItemsRef.current ? getItemsRef.current() : [];
    const validItems = items.filter((i) => i.product_id && i.product_id !== 0);

    const splits: { id: number; mode: string; amount: number; bank_id?: number | null }[] =
      formState.payments || [];

    try {
      const payload: SalesReturnCreate = {
        customer_id: walkInRefund ? undefined : resolveReturnCustomerId(formState),
        customer_name: formState.customer_name || undefined,
        trn_no: formState.trn_no || undefined,
        phone: formState.phone || undefined,
        email: formState.email || undefined,
        employee_id: formState.employee_id ? Number(formState.employee_id) : undefined,
        return_date: returnDate,
        branch_id: formState.branch_id ? Number(formState.branch_id) : undefined,
        branch_name: formState.branch_name || undefined,
        stock_location_id: formState.stock_location_id ? Number(formState.stock_location_id) : undefined,
        ...(receiptsAvailable && !historicalReturn.current ? { receipt_mode: Boolean(formState.receipt_mode) } : {}),
        currency: formState.currency || tenantCurrencyRef.current || undefined,
        tax_mode: formState.tax_mode || "exclusive",
        idempotency_key: submissionKey.current,
        refund_method: formState.refund_method || "CREDIT_NOTE",
        payments: formState.refund_method === "MULTIPLE"
          ? splits.map(({ mode, amount, bank_id }) => ({ mode, amount, bank_id }))
          : formState.refund_method === "BANK"
            ? [{ mode: "BANK", amount: grandTotal, bank_id: formState.refund_bank_id ?? null }]
            : [],
        discount_amount: discountAmount,
        adjustment_amount: adjustmentAmount,
        reason: formState.reason || undefined,
        narration: formState.narration || undefined,
        series: formState.series || "BL SALE RETURN",
        user_id: currentUserId ?? undefined,
        sales_ledger: formState.sales_ledger || "SALE RETURN",
        pricelist: formState.pricelist || "Default",
        source_type: formState.source_type || undefined,
        source_id: formState.source_id || undefined,
        source_no: formState.source_no || undefined,
        status,
        items: validItems.map((i): SalesReturnItemCreate => ({
          product_id: i.product_id,
          product_name: i.product_name,
          product_code: i.product_code,
          qty: i.qty,
          unit: i.unit,
          rate: i.rate,
          discount_pct: i.discount_pct,
          tax_id: i.tax_id ?? null,
          tax_pct: i.tax_pct,
          components: i.components ?? [],
          batch_id: (i as any).batch_id ? Number((i as any).batch_id) : undefined,
          // Offer Campaigns V1 -- carried through from the "from invoice"
          // prefill (see Mergesalesreturnsources .ts) so the backend can
          // reverse this exact InvoiceItem's offer usage. undefined for a
          // manual/unlinked return row, same as batch_id above.
          source_invoice_item_id: (i as any).source_invoice_item_id ?? undefined,
          // Phase 3E.2 -- the exact InventoryUnit this line returns, set
          // by ProductTable's inventoryUnitMode="return" picker below for
          // a serial/IMEI-tracked product; undefined for a normal
          // quantity-tracked line, same as batch_id/source_invoice_item_id
          // above. Backend validates this is required (and qty === 1) for
          // a unit-tracked product -- see _validate_unit_tracked_return_items.
          inventory_unit_id: (i as any).inventory_unit_id ?? undefined,
        })).concat(chargesBack.lines),
      };

      const saveResponse = editingReturnId
        ? await updateSalesReturn(editingReturnId, payload)
        : await createSalesReturn(payload);
      // The number shown on screen was only a preview: another till may have taken it since.
      const savedReturn = (saveResponse as any)?.data?.data;
      const savedNo: string = savedReturn?.return_no || returnNo;
      submissionKey.current = crypto.randomUUID();
      historicalReturn.current = false;
      if (status !== "draft" && payload.receipt_mode) {
        // The goods are received on Sales > Returned Goods, where this return is listed by its number.
        toast(`Return ${savedNo} added no stock yet. Record the goods received on Sales > Returned Goods `
          + `(choose ${savedNo}).`, { duration: 9000 });
      }

      if (status === "draft") {
        toast.success(`Draft ${savedNo} saved`);
      } else if (shouldPrint && printSnapshot) {
        // For a walk-in refund only the saved return knows how it was paid back.
        const refunds: { mode: string; amount: number; bank_id?: number | null }[] = savedReturn?.payments || [];
        const paymentMode = walkInRefund ? savedReturn?.refund_method || "CASH" : payload.refund_method || "CREDIT_NOTE";
        // The return is now actually saved -- its response items carry the
        // backend-persisted taxable_base/tax_amt (repository/billing/
        // salesReturnRepository.py::_serialize, same field every line
        // gets, margin or normal). Override the pre-save preview snapshot
        // with those exact stored values line-by-line (same order as
        // validItems and the charges, which built both this payload and printSnapshot)
        // rather than recomputing or trusting the live-preview numbers a
        // moment longer than necessary.
        const savedItems: any[] = (saveResponse as any)?.data?.data?.items || [];
        const items = printSnapshot.items.map((item: any, idx: number) => {
          const saved = savedItems[idx];
          if (!saved || saved.taxable_base === undefined && saved.tax_amt === undefined) return item;
          return {
            ...item,
            taxableAmount: Number(saved.taxable_base ?? 0),
            taxAmount: Number(saved.tax_amt ?? 0),
          };
        });
        openPrintForm("sales_return", {
          ...printSnapshot,
          invoiceNo: savedNo,
          ...(walkInRefund ? { paymentMode: refunds.length > 1
            ? refunds.map((p) => `${p.mode} ${formatMoney(p.amount)}`).join(" + ") : paymentMode } : {}),
          items,
          bankDetails: resolvePrintBankDetails(banks, paymentMode, walkInRefund ? refunds[0]?.bank_id : undefined),
        });
      } else {
        setSavedReturnNo(savedNo);
        setSuccessOpen(true);
      }

      setFormState({ refund_method: "CREDIT_NOTE" });
      setPrefillItems(null);
      setReturnCharges([]);
      setTableResetKey((k) => k + 1);
      setReturnDate(todayLocalDate());
      setSubTotal(0);
      setTaxAmount(0);
      setItemsTotal(0);
      setGrandTotal(0);
      setDiscountAmount(0);
      setAdjustmentAmount(0);
      setEditingReturnId(null);
      setReturnNo("");
      loadNextNo();

    } catch (err: any) {
      toast.error(
        err?.response?.data?.detail ||
          (editingReturnId
            ? "Failed to update Sales Return"
            : "Failed to create Sales Return"),
      );
    } finally {
      setSaving(false);
      printAfterSaveRef.current = false;
    }
  };

  const handleConfirmedSave = async () => {
    setConfirmOpen(false);
    await performSave("posted", printAfterSaveRef.current);
  };

  // Save Draft — no stock/ledger side effects, so it skips the confirm dialog.
  const handleSaveDraftClick = () => {
    if (!editingReturnId && (formState.source_type !== "invoice" || !formState.source_id)) {
      toast.error("Select the original sales invoice for this return");
      setShowFromSource(true);
      return;
    }
    if (!isWalkInBill(formState) && !hasReturnCustomer(formState)) {
      toast.error("Please select a Customer");
      return;
    }
    if (!hasLinesToReturn()) return;
    printAfterSaveRef.current = false;
    performSave("draft", false);
  };

  const handleReset = () => {
    submissionKey.current = crypto.randomUUID();
    historicalReturn.current = false;
    setFormState({ refund_method: "CREDIT_NOTE" });
    setPrefillItems(null);
    setReturnCharges([]);
    setTableResetKey((k) => k + 1);
    setSubTotal(0);
    setTaxAmount(0);
    setItemsTotal(0);
    setGrandTotal(0);
    setDiscountAmount(0);
    setAdjustmentAmount(0);
    setEditingReturnId(null);
  };

  return (
    <Layout>
      <div className="space-y-2">

        <Breadcrumb type={type} />
        <ModuleTabs type="billing" />

        <div className="bg-white rounded-xl shadow">

          <BillingHeaderCard
            type={type}
            hiddenActions={
              businessCategory === "HYPERMARKET" ? [] : ["no_bill_return"]
            }
            basicOpen={basicOpen}
            advancedOpen={advancedOpen}
            onBasicOpenChange={setBasicOpen}
            onAdvancedOpenChange={setAdvancedOpen}
            onPrintClick={() => navigate("/settings/print")}
            showDropdownControls
            basicInfo={
              <BillingBasicInfoFields
                docLabel="Return No"
                docNo={returnNo}
                dateLabel="Return Date"
                dateValue={returnDate}
                onDateChange={setReturnDate}
                formState={formState}
                onFormChange={handleFormChange}
              />
            }
            onAction={(action) => {
              if (action === "more_info") setMoreInfoOpen(true);
              if (action === "settings") navigate("/settings");
              if (action === "drafts") setDraftsOpen(true);
              if (action === "create_from") setShowFromSource(true);
              if (action === "no_bill_return") setShowNoBillReturn(true);
            }}
          />

          <MoreSalesInfoDrawer
            open={moreInfoOpen}
            onClose={() => setMoreInfoOpen(false)}
            title="More Sale Return Info"
            variant="sales_return"
            date={returnDate}
            onDateChange={setReturnDate}
            formState={formState}
            onFormChange={handleFormChange}
          />

          {loadingSource && (
            <div className="mx-4 mt-2 px-3 py-2 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-700">
              Loading source document data...
            </div>
          )}

          <div className="space-y-4 p-3 pb-40 sm:p-4 sm:pb-20">

            <ReturnForm
              formState={formState}
              onFormChange={handleFormChange}
              returnNo={returnNo}
              returnDate={returnDate}
              onDateChange={setReturnDate}
              basicOpen={false}
              advancedOpen={advancedOpen}
            />

            {receiptsAvailable && !historicalReturn.current && (
              <label className="flex items-start gap-2 rounded-lg border border-blue-100 bg-blue-50/50 px-3 py-2 text-sm">
                <input type="checkbox" className="mt-0.5" checked={Boolean(formState.receipt_mode)}
                  onChange={(e) => handleFormChange("receipt_mode", e.target.checked)} />
                <span>
                  Receive goods after inspection
                  <span className="block text-xs text-gray-500">
                    Posting adds no stock. Good, damaged and expired quantities are received later; Credit Only
                    quantities never enter stock. Moving-average products only, no batch or serial lines.
                  </span>
                </span>
              </label>
            )}

            <ProductTable
              key={tableResetKey}
              type="sales_return"
              inventoryUnitMode="return"
              taxMode={formState.tax_mode || "exclusive"}
              initialItems={prefillItems ?? undefined}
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
              onTaxableChange={setTaxableTotal}
              onTaxChange={setTaxAmount}
              onTaxRateChange={setTaxRate}
              onTaxComponentsChange={setTaxComponents}
            />

            <ReturnChargesPanel charges={returnCharges} onChange={setReturnCharges} readOnly={historicalReturn.current} />

            {payout && (
              <div className="grid grid-cols-1 gap-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm sm:grid-cols-2">
                <div>
                  <p className="font-medium text-amber-900">Pay back now: {refundText || formatMoney(0)}</p>
                  <p className="text-xs text-amber-800">
                    {!originalRefund ? "Paid back by the refund method chosen below." : refundPlan.short > 0
                      ? `${formatMoney(refundPlan.short)} is not covered by the money left on this bill.`
                      : "Walk-in bill: the money goes back the way the bill was paid."}
                  </p>
                </div>
                <Field label="Reason *">
                  <input
                    aria-label="Reason for refund"
                    value={formState.reason || ""}
                    onChange={(e) => handleFormChange("reason", e.target.value)}
                    placeholder="Why is this refunded?"
                    className={inputCls}
                  />
                </Field>
              </div>
            )}

            <div className="grid grid-cols-12 gap-4 border border-gray-200 rounded-xl p-2 bg-[#ebf2fe]">
              <div className="col-span-7 space-y-3">
                {/* How the customer is repaid. A walk-in (Cash Sale) has no account to credit, so no credit option. */}
                <RefundMethodSection
                  total={grandTotal}
                  hasCustomer={Boolean(formState.customer_id)}
                  canPayBackOriginal={walkInRefund && (formState.refund_tenders || []).length > 0}
                  method={formState.refund_method || "CREDIT_NOTE"}
                  onMethodChange={(m) => handleFormChange("refund_method", m)}
                  legs={formState.payments || []}
                  onLegsChange={(l) => handleFormChange("payments", l)}
                  bankId={formState.refund_bank_id ?? null}
                  onBankIdChange={(id) => handleFormChange("refund_bank_id", id)}
                />
                <PaymentSection
                  key={(formState.payments || []).length > 1 ? "split-refund" : "single-refund"}
                  type={type}
                  saleTotal={grandTotal}
                  paymentMethod={formState.refund_method || "CREDIT_NOTE"}
                  onPaymentMethodChange={(m) => handleFormChange("refund_method", m)}
                  payments={formState.payments || []}
                  onPaymentsChange={(p) => handleFormChange("payments", p)}
                  narration={formState.narration || ""}
                  onNarrationChange={(n) => handleFormChange("narration", n)}
                />
              </div>
              <div className="col-span-5 flex flex-col justify-end">
                <SummaryCard
                  type={type}
                  subTotal={returnSubTotal}
                  taxableAmount={taxableTotal + chargesBack.net}
                  taxAmount={returnTax}
                  taxComponents={addComponents(taxComponents, chargesBack.components)}
                  itemsTotal={itemsTotal + chargesBack.total}
                  taxMode={formState.tax_mode || "exclusive"}
                  country={companyTaxProfile.country}
                  taxRate={sharedRate(taxRate, chargesBack.rates)}
                  discountAmount={discountAmount}
                  onDiscountChange={(_pct, amt) => setDiscountAmount(amt)}
                  adjustmentAmount={adjustmentAmount}
                  onAdjustmentChange={setAdjustmentAmount}
                  onGrandTotalChange={setGrandTotal}
                />
              </div>
            </div>
            <p className="text-sm text-slate-600">
              Invoice-linked return lines keep their original consideration and tax.
              New return header discounts are unavailable because every invoice-backed
              return line must identify its source invoice line.
            </p>

          </div>

          <ActionFooter
            sticky
            totalLabel="Refund Total"
            grandTotal={grandTotal}
            taxAmount={returnTax}
            currency={formState.currency || tenantCurrency || ""}
            primaryLabel="Save Return"
            onTertiary={handleReset}
            onSaveDraft={originalRefund ? undefined : handleSaveDraftClick}
            saveDraftLoading={saving}
            onSecondary={() => { printAfterSaveRef.current = true; handleSaveClick(); }}
            onPrimary={handleSaveClick}
            primaryLoading={saving}
          />

        </div>
      </div>

      {/* Create Sales Return From (source type → customer → single document) */}
      <CreateSalesReturnFromModal
        open={showFromSource}
        onClose={() => setShowFromSource(false)}
        onConfirm={handleLoadFromSource}
      />

      {/* Phase 3E.2 PART 6 -- no-bill return by exact IMEI/serial lookup.
          Creates a standalone, already-posted SalesReturn independent of
          whatever draft is currently open in this page's own form -- on
          success, send the user to the report list where the new return
          (and its Inspection action, PART 7) is visible. */}
      {businessCategory === "HYPERMARKET" && (
        <NoBillReturnModal
          open={showNoBillReturn}
          onClose={() => setShowNoBillReturn(false)}
          refundMethod="CREDIT_NOTE"
          employeeId={formState.employee_id}
          stockLocationId={formState.stock_location_id}
          onCreated={() => navigate("/report/sales-return-report")}
        />
      )}

      <CreateItemDrawer
        open={itemDrawerOpen}
        onClose={() => setItemDrawerOpen(false)}
      />

      <DraftsModal
        open={draftsOpen}
        onClose={() => setDraftsOpen(false)}
        title="Sales Return Drafts"
        docNoLabel="Return No"
        partyLabel="Customer"
        fetchDrafts={() =>
          getSalesReturnDrafts().then((res) =>
            (res.data?.data || []).map((r: any): DraftRow => ({
              id: r.id,
              docNo: r.return_no,
              date: r.return_date || "",
              partyName: r.customer_name || "",
              netAmount: Number(r.grand_total || 0),
              updatedAt: r.updated_at,
            })),
          )
        }
        onLoad={handleLoadDraft}
        onDelete={(id) => deleteDraftSalesReturn(id).then(() => {})}
      />

      <DeleteConfirmPopup
        open={confirmOpen}
        title="Save Sales Return"
        message={payout
          ? `Save Sales Return ${returnNo || ""} and pay back ${refundText}?`
          : `Are you sure you want to save Sales Return ${returnNo || ""}?`}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmedSave}
        successOpen={successOpen}
        successMessage={`✓ Sales Return ${savedReturnNo} created successfully!`}
        successDuration={3000}
        onSuccessClose={() => { setSuccessOpen(false); navigate("/billing/return"); }} />
      {unsavedNavigationWarning}
    </Layout>
  );
}
