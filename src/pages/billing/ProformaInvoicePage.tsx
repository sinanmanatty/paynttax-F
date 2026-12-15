import { useRetryKey } from "../../utils/retryKey";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { useAuthStore } from "../../store/authStore";
import { todayLocalDate } from "../../utils/localDate";

import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import BillingBasicInfoFields from "../../components/Billing/BillingBasicInfoFields";
import BillingField from "../../components/Billing/BillingField";
import { inputCls } from "../../components/Billing/billingStyles";
import { useCustomers } from "../../components/Billing/useCustomers";
import CustomerSelect from "../../components/Billing/CustomerSelect";
import CustomerCreationDrawer from "../../components/Billing/CustomerCreationDrawer";
import { usePriceListResolver } from "../../components/Billing/usePriceListResolver";
import ProductTable, { type InitialItem } from "../../components/Billing/ProductTable";
import PaymentSection from "../../components/Billing/PaymentSection";
import SummaryCard from "../../components/Billing/SummaryCard";
import { withPartyIdentity } from "../../utils/printPartyIdentity";
import { buildSavedDocumentPrintSnapshotWithParty, formPrintExtras } from "../../utils/savedDocumentPrint";
import ActionFooter from "../../components/Billing/ActionFooter";
import TaxModeToggle from "../../components/Billing/TaxModeToggle";
import CreateItemDrawer from "../../components/Billing/CreateItemDrawer";
import DeleteConfirmPopup from "../../components/common/DeleteConfirmPopup";
import DraftsModal, { type DraftRow } from "../../components/common/DraftsModal";
import ProformaHistoryModal from "../../components/POS/ProformaHistoryModal";
import MoreSalesInfoDrawer from "../../components/Billing/MoreSalesInfoDrawer";
import { usePrintModal } from "../../context/PrintModalContext";
import {
  updateFormStateWithSharedMoreInfo,
  useSharedMoreInfoDefaults,
} from "../../components/Billing/sharedMoreInfo";
import { usePersistentBooleanState } from "../../hooks/usePersistentBooleanState";
import { useDocumentUnsavedWarning } from "../../hooks/useDocumentUnsavedWarning";

import {
  createProforma,
  getNextProformaNo,
  getProformaById,
  updateProforma,
  getProformaDrafts,
  deleteDraftProforma,
  type ProformaCreate,
  type ProformaItemCreate,
} from "../../services/billing/proformaInvoiceService";
import type { PurchaseOrderItemCreate } from "../../services/inventory/purchaseOrderService";
import {
  getPrintablePaymentMode,
  resolvePrintBankDetails,
  type PrintBankDetails,
  usePrintableBanks,
} from "../../utils/printBankDetails";
import { createBasePrintSnapshot, getTenantCurrency, usePrintCompanyProfile } from "../../utils/printCompanyProfile";
import { printBranchOf } from "../../utils/printBranch";
import { formatMoney } from "../../utils/currency";
import { paymentSlack } from "../../utils/money";

const Field = BillingField;

// ─── Print data builder ───────────────────────────────────────────────────────

async function buildPrintData(data: {
  proformaNo: string;
  proformaDate: string;
  formState: Record<string, any>;
  items: PurchaseOrderItemCreate[];
  subTotal: number;
  taxAmount: number;
  grandTotal: number;
  paymentMode: string;
  bankDetails: PrintBankDetails | null;
}) {
  const base = await createBasePrintSnapshot({
    documentTitle: "Proforma Invoice",
    invoiceNo: data.proformaNo,
    invoiceDate: data.proformaDate,
    dueDate: data.proformaDate,
    branchId: printBranchOf(data.formState),
  });
  const snapshot = {
    ...base,
    ...formPrintExtras("proforma_invoice", data.formState, base.currencySymbol),
    customerName: data.formState.customer_name || "",
    customerPhone: data.formState.phone || "",
    // See billingPage.tsx buildPrintSnapshot — no real customer-address
    // field exists in this document's payload, was previously the
    // customer's own TRN mislabeled as address.
    customerAddress: "",
    customerTaxId: data.formState.trn_no || "",
    paymentMode: data.paymentMode,
    bankDetails: data.bankDetails,
    salesman: "",
    items: data.items
      .filter((i) => i.product_id && i.product_id !== 0)
      .map((i) => ({
        name: i.product_name,
        description: (i as any).specification || "",
        qty: i.qty,
        price: i.rate,
        tax: i.tax_pct,
        total: i.qty * i.rate,
        components: (i as any).components || [],
      })),
    subtotal: data.subTotal,
    taxAmount: data.taxAmount,
    discount: 0,
    total: data.grandTotal,
    amountInWords: "",
    terms: "Proforma Invoice – Not a tax invoice",
  };
  return withPartyIdentity(snapshot, "customer", Number(data.formState.customer_id) || null);
}

// ─── Proforma Customer Form ───────────────────────────────────────────────────

function ProformaForm({
  formState,
  onFormChange,
  advancedOpen,
}: {
  formState: Record<string, any>;
  onFormChange: (key: string, value: any) => void;
  advancedOpen: boolean;
}) {
  const { customers, reloadCustomers } = useCustomers();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const h = (key: string, val: any) => onFormChange(key, val);

  const handleCustomerChange = (id: string) => {
    const found = customers.find((c) => String(c.id) === id);
    h("customer_id", id);
    h("customer_name", found?.name || "");
    h("trn_no", found?.trn || "");
    h("phone", found?.phone || "");
    h("email", found?.email || "");
  };

  if (!advancedOpen) return null;

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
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
            allowCashSale={false}
            customers={customers}
            value={formState.customer_id || ""}
            displayValue={formState.customer_name || ""}
            onChange={(c) => handleCustomerChange(String(c.id))}
            onClear={() => {
              h("customer_id", "");
              h("customer_name", "");
              h("trn_no", "");
              h("phone", "");
              h("email", "");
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
      </div>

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

export default function ProformaInvoicePage() {
  const navigate = useNavigate();
  const type = "proforma_invoice";
  const currentUserId = useAuthStore((s) => s.userId);
  const { openPrintForm } = usePrintModal();
  const banks = usePrintableBanks();
  // Live tenant company country -- drives India (GST)/UAE (VAT)/
  // generic Tax terminology on the totals summary (see SummaryCard
  // `country` prop below). New-document form, so the CURRENT company
  // profile is correct here (no historical-invariance concern).
  const companyTaxProfile = usePrintCompanyProfile();

  const [proformaNo, setProformaNo] = useState("");
  const [proformaDate, setProformaDate] = useState(
    todayLocalDate(),
  );
  const [formState, setFormState] = useState<Record<string, any>>({});
  useSharedMoreInfoDefaults(setFormState);
  const listPriceResolver = usePriceListResolver(formState.customer_id, proformaDate);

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
  const sendWithRetryKey = useRetryKey();
  const [moreInfoOpen, setMoreInfoOpen] = useState(false);
  const [itemDrawerOpen, setItemDrawerOpen] = useState(false);
  const [basicOpen, setBasicOpen] = usePersistentBooleanState(
    "paynttax.proforma.header.basicOpen",
    true,
  );
  const [advancedOpen, setAdvancedOpen] = usePersistentBooleanState(
    "paynttax.proforma.header.advancedOpen",
    true,
  );

  // ── Totals ───────────────────────────────────────────────────────────────
  const [subTotal, setSubTotal] = useState(0);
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

  const [prefillItems, setPrefillItems] = useState<InitialItem[] | null>(null);
  // Forces ProductTable to remount (clearing its internally-owned
  // `rows` state) after a save/reset -- ProductTable's initialItems
  // seed effect only ever SEEDS rows, it never clears them when
  // initialItems goes back to null/empty. Same pattern as the
  // working Sales Invoice page (billingPage.tsx tableResetKey).
  const [tableResetKey, setTableResetKey] = useState(0);
  const [paymentLoadKey, setPaymentLoadKey] = useState(0);
  const [draftsOpen, setDraftsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [editingProformaId, setEditingProformaId] = useState<number | null>(null);

  // ── Popups ───────────────────────────────────────────────────────────────
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [successOpen, setSuccessOpen] = useState(false);
  const [savedProformaNo, setSavedProformaNo] = useState("");

  const getItemsRef = useRef<(() => PurchaseOrderItemCreate[]) | null>(null);
  // Use ref so handleConfirmedSave closure always reads current value
  const printAfterSaveRef = useRef(false);
  const saveInFlightRef = useRef(false); // synchronous double-click guard
  const unsavedNavigationWarning = useDocumentUnsavedWarning({
    formState,
    pageName: "Proforma Invoice",
    totals: [subTotal, taxAmount, itemsTotal, grandTotal, discountAmount, adjustmentAmount],
  });

  const loadNextNo = () => {
    getNextProformaNo()
      .then((res) => setProformaNo(res.data?.data?.proforma_no ?? "PRO-0001"))
      .catch(() => {});
  };

  useEffect(() => {
    loadNextNo();
  }, []);

  const handleFormChange = (key: string, value: any) =>
    updateFormStateWithSharedMoreInfo(setFormState, key, value);

  // Reusable loader — used by "Load Draft". Single code path so a loaded
  // draft is edited in place, never duplicated. Existing lifecycle
  // (draft/sent/advance_pending/converted) is untouched by this.
  const loadProformaById = (proformaId: number) => {
    setEditingProformaId(proformaId);
    getProformaById(proformaId)
      .then((res) => {
        const loaded = res.data?.data ?? res.data;
        setProformaNo(loaded.proforma_no || "");
        setProformaDate(String(loaded.proforma_date || "").split("T")[0] || todayLocalDate());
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
          currency: loaded.currency || tenantCurrencyRef.current || undefined,
          tax_mode: loaded.tax_mode || "exclusive",
          narration: loaded.narration || "",
          series: loaded.series || "",
          pricelist: loaded.pricelist || "",
          payment_method: loaded.payment_method || "",
          advance_amount: loaded.advance_amount || 0,
        }));
        setPrefillItems(
          (loaded.items || []).map((item: any) => ({
            product_id: item.product_id,
            product_name: item.product_name,
            product_code: item.product_code,
            specification: item.specification,
            qty: Number(item.qty || 0),
            unit: item.unit || "Nos",
            rate: Number(item.rate || 0),
            discount_pct: Number(item.discount_pct || 0),
            tax_pct: Number(item.tax_pct || 0),
            tax_id: item.tax_id ?? null,
          })),
        );
        setDiscountAmount(Number(loaded.discount_amount || 0));
        setAdjustmentAmount(Number(loaded.adjustment_amount || 0));
        toast.success(`Loaded ${loaded.proforma_no || "Proforma Invoice"}`);
      })
      .catch(() => toast.error("Failed to load Proforma Invoice"));
  };

  const handleLoadDraft = (proformaId: number) => {
    setDraftsOpen(false);
    loadProformaById(proformaId);
  };

  const currentItems = () =>
    (getItemsRef.current ? getItemsRef.current() : []).filter(
      (i) => i.product_id && i.product_id !== 0,
    );

  const validate = () => {
    if (!formState.customer_id) {
      toast.error("Please select a Customer");
      return false;
    }
    if (currentItems().length === 0) {
      toast.error("Please add at least one item");
      return false;
    }
    const advance = Number(formState.advance_amount || 0);
    if (advance > grandTotal) {
      toast.error(
        `Advance Amount (${formatMoney(advance)}) cannot exceed Grand Total (${formatMoney(grandTotal)})`,
      );
      return false;
    }
    const splits = formState.payments || [];
    if (splits.length > 0) {
      const paid = splits.reduce((s: number, p: any) => s + p.amount, 0);
      if (Math.abs(paid - grandTotal) > paymentSlack()) {
        toast.error(`Split payments (${formatMoney(paid)}) must equal Grand Total (${formatMoney(grandTotal)})`);
        return false;
      }
    }
    return true;
  };

  const handleSaveClick = () => {
    if (!validate()) return;
    printAfterSaveRef.current = false;
    setConfirmOpen(true);
  };

  const handleSaveAndPrint = () => {
    if (!validate()) return;
    printAfterSaveRef.current = true;
    setConfirmOpen(true);
  };

  /** Print current form data without saving */
  const handleHeaderPrint = async () => {
    const items = currentItems();
    const paymentMode = getPrintablePaymentMode(formState, "CASH");
    openPrintForm(
      "proforma_invoice",
      await buildPrintData({
        proformaNo,
        proformaDate,
        formState,
        items,
        subTotal,
        taxAmount,
        grandTotal,
        paymentMode,
        bankDetails: resolvePrintBankDetails(banks, paymentMode),
      }),
    );
  };

  const buildPayload = (): ProformaCreate => {
    const validItems = currentItems();
    const splits: { id: number; mode: string; amount: number }[] =
      formState.payments || [];

    return {
      customer_id: Number(formState.customer_id),
      customer_name: formState.customer_name || undefined,
      trn_no: formState.trn_no || undefined,
      phone: formState.phone || undefined,
      email: formState.email || undefined,
      employee_id: formState.employee_id ? Number(formState.employee_id) : undefined,
      branch_id: formState.branch_id ? Number(formState.branch_id) : undefined,
      branch_name: formState.branch_name || undefined,
      stock_location_id: formState.stock_location_id ? Number(formState.stock_location_id) : undefined,
      currency: formState.currency || tenantCurrencyRef.current || undefined,
      tax_mode: formState.tax_mode || "exclusive",
      payment_method:
        splits.length > 1 ? "MULTIPLE"
          : splits.length === 1 ? splits[0].mode
            : (formState.payment_method || "CASH"),
      advance_amount: formState.advance_amount ? Number(formState.advance_amount) : 0,
      discount_amount: discountAmount,
      adjustment_amount: adjustmentAmount,
      proforma_date: proformaDate,
      series: formState.series || undefined,
      user_id: currentUserId ?? undefined,
      pricelist: formState.pricelist || undefined,
      narration: formState.narration || undefined,
      items: validItems.map((i): ProformaItemCreate => ({
        product_id: i.product_id,
        product_name: i.product_name,
        product_code: i.product_code,
        specification: (i as any).specification || undefined,
        qty: i.qty,
        unit: i.unit,
        rate: i.rate,
        discount_pct: i.discount_pct,
        tax_pct: i.tax_pct,
        tax_id: i.tax_id ?? null,
      })),
    };
  };

  // isDraft=true  -> Save Draft: status stays "draft" (already the existing
  //                  creation-time default — no new lifecycle value used).
  // isDraft=false -> Save (Final): calls the exact same create/update path
  //                  the page always has, with no status override — the
  //                  existing Proforma workflow (draft/sent/advance_pending/
  //                  converted) decides what happens next, unchanged.
  const performSave = async (isDraft: boolean, shouldPrint: boolean) => {
    if (saveInFlightRef.current) return;
    saveInFlightRef.current = true;
    setSaving(true);

    // Capture print data before clearing state
    const paymentMode = getPrintablePaymentMode(formState, "CASH");
    const printSnapshot = shouldPrint
      ? await buildPrintData({
          proformaNo,
          proformaDate,
          formState,
          items: currentItems(),
          subTotal,
          taxAmount,
          grandTotal,
          paymentMode,
          bankDetails: resolvePrintBankDetails(banks, paymentMode),
        })
      : null;

    try {
      const payload = buildPayload();
      const res = editingProformaId
        ? await updateProforma(editingProformaId, isDraft ? { ...payload, status: "draft" } : payload)
        : await sendWithRetryKey(payload, createProforma);
      // Prefer API response data for print (has server-assigned proforma_no)
      const savedData = res?.data?.data;
      const savedNo: string = savedData?.proforma_no || proformaNo;

      if (isDraft) {
        toast.success(`Draft ${savedNo} saved`);
      } else if (shouldPrint) {
        printAfterSaveRef.current = false;
        // Print the saved record through the saved-document builder. The raw
        // API response must not be spread over the print data: its item lines
        // (product_name/rate) would replace the template-shaped lines.
        openPrintForm(
          "proforma_invoice",
          savedData?.items?.length && printSnapshot
            ? {
                ...(await buildSavedDocumentPrintSnapshotWithParty("proforma_invoice", savedData, printSnapshot)),
                paymentMode: savedData.payment_method || printSnapshot.paymentMode,
                bankDetails: printSnapshot.bankDetails ?? null,
              }
            : printSnapshot && { ...printSnapshot, invoiceNo: savedNo },
        );
      } else {
        setSavedProformaNo(savedNo);
        setSuccessOpen(true);
      }

      // Reset form after capturing print data
      setFormState({});
      setPrefillItems(null);
      setTableResetKey((k) => k + 1);
      setEditingProformaId(null);
      setProformaDate(todayLocalDate());
      setSubTotal(0);
      setTaxAmount(0);
      setItemsTotal(0);
      setGrandTotal(0);
      setDiscountAmount(0);
      setAdjustmentAmount(0);
      loadNextNo();
    } catch (err: any) {
      printAfterSaveRef.current = false;
      toast.error(err?.response?.data?.detail || "Failed to save Proforma Invoice");
    } finally {
      saveInFlightRef.current = false;
      setSaving(false);
    }
  };

  const handleConfirmedSave = async () => {
    setConfirmOpen(false);
    await performSave(false, printAfterSaveRef.current);
  };

  const handleSaveDraftClick = () => {
    if (!formState.customer_id) {
      toast.error("Please select a Customer");
      return;
    }
    if (currentItems().length === 0) {
      toast.error("Please add at least one item");
      return;
    }
    performSave(true, false);
  };

  const handleReset = () => {
    setFormState({});
    setPrefillItems(null);
    setTableResetKey((k) => k + 1);
    setPaymentLoadKey((k) => k + 1);
    setEditingProformaId(null);
    setSubTotal(0);
    setTaxableTotal(0);
    setTaxAmount(0);
    setTaxComponents([]);
    setItemsTotal(0);
    setGrandTotal(0);
    setDiscountAmount(0);
    setAdjustmentAmount(0);
  };

  return (
    <Layout>
      <div className="space-y-2">
        <Breadcrumb type="proforma_invoice" />
        <ModuleTabs type="billing" />

        <div className="bg-white rounded-xl shadow">
          <BillingHeaderCard
            type="proforma_invoice"
            basicOpen={basicOpen}
            advancedOpen={advancedOpen}
            onBasicOpenChange={setBasicOpen}
            onAdvancedOpenChange={setAdvancedOpen}
            onPrintClick={handleHeaderPrint}
            onAction={(action) => {
              if (action === "more_info") setMoreInfoOpen(true);
              if (action === "settings") navigate("/settings");
              if (action === "drafts") setDraftsOpen(true);
              if (action === "history") setHistoryOpen(true);
            }}
            showDropdownControls
            basicInfo={
              <BillingBasicInfoFields
                docLabel="Proforma No"
                docNo={proformaNo}
                dateLabel="Proforma Date"
                dateValue={proformaDate}
                onDateChange={setProformaDate}
                formState={formState}
                onFormChange={handleFormChange}
              />
            }
          />

          <MoreSalesInfoDrawer
            open={moreInfoOpen}
            onClose={() => setMoreInfoOpen(false)}
            title="More Proforma Info"
            variant="proforma_invoice"
            date={proformaDate}
            onDateChange={setProformaDate}
            formState={formState}
            onFormChange={handleFormChange}
          />

          <div className="space-y-4 p-3 pb-40 sm:p-4 sm:pb-24">
            <ProformaForm
              formState={formState}
              onFormChange={handleFormChange}
              advancedOpen={advancedOpen}
            />

            <ProductTable
              key={tableResetKey}
              type={type}
              taxMode={formState.tax_mode || "exclusive"}
              initialItems={prefillItems ?? undefined}
              resolveListPrice={listPriceResolver}
              onCreateItemClick={() => setItemDrawerOpen(true)}
              toolbarRight={
                <TaxModeToggle
                  value={formState.tax_mode}
                  onChange={(mode) => handleFormChange("tax_mode", mode)}
                />
              }
              onGetItems={(fn) => {
                getItemsRef.current = fn;
              }}
              onTotalChange={setItemsTotal}
              onSubTotalChange={setSubTotal}
              onTaxableChange={setTaxableTotal}
              onTaxChange={setTaxAmount}
              onTaxComponentsChange={setTaxComponents}
              onTaxRateChange={setTaxRate}
            />

            <div className="grid grid-cols-12 gap-4 border border-gray-200 rounded-xl p-2 bg-[#ebf2fe]">
              <div className="col-span-7 space-y-3">
                <PaymentSection
                  type={type}
                  loadKey={paymentLoadKey}
                  saleTotal={grandTotal}
                  paymentMethod={formState.payment_method || "CASH"}
                  onPaymentMethodChange={(m) => handleFormChange("payment_method", m)}
                  payments={formState.payments || []}
                  onPaymentsChange={(p) => handleFormChange("payments", p)}
                  narration={formState.narration || ""}
                  onNarrationChange={(n) => handleFormChange("narration", n)}
                />
              </div>

              <div className="col-span-5 flex flex-col justify-end">
                <SummaryCard
                  type={type}
                  subTotal={subTotal}
                  taxableAmount={taxableTotal}
                  taxAmount={taxAmount}
                  taxComponents={taxComponents}
                  itemsTotal={itemsTotal}
                  taxMode={formState.tax_mode || "exclusive"}
                  country={companyTaxProfile.country}
                  taxRate={taxRate}
                  discountAmount={discountAmount}
                  onDiscountChange={(_pct, amt) => setDiscountAmount(amt)}
                  adjustmentAmount={adjustmentAmount}
                  onAdjustmentChange={setAdjustmentAmount}
                  onGrandTotalChange={setGrandTotal}
                />
              </div>
            </div>
          </div>

          <ActionFooter
            sticky
            grandTotal={grandTotal}
            taxAmount={taxAmount}
            currency={formState.currency || tenantCurrency || ""}
            onTertiary={handleReset}
            onSecondary={handleSaveAndPrint}
            onPrimary={handleSaveClick}
            primaryLoading={saving}
            onSaveDraft={handleSaveDraftClick}
            saveDraftLoading={saving}
          />
        </div>
      </div>

      <DeleteConfirmPopup
        open={confirmOpen}
        title="Save Proforma Invoice"
        message={`Are you sure you want to save Proforma Invoice ${proformaNo || ""}?`}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmedSave}
        successOpen={successOpen}
        successMessage={`✓ Proforma Invoice ${savedProformaNo} created successfully!`}
        successDuration={3000}
        onSuccessClose={() => {
          setSuccessOpen(false);
          navigate("/billing/proforma");
        }}
      />

      <CreateItemDrawer
        open={itemDrawerOpen}
        onClose={() => setItemDrawerOpen(false)}
      />

      <ProformaHistoryModal open={historyOpen} onClose={() => setHistoryOpen(false)} />

      <DraftsModal
        open={draftsOpen}
        onClose={() => setDraftsOpen(false)}
        title="Proforma Invoice Drafts"
        docNoLabel="Proforma No"
        partyLabel="Customer"
        fetchDrafts={() =>
          getProformaDrafts().then((res) =>
            (res.data?.data ?? res.data ?? []).map(
              (p: any): DraftRow => ({
                id: p.id,
                docNo: p.proforma_no,
                date: p.proforma_date,
                partyName: p.customer_name,
                netAmount: p.grand_total,
                updatedAt: p.updated_at,
              }),
            ),
          )
        }
        onLoad={handleLoadDraft}
        onDelete={(id) => deleteDraftProforma(id).then(() => {})}
      />
      {unsavedNavigationWarning}
    </Layout>
  );
}
