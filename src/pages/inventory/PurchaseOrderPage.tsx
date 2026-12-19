import { useRetryKey } from "../../utils/retryKey";
import { useEffect, useRef, useState } from "react";
import { withPartyIdentity } from "../../utils/printPartyIdentity";
import { useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { ChevronDown, ChevronUp, Printer } from "lucide-react";

import Layout from "../../components/layout/Layout";
import { useUIStore } from "../../store/uiStore";
import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";
import ProductTable from "../../components/Billing/ProductTable";
import { usePriceListResolver } from "../../components/Billing/usePriceListResolver";
import PaymentSection from "../../components/Billing/PaymentSection";
import SummaryCard from "../../components/Billing/SummaryCard";
import { formPrintExtras } from "../../utils/savedDocumentPrint";
import DeleteConfirmPopup from "../../components/common/DeleteConfirmPopup";
import BillingField from "../../components/Billing/BillingField";
import TaxModeToggle from "../../components/Billing/TaxModeToggle";
import { inputCls } from "../../components/Billing/billingStyles";
import SupplierSearchInput from "../../components/common/SupplierSearchInput";
import { useSupplierLedgerBalance } from "../../components/common/useSupplierLedgerBalance";
import MoreSalesInfoDrawer from "../../components/Billing/MoreSalesInfoDrawer";
import { todayLocalDate } from "../../utils/localDate";

import {
  createPurchaseOrder,
  getPurchaseOrderById,
  getNextOrderNo,
  updatePurchaseOrder,
  type PurchaseOrderCreate,
  type PurchaseOrderItemCreate,
} from "../../services/inventory/purchaseOrderService";
import {
  updateFormStateWithSharedMoreInfo,
  useSharedMoreInfoDefaults,
} from "../../components/Billing/sharedMoreInfo";
import { usePersistentBooleanState } from "../../hooks/usePersistentBooleanState";
import { useDocumentUnsavedWarning } from "../../hooks/useDocumentUnsavedWarning";
import { usePrintModal } from "../../context/PrintModalContext";
import {
  getPrintablePaymentMode,
  resolvePrintBankDetails,
  usePrintableBanks,
} from "../../utils/printBankDetails";
import { createBasePrintSnapshot, getTenantCurrency, usePrintCompanyProfile } from "../../utils/printCompanyProfile";
import { printBranchOf } from "../../utils/printBranch";
import { ADMIN_BRANCH_VIEW_ONLY_HINT, useAdminBranchViewOnly } from "../../store/useAdminBranchViewOnly";
import { currencyCode, formatMoney } from "../../utils/currency";
import { paymentSlack } from "../../utils/money";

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

interface POFormProps {
  formState: Record<string, any>;
  onFormChange: (key: string, value: any) => void;
  onMoreInfo: () => void;
  onPrint?: () => void;
}

function PurchaseOrderForm({
  formState,
  onFormChange,
  onMoreInfo,
  onPrint,
  supplierBalance,
  tenantCurrency,
}: POFormProps & { supplierBalance?: any; tenantCurrency?: string }) {
  const [basicOpen, setBasicOpen] = usePersistentBooleanState(
    "paynttax.purchaseOrder.header.basicOpen",
    true,
  );
  const [advancedOpen, setAdvancedOpen] = usePersistentBooleanState(
    "paynttax.purchaseOrder.header.advancedOpen",
    true,
  );

  const h = (key: string, val: any) => onFormChange(key, val);

  return (
    <>
      <div className="bg-white">
        <div className="flex flex-wrap items-start justify-between gap-4 px-4 py-3">
          <div>
            <h2 className="text-lg font-semibold text-[#102c57]">Purchase Order</h2>
          </div>

          <div className="flex w-[760px] max-w-full flex-col items-end gap-2">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setAdvancedOpen((open) => !open)}
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0146AD] text-white shadow-sm transition-colors hover:bg-[#003f98]"
                title={advancedOpen ? "Hide advanced info" : "Show advanced info"}
              >
                {advancedOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
              </button>
              <button
                type="button"
                onClick={() => setBasicOpen((open) => !open)}
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0146AD] text-white shadow-sm transition-colors hover:bg-[#003f98]"
                title={basicOpen ? "Hide basic info" : "Show basic info"}
              >
                {basicOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
              </button>
            </div>

            {basicOpen && (
              <>
                <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2">
                  <InfoCell label="Order No">
                    <span>{formState.order_no || "-"}</span>
                  </InfoCell>
                  <InfoCell label="Order Date">
                    <input
                      type="date"
                      value={formState.order_date || ""}
                      onChange={(event) => h("order_date", event.target.value)}
                      className="h-7 w-full bg-transparent text-sm outline-none"
                    />
                  </InfoCell>
                  <InfoCell label="Employee">
                    <input
                      readOnly
                      value={formState.employee_name || "Default"}
                      className="h-7 w-full cursor-default bg-transparent text-sm text-slate-400 outline-none"
                    />
                  </InfoCell>
                  <InfoCell label="Stock Location">
                    <input
                      readOnly
                      value={formState.stock_location_name || "—"}
                      className="h-7 w-full cursor-default bg-transparent text-sm text-slate-400 outline-none"
                    />
                  </InfoCell>
                </div>

                <div className="flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    onClick={onMoreInfo}
                    className="h-9 rounded-md bg-[#0146AD] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#003f98]"
                  >
                    More Voucher Info
                  </button>
                  <button
                    type="button"
                    onClick={onPrint}
                    className="flex h-9 w-9 items-center justify-center rounded-md border border-[#0146AD] bg-white text-[#0146AD] transition-colors hover:bg-blue-50"
                    aria-label="Print"
                  >
                    <Printer size={16} />
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        {advancedOpen && (
          <div className="grid grid-cols-1 gap-3 border-t border-gray-200 px-3 pb-4 pt-4 sm:grid-cols-2 sm:px-4 lg:grid-cols-3">
            <div>
              <SupplierSearchInput
                value={formState.supplier_id ? Number(formState.supplier_id) : null}
                balance={supplierBalance}
                currency={tenantCurrency}
                label={formState.supplier_name || ""}
                onChange={(id, supplier) => {
                  h("supplier_id", id);
                  h("supplier_name", supplier.name);
                  h("phone", supplier.phone || "");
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
                onChange={(event) => h("phone", event.target.value)}
                placeholder="Phone Number"
                className={inputCls}
              />
            </BillingField>

            <BillingField label="Delivery Date">
              <input
                type="date"
                value={formState.delivery_date || ""}
                onChange={(event) => h("delivery_date", event.target.value)}
                className={inputCls}
              />
            </BillingField>
          </div>
        )}
      </div>

    </>
  );
}

export default function PurchaseOrderPage() {
  const { collapsed: sidebarCollapsed } = useUIStore();
  const navigate = useNavigate();
  const { state } = useLocation() as { state?: any };
  const type = "purchase_order";
  const { openPrintForm } = usePrintModal();
  const banks = usePrintableBanks();

  const [formState, setFormState] = useState<Record<string, any>>({
    order_date: todayLocalDate(),
  });
  const supplierBalance = useSupplierLedgerBalance(
    Number(formState.supplier_id) > 0 ? Number(formState.supplier_id) : null,
  );
  const poListPriceResolver = usePriceListResolver(undefined, formState.order_date, false, {
    supplierId: formState.supplier_id,
    listType: "purchase",
    branchId: formState.branch_id,
    currency: formState.currency,
  });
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
  useEffect(() => {
    getTenantCurrency().then((currency) => {
      tenantCurrencyRef.current = currency;
      setTenantCurrency(currency);
    });
  }, []);
  const [saving, setSaving] = useState(false);
  const sendWithRetryKey = useRetryKey();
  // Admin looking at another branch: saving is refused by the server, so Save is disabled.
  const branchViewOnly = useAdminBranchViewOnly();
  const saveTitle = branchViewOnly ? ADMIN_BRANCH_VIEW_ONLY_HINT : undefined;
  const [moreInfoOpen, setMoreInfoOpen] = useState(false);

  const [subTotal, setSubTotal] = useState(0);
  const [taxAmount, setTaxAmount] = useState(0);
  // Presentation only (SummaryCard "Taxable Amount" / "GST Amount (18%)" rows), same wiring as Sales Invoice.
  const [taxableTotal, setTaxableTotal] = useState(0);
  const [taxRate, setTaxRate] = useState<number | "multiple" | null>(null);
  const companyTaxProfile = usePrintCompanyProfile();
  const [itemsTotal, setItemsTotal] = useState(0);
  const [grandTotal, setGrandTotal] = useState(0);

  const [discountAmount, setDiscountAmount] = useState(0);
  const [adjustmentAmount, setAdjustmentAmount] = useState(0);
  // A saved Purchase Order from before ACC-06H2B (tax_calc_version null) keeps its legacy calculation on screen --
  // drafts included -- so the numbers shown are the ones the server will save. New orders use the
  // header-discount-before-VAT rule (version 2).
  const [legacyTaxPolicy, setLegacyTaxPolicy] = useState(false);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [successOpen, setSuccessOpen] = useState(false);
  const [savedOrderNo, setSavedOrderNo] = useState("");
  const [prefillItems, setPrefillItems] = useState<any[] | null>(null);
  const [productTableResetKey, setProductTableResetKey] = useState(0);
  const [paymentLoadKey, setPaymentLoadKey] = useState(0);

  const getItemsRef = useRef<(() => PurchaseOrderItemCreate[]) | null>(null);
  // `saving` state is async: a fast double click could enter the save twice before it renders.
  const saveInFlightRef = useRef(false);
  const unsavedNavigationWarning = useDocumentUnsavedWarning({
    formState,
    pageName: "Purchase Order",
    prefillItems,
    defaultValues: { order_date: todayLocalDate() },
    totals: [subTotal, taxAmount, itemsTotal, grandTotal, discountAmount, adjustmentAmount],
  });

  const loadNextOrderNo = () => {
    getNextOrderNo()
      .then((res) => {
        const order_no = res.data?.data?.order_no ?? "PO-0001";
        setFormState((prev) => ({ ...prev, order_no }));
      })
      .catch(() => {});
  };

  useEffect(() => {
    const editOrderId = state?.purchaseOrderId || state?.orderId;
    if (!editOrderId) {
      loadNextOrderNo();
      return;
    }

    getPurchaseOrderById(Number(editOrderId))
      .then((res) => {
        const loaded = res.data?.data;
        if (!loaded) return;
        setFormState((prev) => ({
          ...prev,
          ...loaded,
          order_date: loaded.order_date?.slice?.(0, 10) || prev.order_date,
          delivery_date: loaded.delivery_date?.slice?.(0, 10) || "",
        }));
        setPrefillItems(loaded.items || []);
        // Restore the order's own header discount / adjustment so the edit screen totals what the server will save.
        setDiscountAmount(Number(loaded.discount_amount || 0));
        setAdjustmentAmount(Number(loaded.adjustment_amount || 0));
        setLegacyTaxPolicy(loaded.tax_calc_version == null);
      })
      .catch(() => toast.error("Failed to load Purchase Order"));
  }, [state?.purchaseOrderId, state?.orderId]);

  const handleFormChange = (key: string, value: any) =>
    updateFormStateWithSharedMoreInfo(setFormState, key, value);

  // Shared validation used by Save and Save & Print.
  // supplier_id === 0 is the "Cash Purchase" sentinel (see
  // SupplierSearchInput.tsx) and must be treated as a valid selection —
  // a falsy check (`!formState.supplier_id`) incorrectly rejects it since
  // !0 === true. Same explicit-selected-value pattern as
  // PurchasePage.tsx's isPartySelected().
  const isSupplierSelected =
    formState.supplier_id !== undefined &&
    formState.supplier_id !== null &&
    formState.supplier_id !== "";

  const validatePurchaseOrder = () => {
    if (!isSupplierSelected) {
      toast.error("Please select a Supplier");
      return false;
    }

    const items = getItemsRef.current ? getItemsRef.current() : [];
    const filledItems = items.filter((item) => item.product_id && item.product_id !== 0);
    if (filledItems.length === 0) {
      toast.error("Please add at least one item");
      return false;
    }
    const badQty = filledItems.find((item) => !(Number(item.qty) > 0));
    if (badQty) {
      toast.error(`${badQty.product_name || "Item"}: quantity must be greater than 0`);
      return false;
    }

    const splits = formState.payments || [];
    if (splits.length > 0) {
      const paid = splits.reduce((sum: number, payment: any) => sum + payment.amount, 0);
      if (Math.abs(paid - grandTotal) > paymentSlack()) {
        toast.error(`Split payments (${formatMoney(paid)}) must equal Grand Total (${formatMoney(grandTotal)})`);
        return false;
      }
    }

    return true;
  };

  const handleSaveClick = () => {
    if (validatePurchaseOrder()) setConfirmOpen(true);
  };

  // Build the invoice-shaped snapshot for the shared print pipeline.
  const buildPrintSnapshotBase = async () => {
    const items = (getItemsRef.current ? getItemsRef.current() : []).filter(
      (item) => item.product_id && item.product_id !== 0,
    );
    const paymentMode = getPrintablePaymentMode(formState, "CREDIT");
    const base = await createBasePrintSnapshot({
      documentTitle: "Purchase Order",
      invoiceNo: formState.order_no || "PO",
      invoiceDate: formState.order_date,
      dueDate: formState.delivery_date || formState.order_date,
      branchId: printBranchOf(formState),
    });
    return {
      ...base,
      ...formPrintExtras("purchase_order", formState, base.currencySymbol),
      // Party slot here is the supplier, not a customer — template prop is
      // still "customerName"/"customerAddress" because the invoice-shaped
      // print pipeline is shared across both sales and purchase documents
      // (see invoiceTemplateTypes.ts, one party-name slot regardless of
      // direction). Do not swap in customer-side fields here.
      customerName: formState.supplier_name || "",
      partyLabel: "Supplier" as const,
      customerPhone: formState.phone || "",
      // No real supplier-address field exists in this form's payload —
      // was previously the supplier's registration number mislabeled as
      // address, same bug as the sales-side pages' trn_no swap.
      customerAddress: "",
      paymentMode,
      bankDetails: resolvePrintBankDetails(banks, paymentMode),
      salesman: formState.employee_name || "",
      items: items.map((item) => ({
        name: item.product_name || item.product_code || "",
        description: item.specification || "",
        qty: item.qty,
        price: item.rate,
        tax: item.tax_pct || 0,
        total: item.qty * item.rate,
        components: item.components || undefined,
      })),
      subtotal: subTotal,
      taxAmount,
      discount: discountAmount,
      total: grandTotal,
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

  const handleSaveAndPrint = async () => {
    if (!validatePurchaseOrder()) return;
    if (saveInFlightRef.current) return;
    // Snapshot BEFORE save — handleConfirmedSave resets the form on success.
    const snapshot = await buildPrintSnapshot();
    const savedOrderNo = await handleConfirmedSave();
    // Print only a saved order, with the server-confirmed number (not the client preview).
    if (!savedOrderNo) return;
    openPrintForm("purchase_order", {
      ...snapshot,
      invoiceNo: savedOrderNo,
    });
  };

  const handleConfirmedSave = async (): Promise<string | null> => {
    setConfirmOpen(false);
    if (saveInFlightRef.current) return null;
    saveInFlightRef.current = true;
    setSaving(true);

    const items = getItemsRef.current ? getItemsRef.current() : [];
    const validItems = items.filter((item) => item.product_id && item.product_id !== 0);

    try {
      const payload: PurchaseOrderCreate = {
        supplier_id: Number(formState.supplier_id),
        order_date: formState.order_date,
        delivery_date: formState.delivery_date || undefined,
        employee_id: formState.employee_id ? Number(formState.employee_id) : undefined,
        stock_location_id: formState.stock_location_id ? Number(formState.stock_location_id) : undefined,
        currency: formState.currency || tenantCurrencyRef.current || undefined,
        tax_mode: formState.tax_mode || "exclusive",
        discount_amount: discountAmount,
        adjustment_amount: adjustmentAmount,
        comment: formState.comment || undefined,
        narration: formState.narration || undefined,
        items: validItems,
      };

      const editOrderId = state?.purchaseOrderId || state?.orderId;
      // The backend assigns the authoritative order_no — capture it from the
      // response so the success popup and Save & Print show the persisted
      // number rather than the page-load preview.
      const res = editOrderId
        ? await updatePurchaseOrder(Number(editOrderId), payload)
        : await sendWithRetryKey(payload, createPurchaseOrder);
      const savedOrderNo = res?.data?.data?.order_no || formState.order_no || "PO";

      setSavedOrderNo(savedOrderNo);
      setSuccessOpen(true);
      setFormState({ order_date: todayLocalDate() });
      setSubTotal(0);
      setTaxAmount(0);
      setItemsTotal(0);
      setGrandTotal(0);
      setDiscountAmount(0);
      setAdjustmentAmount(0);
      setPrefillItems(null);
      setProductTableResetKey((k) => k + 1);
      setPaymentLoadKey((k) => k + 1);
      if (!state?.purchaseOrderId && !state?.orderId) loadNextOrderNo();

      return savedOrderNo;
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Failed to create Purchase Order");
      return null;
    } finally {
      saveInFlightRef.current = false;
      setSaving(false);
    }
  };

  const handleReset = () => {
    setFormState({ order_date: todayLocalDate() });
    setSubTotal(0);
    setTaxAmount(0);
    setItemsTotal(0);
    setGrandTotal(0);
    setDiscountAmount(0);
    setAdjustmentAmount(0);
    setPrefillItems(null);
    setProductTableResetKey((k) => k + 1);
    setPaymentLoadKey((k) => k + 1);
    if (!state?.purchaseOrderId && !state?.orderId) loadNextOrderNo();
  };

  return (
    <Layout>
      <div className="space-y-2">
        <Breadcrumb type="purchase_order" />
        <ModuleTabs type="inventory" />

        <div className="min-w-0 rounded-xl bg-white shadow">
          <PurchaseOrderForm
            formState={formState}
            onFormChange={handleFormChange}
            onMoreInfo={() => setMoreInfoOpen(true)}
            onPrint={async () => openPrintForm("purchase_order", await buildPrintSnapshot())}
            supplierBalance={supplierBalance}
            tenantCurrency={tenantCurrency}
          />

          <div className="space-y-4 p-3 pb-40 sm:p-4 sm:pb-24">
            <ProductTable
              key={productTableResetKey}
              type="purchase_order"
              initialItems={prefillItems ?? undefined}
              resolveListPrice={poListPriceResolver}
              salesStockLocationId={Number(formState.stock_location_id) || undefined}
              salesStockLocationName={formState.stock_location_name || undefined}
              taxMode={formState.tax_mode || "exclusive"}
              headerDiscount={discountAmount}
              headerDiscountBeforeTax={!legacyTaxPolicy}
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
            />

            <div className="grid grid-cols-12 gap-4 rounded-xl border border-gray-200 bg-[#ebf2fe] p-3">
              <div className="col-span-7">
                <PaymentSection
                  type={type}
                  loadKey={paymentLoadKey}
                  saleTotal={grandTotal}
                  paymentMethod={formState.payment_method || "CREDIT"}
                  onPaymentMethodChange={(method) => handleFormChange("payment_method", method)}
                  payments={formState.payments || []}
                  onPaymentsChange={(payments) => handleFormChange("payments", payments)}
                  narration={formState.narration || ""}
                  onNarrationChange={(narration) => handleFormChange("narration", narration)}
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
                  itemsTotal={itemsTotal}
                  taxMode={formState.tax_mode || "exclusive"}
                  discountAmount={discountAmount}
                  onDiscountChange={(_pct, amt) => setDiscountAmount(amt)}
                  adjustmentAmount={adjustmentAmount}
                  onAdjustmentChange={setAdjustmentAmount}
                  onGrandTotalChange={setGrandTotal}
                />
              </div>
            </div>
          </div>

          <div
            className={`fixed inset-x-0 bottom-0 z-20 flex flex-col gap-2 border-t border-gray-200 bg-white pl-3 pr-24 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-md transition-all duration-300 sm:inset-x-2 sm:flex-row sm:items-center sm:justify-between sm:pl-4 sm:pr-28 ${
              sidebarCollapsed ? "md:left-[6.5rem]" : "md:left-[16.5rem]"
            }`}
          >
            <span className="text-sm font-medium text-gray-700">
              Grand Total : {currencyCode()} {formatMoney(grandTotal)}
            </span>
            <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center [&>*:last-child:nth-child(odd)]:col-span-2">
              <button
                onClick={handleReset}
                className="h-10 w-full whitespace-nowrap px-3 sm:h-9 sm:w-auto sm:px-4 rounded-lg bg-gray-700 text-sm text-white transition-colors hover:bg-gray-800"
              >
                Reset
              </button>
              <button
                onClick={handleSaveAndPrint}
                disabled={branchViewOnly}
                title={saveTitle}
                className="h-10 w-full whitespace-nowrap px-3 sm:h-9 sm:w-auto sm:px-4 rounded-lg border border-blue-600 text-sm text-blue-600 transition-colors hover:bg-blue-50 disabled:opacity-60"
              >
                Save &amp; Print
              </button>
              <button
                onClick={handleSaveClick}
                disabled={saving || branchViewOnly}
                title={saveTitle}
                className="h-10 w-full whitespace-nowrap px-3 sm:h-9 sm:w-auto sm:px-4 rounded-lg bg-blue-600 text-sm text-white transition-colors hover:bg-blue-700 disabled:opacity-60"
              >
                {saving ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
        </div>
      </div>

      <MoreSalesInfoDrawer
        open={moreInfoOpen}
        onClose={() => setMoreInfoOpen(false)}
        title="More Purchase Order Info"
        date={formState.order_date || ""}
        onDateChange={(value) => handleFormChange("order_date", value)}
        formState={formState}
        onFormChange={handleFormChange}
        variant="purchase_order"
      />

      <DeleteConfirmPopup
        open={confirmOpen}
        title="Save Purchase Order"
        message={`Are you sure you want to save Purchase Order ${formState.order_no || ""}?`}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmedSave}
        successOpen={successOpen}
        successMessage={`Purchase Order ${savedOrderNo} saved successfully!`}
        successDuration={3000}
        onSuccessClose={() => {
          setSuccessOpen(false);
          navigate("/inventory/purchase-order");
        }}
      />
      {unsavedNavigationWarning}
    </Layout>
  );
}
