import { useCallback, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";

import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import BillingBasicInfoFields from "../../components/Billing/BillingBasicInfoFields";
import BillingField from "../../components/Billing/BillingField";
import CustomerSelect from "../../components/Billing/CustomerSelect";
import CustomerCreationDrawer from "../../components/Billing/CustomerCreationDrawer";
import ProductTable from "../../components/Billing/ProductTable";
import PaymentSection from "../../components/Billing/PaymentSection";
import SummaryCard from "../../components/Billing/SummaryCard";
import ActionFooter from "../../components/Billing/ActionFooter";
import DeleteConfirmPopup from "../../components/common/DeleteConfirmPopup";
import TaxModeToggle from "../../components/Billing/TaxModeToggle";
import CreateItemDrawer from "../../components/Billing/CreateItemDrawer";
import { inputCls, readOnlyCls } from "../../components/Billing/billingStyles";
import MoreSalesInfoDrawer from "../../components/Billing/MoreSalesInfoDrawer";
import { useCustomers, useCustomerLedgerBalance } from "../../components/Billing/useCustomers";
import { todayLocalDate } from "../../utils/localDate";
import { usePrintModal } from "../../context/PrintModalContext";
import { useUnsavedNavigationWarning } from "../../hooks/useUnsavedNavigationWarning";
import { preferenceDefaultKeys } from "../../hooks/useDocumentUnsavedWarning";
import { getTenantCurrency, usePrintCompanyProfile } from "../../utils/printCompanyProfile";
import { getTenantId } from "../../utils/tenant";
import { taxRegistrationLabel, taxRegistrationPlaceholder } from "../../utils/taxLabels";
import { apiErrorMessage } from "../../utils/apiError";
import { usePrintableBanks } from "../../utils/printBankDetails";
import { isServiceInvoiceSaveEnabled } from "../../config/serviceInvoiceFlag";
import {
  createServiceInvoice,
  getNextServiceInvoiceNo,
  getServiceInvoiceById,
  type ServiceInvoiceCreate,
  type ServiceInvoiceOut,
} from "../../services/billing/serviceInvoiceService";
import { buildSavedServiceInvoicePrintSnapshot } from "../../utils/savedServiceInvoicePrint";
import {
  attemptFor,
  buildServiceInvoicePayload,
  serviceInvoiceErrorText,
  validateServiceInvoiceForm,
  type ServiceFormItem,
  type SubmissionAttempt,
} from "./serviceInvoicePayload";
import { formatMoney } from "../../utils/currency";
import { paymentSlack } from "../../utils/money";

// SI-0 containment (2026-10-28) removed the old browser-only save: it wrote
// to one localStorage key shared by every tenant on the browser, with no
// server record, no accounting and no GST. SI-2 saves through the server
// (POST /service-invoice) instead. Anything already in the old browser keys
// ("paynttax.serviceInvoices" / "paynttax.serviceInvoiceCounter") is left
// untouched for possible recovery: this page neither reads, writes nor
// migrates it, and never derives an invoice number from it.
//
// Saving is behind a release switch (config/serviceInvoiceFlag.ts) that is
// off until the migration has been applied and the browser checklist passed.
const SAVE_DISABLED_MESSAGE =
  "Service Invoice saving is temporarily disabled until server-side saving and accounting are available.";
export const NUMBER_LOADING = "Loading...";
export const NUMBER_UNAVAILABLE = "—";

type ServiceLine = ServiceFormItem & { specification?: string };

type ServicePaymentRow = {
  id: number;
  mode: string;
  amount: number;
  bank_id?: number | null;
  uses_existing_ledger_credit?: boolean;
};

// The fields the page reads by name are typed; the index signature keeps the
// generic `h(key, value)` setter and the shared More Info drawer working.
type ServiceFormState = {
  currency?: string;
  tax_mode?: "exclusive" | "inclusive";
  payment_method?: string;
  bank_id?: number | null;
  payments?: ServicePaymentRow[];
  narration?: string;
  customer_id?: number | string;
  customer_name?: string;
  trn_no?: string;
  phone?: string;
  email?: string;
  employee_id?: number | string;
  employee_name?: string;
  [key: string]: unknown;
};

const Field = BillingField;

function hasMeaningfulServiceValue(formState: Record<string, unknown>) {
  return Object.entries(formState).some(([key, value]) => {
    // Currency is no longer user-editable here (see the tenant-currency
    // effect below) -- it always holds the tenant default, so its value
    // alone never indicates an actual user edit.
    if (key === "currency") return false;
    // Employee / stock location are pre-filled from the saved preference.
    if (preferenceDefaultKeys.has(key)) return false;
    if (key === "tax_mode") return value && value !== "exclusive";
    if (key === "payment_method") return value && value !== "CREDIT";
    if (Array.isArray(value)) return value.length > 0;
    if (typeof value === "number") return value !== 0;
    if (typeof value === "string") return value.trim() !== "";
    return Boolean(value);
  });
}

export default function ServiceInvoicePage() {
  const { customers, reloadCustomers } = useCustomers();
  // Live tenant company country (drives GSTIN/TRN/generic tax
  // terminology via utils/taxLabels.ts::getTaxProfile) -- this is a
  // data-entry form for a NEW/in-progress document, so the CURRENT
  // company profile is correct here (no historical-invariance concern
  // -- that only applies to reprinting an already-posted document,
  // see buildPrintSnapshot()).
  const companyTaxProfile = usePrintCompanyProfile();
  const { openPrintForm } = usePrintModal();
  const getItemsRef = useRef<(() => ServiceLine[]) | null>(null);
  const saveEnabled = isServiceInvoiceSaveEnabled();
  const banks = usePrintableBanks();
  // One key per logical save attempt (see serviceInvoicePayload.attemptFor).
  const attemptRef = useRef<SubmissionAttempt | null>(null);
  const inFlightRef = useRef(false);
  const loadGeneration = useRef(0);
  const showingSavedNoRef = useRef(false);

  // Advisory preview of the next server number; the real one is assigned
  // (and locked) by the server on save and shown from its response.
  const [serviceNo, setServiceNo] = useState(NUMBER_LOADING);
  const [lastSaved, setLastSaved] = useState<ServiceInvoiceOut | null>(null);
  const [paymentLoadKey, setPaymentLoadKey] = useState(0);
  const [invoiceDate, setInvoiceDate] = useState(todayLocalDate());
  const [formState, setFormState] = useState<ServiceFormState>({
    currency: "",
    tax_mode: "exclusive",
    payment_method: "CREDIT",
    payments: [],
  });
  const [subTotal, setSubTotal] = useState(0);
  const [taxableTotal, setTaxableTotal] = useState(0);
  const [taxComponents, setTaxComponents] = useState<{ component_name: string; amount: number }[]>([]);
  const [taxAmount, setTaxAmount] = useState(0);
  // Real single tax rate across active taxable rows (from
  // ProductTable.onTaxRateChange) -- "multiple" when 2+ distinct
  // rates apply, null when none/not-yet-known. Feeds SummaryCard's
  // optional "GST 18%"-style suffix; never fabricated.
  const [taxRate, setTaxRate] = useState<number | "multiple" | null>(null);
  const [itemsTotal, setItemsTotal] = useState(0);
  const [grandTotal, setGrandTotal] = useState(0);
  // Forces ProductTable to remount (clearing its internally-owned
  // `rows` state) on reset -- this page never passed `initialItems` at
  // all, so ProductTable's rows had NO reset path whatsoever before
  // this (read-only audit finding). Same pattern as billingPage.tsx.
  const [tableResetKey, setTableResetKey] = useState(0);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [adjustmentAmount, setAdjustmentAmount] = useState(0);
  const [saving, setSaving] = useState(false);
  // Save asks first, like every other sales document: a service invoice posts to the books at once.
  const [confirmOpen, setConfirmOpen] = useState(false);
  const printAfterConfirmRef = useRef(false);
  const [customerDrawerOpen, setCustomerDrawerOpen] = useState(false);
  const [moreInfoOpen, setMoreInfoOpen] = useState(false);
  const [itemDrawerOpen, setItemDrawerOpen] = useState(false);
  const hasUnsavedChanges =
    hasMeaningfulServiceValue(formState) ||
    subTotal !== 0 ||
    taxAmount !== 0 ||
    itemsTotal !== 0 ||
    grandTotal !== 0 ||
    discountAmount !== 0 ||
    adjustmentAmount !== 0;
  const unsavedNavigationWarning = useUnsavedNavigationWarning(
    hasUnsavedChanges,
    "Service Invoice",
  );

  // Service Invoice never had (nor does any other document type in this
  // ERP) a real multi-currency selector -- the "Currency" field below used
  // to be a <Select> with a single hardcoded "INR" option, which forced
  // every tenant to INR without actually offering a choice. Matches every
  // other document page: currency is the tenant's own resolved default,
  // not user-editable here, seeded once when the page loads (or resets).
  useEffect(() => {
    if (formState.currency) return;
    getTenantCurrency().then((currency) => {
      setFormState((prev) => (prev.currency ? prev : { ...prev, currency }));
    });
  }, [formState.currency]);

  const loadNextNo = useCallback(() => {
    const generation = ++loadGeneration.current;
    const requestTenant = getTenantId();
    setServiceNo(NUMBER_LOADING);

    Promise.resolve(getNextServiceInvoiceNo())
      .then((res) => {
        if (generation !== loadGeneration.current) return;
        if (getTenantId() !== requestTenant) return;
        const no = res?.data?.data?.invoice_no;
        setServiceNo(typeof no === "string" && no.trim() ? no.trim() : NUMBER_UNAVAILABLE);
      })
      .catch(() => {
        if (generation !== loadGeneration.current) return;
        if (getTenantId() !== requestTenant) return;
        setServiceNo(NUMBER_UNAVAILABLE);
      });
  }, []);

  const currentTenant = getTenantId();

  useEffect(() => {
    let ignore = false;
    const generation = ++loadGeneration.current;
    const requestTenant = currentTenant;

    Promise.resolve(getNextServiceInvoiceNo())
      .then((res) => {
        if (!ignore && generation === loadGeneration.current && getTenantId() === requestTenant) {
          const no = res?.data?.data?.invoice_no;
          setServiceNo(typeof no === "string" && no.trim() ? no.trim() : NUMBER_UNAVAILABLE);
        }
      })
      .catch(() => {
        if (!ignore && generation === loadGeneration.current && getTenantId() === requestTenant) {
          setServiceNo(NUMBER_UNAVAILABLE);
        }
      });

    return () => {
      ignore = true;
    };
  }, [currentTenant]);

  const h = (key: string, value: unknown) =>
    setFormState((prev) => ({ ...prev, [key]: value }));

  // Same backend-sourced customer closing balance the Sales Invoice shows
  // (GET /customer/{id}.current_ledger_balance). Keyed on the selected
  // customer, so switching, clearing or Reset never shows a stale figure.
  const selectedCustomerId = Number(formState.customer_id || 0) || null;
  const { balance: customerBalance } = useCustomerLedgerBalance(selectedCustomerId);

  const handleCustomerChange = (customer: {
    id?: number | string;
    name?: string;
    trn?: string;
    phone?: string;
    email?: string;
    [key: string]: unknown;
  }) => {
    if (showingSavedNoRef.current) {
      showingSavedNoRef.current = false;
      loadNextNo();
    }
    setFormState((prev) => ({
      ...prev,
      customer_id: customer.id,
      customer_name: customer.name || "",
      trn_no: customer.trn || "",
      phone: customer.phone || "",
      email: customer.email || "",
    }));
  };

  const clearForm = useCallback(() => {
    attemptRef.current = null;
    setInvoiceDate(todayLocalDate());
    setTableResetKey((k) => k + 1);
    setPaymentLoadKey((k) => k + 1);
    setFormState({
      currency: "",
      tax_mode: "exclusive",
      payment_method: "CREDIT",
      payments: [],
    });
    setSubTotal(0);
    setTaxableTotal(0);
    setTaxComponents([]);
    setTaxAmount(0);
    setItemsTotal(0);
    setGrandTotal(0);
    setDiscountAmount(0);
    setAdjustmentAmount(0);
  }, []);

  const resetPage = useCallback(() => {
    // Reset starts a new logical invoice: the old attempt's key is dropped
    // and the next available number is fetched again.
    showingSavedNoRef.current = false;
    clearForm();
    loadNextNo();
  }, [clearForm, loadNextNo]);

  const currentItems = (): ServiceLine[] => (getItemsRef.current ? getItemsRef.current() : []);

  // Print always comes from persisted server data, never from the form.
  const printSaved = async (saved: ServiceInvoiceOut) => {
    openPrintForm("service_invoice", await buildSavedServiceInvoicePrintSnapshot(saved, banks));
  };

  const requestSave = (shouldPrint: boolean) => {
    if (!saveEnabled) {
      toast.error(SAVE_DISABLED_MESSAGE, { id: "service-invoice-save-disabled" });
      return;
    }
    if (inFlightRef.current) return;
    const problem = validateServiceInvoiceForm({
      customerId: formState.customer_id,
      items: currentItems(),
      payments: formState.payments,
      grandTotal,
    });
    if (problem) {
      toast.error(problem);
      return;
    }
    printAfterConfirmRef.current = shouldPrint;
    setConfirmOpen(true);
  };

  const handleConfirmedSave = () => {
    setConfirmOpen(false);
    void persistServiceInvoice(printAfterConfirmRef.current);
  };

  const persistServiceInvoice = async (shouldPrint = false) => {
    if (!saveEnabled) {
      // Never report success or send anything to the server.
      toast.error(SAVE_DISABLED_MESSAGE, { id: "service-invoice-save-disabled" });
      return;
    }
    if (inFlightRef.current) return; // repeated click while a save is running

    const items = currentItems();
    const problem = validateServiceInvoiceForm({
      customerId: formState.customer_id,
      items,
      payments: formState.payments,
      grandTotal,
    });
    if (problem) {
      toast.error(problem);
      return;
    }

    let draft: Omit<ServiceInvoiceCreate, "idempotency_key">;
    try {
      const full = buildServiceInvoicePayload({
        idempotencyKey: "pending",
        formState,
        invoiceDate,
        items,
        discountAmount,
        adjustmentAmount,
      });
      const rest = { ...full } as Partial<ServiceInvoiceCreate>;
      delete rest.idempotency_key;
      draft = rest as Omit<ServiceInvoiceCreate, "idempotency_key">;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Invalid payment details");
      return;
    }

    inFlightRef.current = true;
    setSaving(true);
    let saved: ServiceInvoiceOut | null = null;
    try {
      const attempt = attemptFor(attemptRef.current, draft, () => crypto.randomUUID());
      attemptRef.current = attempt;
      const response = await createServiceInvoice({ ...draft, idempotency_key: attempt.key });
      const body = response.data?.data as ServiceInvoiceOut | undefined;
      // Success is shown only for a confirmed, numbered, posted invoice.
      if (!body?.id || !body.invoice_no || !["posted", "paid"].includes(body.status)) {
        throw new Error("The server response did not confirm a posted Service Invoice.");
      }
      saved = body;
    } catch (error: unknown) {
      // The attempt (and its key) is kept: retrying the same details cannot
      // create a second invoice.
      const hasResponse = Boolean((error as { response?: unknown })?.response);
      if (!hasResponse) {
        toast.error(
          "Could not confirm the save (no response from the server). Nothing was printed. " +
            "Retry with the same details - it will not create a duplicate - or check Service Report.",
          { duration: 9000 },
        );
      } else {
        toast.error(serviceInvoiceErrorText(apiErrorMessage(error, "Failed to save service invoice")), {
          duration: 9000,
        });
      }
      inFlightRef.current = false;
      setSaving(false);
      return;
    }

    attemptRef.current = null;
    setLastSaved(saved);
    toast.success(`Service invoice ${saved.invoice_no} saved`);
    if (Math.abs(Number(saved.grand_total) - grandTotal) > paymentSlack()) {
      toast(
        `Saved total ${formatMoney(Number(saved.grand_total))} differs from the on-screen total ` +
          `${formatMoney(grandTotal)}. The saved (server) amounts are authoritative.`,
        { duration: 9000 },
      );
    }
    clearForm();
    setServiceNo(saved.invoice_no ?? NUMBER_UNAVAILABLE);   // confirmed non-null above
    showingSavedNoRef.current = true;
    try {
      if (shouldPrint) await printSaved(saved);
    } catch {
      toast.error(`Invoice ${saved.invoice_no} is saved, but printing failed. Use Print to try again.`);
    } finally {
      inFlightRef.current = false;
      setSaving(false);
    }
  };

  // Header Print: reprint the invoice just saved on this page, re-read from
  // the server. Past invoices are reprinted from Service Report.
  const handleHeaderPrint = async () => {
    if (!lastSaved) {
      toast.error("Nothing to print yet. Save the invoice first, or reprint a past invoice from Service Report.", {
        id: "service-invoice-nothing-to-print",
      });
      return;
    }
    try {
      const res = await getServiceInvoiceById(lastSaved.id);
      await printSaved(res.data?.data as ServiceInvoiceOut);
    } catch (error) {
      toast.error(apiErrorMessage(error, "Could not load the saved invoice for printing"));
    }
  };

  return (
    <Layout>
      <div className="space-y-2">
        <Breadcrumb type="service_invoice" />
        <ModuleTabs type="billing" />

        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow">
          <BillingHeaderCard
            type="service_invoice"
            title="Service Invoice"
            showDropdownControls
            basicInfo={
              <BillingBasicInfoFields
                docLabel="Invoice No"
                docNo={serviceNo}
                dateLabel="Date"
                dateValue={invoiceDate}
                onDateChange={setInvoiceDate}
                formState={formState}
                onFormChange={h}
              />
            }
            onPrintClick={handleHeaderPrint}
            // More Info opens the shared drawer (Employee is saved with the
            // invoice). Create Invoice From and Settings are not connected
            // for Service Invoice: hidden, not placeholder buttons.
            hiddenActions={["create_invoice_from", "settings"]}
            onAction={(action) => {
              if (action === "more_info") setMoreInfoOpen(true);
            }}
          />

          <div className="grid grid-cols-1 gap-4 border-t border-gray-200 px-4 pb-4 pt-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-gray-500">
                  Customer *
                </label>
                <button
                  type="button"
                  onClick={() => setCustomerDrawerOpen(true)}
                  className="flex items-center gap-1 text-[#0146AD] text-xs font-medium transition-opacity hover:opacity-80"
                >
                  <span className="text-base leading-none">+</span> New Customer
                </button>
              </div>
                  <CustomerSelect
                    customers={customers}
                    value={String(formState.customer_id || "")}
                    displayValue={formState.customer_name || ""}
                    onChange={handleCustomerChange}
                    onClear={() =>
                      setFormState((prev) => ({
                        ...prev,
                        customer_id: "",
                        customer_name: "",
                        trn_no: "",
                        phone: "",
                        email: "",
                      }))
                    }
                  />
            </div>

            <Field label="Phone">
              <input
                value={formState.phone || ""}
                onChange={(event) => h("phone", event.target.value)}
                className={inputCls}
                placeholder="Phone Number"
              />
            </Field>

            <Field label={taxRegistrationLabel(companyTaxProfile.country)}>
              <input
                value={formState.trn_no || ""}
                onChange={(event) => h("trn_no", event.target.value)}
                className={inputCls}
                placeholder={taxRegistrationPlaceholder(companyTaxProfile.country)}
              />
            </Field>

            <Field label="Currency">
              {/* Not user-editable -- see the tenant-currency effect above.
                  No other document page in this ERP offers a currency
                  selector either; this used to be a <Select> with a single
                  hardcoded "INR" option, which wasn't a real choice. */}
              <input
                readOnly
                value={formState.currency || ""}
                className={readOnlyCls}
              />
            </Field>
          </div>

          <div className="space-y-3 p-3 pb-40 sm:p-4 sm:pb-20">
            <ProductTable
              key={tableResetKey}
              type="service_invoice"
              onGetItems={(getter) => {
                getItemsRef.current = getter as () => ServiceLine[];
              }}
              onTotalChange={setItemsTotal}
              onSubTotalChange={setSubTotal}
              onTaxChange={setTaxAmount}
              onTaxableChange={setTaxableTotal}
              onTaxComponentsChange={setTaxComponents}
              onTaxRateChange={setTaxRate}
              headerDiscount={discountAmount}
              onCreateItemClick={() => setItemDrawerOpen(true)}
              createItemLabel="Add New Item/Service"
              toolbarRight={
                <TaxModeToggle
                  value={formState.tax_mode || "exclusive"}
                  onChange={(value) => h("tax_mode", value)}
                />
              }
              taxMode={formState.tax_mode || "exclusive"}
            />

            <div className="grid grid-cols-12 gap-4 rounded-xl border border-gray-200 bg-[#ebf2fe] p-2">
              <div className="col-span-7 space-y-3">
                <PaymentSection
                  type="service_invoice"
                  saleTotal={grandTotal}
                  customerBalance={customerBalance}
                  currency={String(formState.currency || "")}
                  billingPaymentUi
                  loadKey={paymentLoadKey}
                  paymentMethod={formState.payment_method || "CREDIT"}
                  onPaymentMethodChange={(method) => h("payment_method", method)}
                  bankId={formState.bank_id ?? null}
                  onBankIdChange={(id) => h("bank_id", id)}
                  payments={formState.payments || []}
                  onPaymentsChange={(payments) => h("payments", payments)}
                  narration={formState.narration || ""}
                  onNarrationChange={(value) => h("narration", value)}
                />
              </div>

              <div className="col-span-5 flex flex-col justify-end">
                <SummaryCard
                  type="service_invoice"
                  subTotal={subTotal}
                  taxableAmount={taxableTotal}
                  taxAmount={taxAmount}
                  taxComponents={taxComponents.map((c) => ({ component_name: c.component_name, amount: c.amount }))}
                  itemsTotal={itemsTotal}
                  taxMode={formState.tax_mode || "exclusive"}
                  country={companyTaxProfile.country}
                  taxRate={taxRate}
                  discountAmount={discountAmount}
                  onDiscountChange={(_pct, amount) => setDiscountAmount(amount)}
                  adjustmentAmount={adjustmentAmount}
                  onAdjustmentChange={setAdjustmentAmount}
                  onGrandTotalChange={setGrandTotal}
                />
              </div>
            </div>
          </div>

          {!saveEnabled && (
            <p role="status" className="mx-4 mb-16 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              {SAVE_DISABLED_MESSAGE}
            </p>
          )}

          <ActionFooter
            sticky
            actionsDisabled={!saveEnabled}
            grandTotal={grandTotal}
            taxAmount={taxAmount}
            currency={formState.currency || ""}
            primaryLoading={saving}
            onPrimary={() => requestSave(false)}
            onSecondary={() => requestSave(true)}
            onTertiary={resetPage}
          />
        </div>

        <MoreSalesInfoDrawer
          open={moreInfoOpen}
          onClose={() => setMoreInfoOpen(false)}
          title="More Service Info"
          variant="service_invoice"
          date={invoiceDate}
          onDateChange={setInvoiceDate}
          formState={formState}
          onFormChange={h}
        />
        <CustomerCreationDrawer
          open={customerDrawerOpen}
          onClose={() => setCustomerDrawerOpen(false)}
          onCreated={reloadCustomers}
        />
        <CreateItemDrawer
          open={itemDrawerOpen}
          onClose={() => setItemDrawerOpen(false)}
          defaultItemType="service"
        />
      </div>
      <DeleteConfirmPopup
        open={confirmOpen}
        title="Save Service Invoice"
        message={`Are you sure you want to save Service Invoice ${serviceNo || ""}?`}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmedSave}
      />
      {unsavedNavigationWarning}
    </Layout>
  );
}
