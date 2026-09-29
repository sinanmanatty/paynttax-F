import { useEffect, useRef, useState } from "react";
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
import TaxModeToggle from "../../components/Billing/TaxModeToggle";
import CreateItemDrawer from "../../components/Billing/CreateItemDrawer";
import { inputCls, readOnlyCls } from "../../components/Billing/billingStyles";
import { useCustomers } from "../../components/Billing/useCustomers";
import { todayLocalDate } from "../../utils/localDate";
import { usePrintModal } from "../../context/PrintModalContext";
import { useUnsavedNavigationWarning } from "../../hooks/useUnsavedNavigationWarning";
import { createBasePrintSnapshot, getTenantCurrency, usePrintCompanyProfile } from "../../utils/printCompanyProfile";
import { taxRegistrationLabel, taxRegistrationPlaceholder } from "../../utils/taxLabels";

const STORAGE_KEY = "paynttax.serviceInvoices";
const COUNTER_KEY = "paynttax.serviceInvoiceCounter";

type ServiceLine = {
  product_id?: number;
  product_name?: string;
  product_code?: string;
  qty?: number;
  unit?: string;
  rate?: number;
  discount_pct?: number;
  tax_pct?: number;
  scope?: string;
  specification?: string;
};

const nextServiceNo = () => String(Number(localStorage.getItem(COUNTER_KEY) || "0") + 1);

const Field = BillingField;

function hasMeaningfulServiceValue(formState: Record<string, any>) {
  return Object.entries(formState).some(([key, value]) => {
    // Currency is no longer user-editable here (see the tenant-currency
    // effect below) -- it always holds the tenant default, so its value
    // alone never indicates an actual user edit.
    if (key === "currency") return false;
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

  const [serviceNo, setServiceNo] = useState(nextServiceNo);
  const [invoiceDate, setInvoiceDate] = useState(todayLocalDate());
  const [formState, setFormState] = useState<Record<string, any>>({
    currency: "",
    tax_mode: "exclusive",
    payment_method: "CREDIT",
    payments: [],
  });
  const [subTotal, setSubTotal] = useState(0);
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
  const [customerDrawerOpen, setCustomerDrawerOpen] = useState(false);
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

  const h = (key: string, value: any) =>
    setFormState((prev) => ({ ...prev, [key]: value }));

  const handleCustomerChange = (customer: any) => {
    setFormState((prev) => ({
      ...prev,
      customer_id: customer.id,
      customer_name: customer.name || "",
      trn_no: customer.trn || "",
      phone: customer.phone || "",
      email: customer.email || "",
    }));
  };

  const resetPage = () => {
    setServiceNo(nextServiceNo());
    setInvoiceDate(todayLocalDate());
    setTableResetKey((k) => k + 1);
    setFormState({
      currency: "",
      tax_mode: "exclusive",
      payment_method: "CREDIT",
      payments: [],
    });
    setSubTotal(0);
    setTaxAmount(0);
    setItemsTotal(0);
    setGrandTotal(0);
    setDiscountAmount(0);
    setAdjustmentAmount(0);
  };

  const validItems = () => {
    const items = getItemsRef.current ? getItemsRef.current() : [];
    return items.filter(
      (item) =>
        Number(item.product_id || 0) !== 0 &&
        Number(item.qty || 0) > 0,
    );
  };

  const persistServiceInvoice = async (shouldPrint = false) => {
    if (!formState.customer_id) {
      toast.error("Please select a Customer");
      return;
    }

    const items = validItems();
    if (items.length === 0) {
      toast.error("Please add at least one service");
      return;
    }

    const splits = formState.payments || [];
    if (splits.length > 0) {
      const paid = splits.reduce((sum: number, payment: any) => sum + Number(payment.amount || 0), 0);
      if (Math.abs(paid - grandTotal) > 0.01) {
        toast.error(`Split payments (${paid.toFixed(2)}) must equal Grand Total (${grandTotal.toFixed(2)})`);
        return;
      }
    }

    setSaving(true);
    try {
      const invoice = {
        id: Date.now(),
        invoice_no: serviceNo,
        invoice_date: invoiceDate,
        customer_id: formState.customer_id,
        customer_name: formState.customer_name,
        trn_no: formState.trn_no,
        phone: formState.phone,
        email: formState.email,
        // Not a backend call (Service Invoice is localStorage-only), but
        // keep the same no-fake-INR rule as every other document create
        // path -- omit rather than force INR if the tenant-currency effect
        // above hasn't resolved yet.
        currency: formState.currency || undefined,
        tax_mode: formState.tax_mode || "exclusive",
        payment_method: splits.length > 1 ? "MULTIPLE" : formState.payment_method || "CREDIT",
        payments: splits,
        sub_total: subTotal,
        tax_amount: taxAmount,
        discount_amount: discountAmount,
        adjustment_amount: adjustmentAmount,
        grand_total: grandTotal,
        narration: formState.narration || "",
        items,
        status: "saved",
        created_at: new Date().toISOString(),
      };

      const existing = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      localStorage.setItem(STORAGE_KEY, JSON.stringify([invoice, ...existing]));
      localStorage.setItem(COUNTER_KEY, serviceNo);
      toast.success("Service invoice saved");

      if (shouldPrint) {
        // Field shape here previously didn't match InvoiceTemplateProps at
        // all (trnNo/phone/email instead of customerAddress/customerPhone/
        // trn/companyName, raw ServiceLine[] instead of mapped
        // {name,description,qty,price,tax,total}) — was silently rendering
        // blank/undefined in every template. Aligned to the same shape the
        // other 8 print builders use.
        const base = await createBasePrintSnapshot({
          documentTitle: "Service Invoice",
          invoiceNo: serviceNo,
          invoiceDate,
          dueDate: invoiceDate,
        });
        openPrintForm("service_invoice", {
          ...base,
          customerName: formState.customer_name || "",
          customerPhone: formState.phone || "",
          // No real customer-address field exists here either — see
          // billingPage.tsx buildPrintSnapshot.
          customerAddress: "",
          paymentMode: invoice.payment_method,
          items: items.map((item) => ({
            name: item.product_name || "",
            description: item.specification || item.scope || "",
            qty: item.qty || 0,
            price: item.rate || 0,
            tax: item.tax_pct || 0,
            total: (item.qty || 0) * (item.rate || 0),
          })),
          subtotal: subTotal,
          taxAmount,
          discount: discountAmount,
          total: grandTotal,
          amountInWords: "",
          terms: formState.narration || "",
        });
      }

      resetPage();
    } catch {
      toast.error("Failed to save service invoice");
    } finally {
      setSaving(false);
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
            onAction={(action) => {
              if (action === "print") persistServiceInvoice(true);
              if (action === "more_info") toast("More info fields can be added here when required");
              if (action === "create_invoice_from") toast("Source selection is not connected yet");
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

          <div className="space-y-3 p-4 pb-20">
            <ProductTable
              key={tableResetKey}
              type="service_invoice"
              onGetItems={(getter) => {
                getItemsRef.current = getter as () => ServiceLine[];
              }}
              onTotalChange={setItemsTotal}
              onSubTotalChange={setSubTotal}
              onTaxChange={setTaxAmount}
              onTaxRateChange={setTaxRate}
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
                  paymentMethod={formState.payment_method || "CREDIT"}
                  onPaymentMethodChange={(method) => h("payment_method", method)}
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
                  taxAmount={taxAmount}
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

          <ActionFooter
            sticky
            grandTotal={grandTotal}
            taxAmount={taxAmount}
            currency={formState.currency || ""}
            primaryLoading={saving}
            onPrimary={() => persistServiceInvoice(false)}
            onSecondary={() => persistServiceInvoice(true)}
            onTertiary={resetPage}
          />
        </div>

        <CustomerCreationDrawer
          open={customerDrawerOpen}
          onClose={() => setCustomerDrawerOpen(false)}
          onCreated={reloadCustomers}
        />
        <CreateItemDrawer
          open={itemDrawerOpen}
          onClose={() => setItemDrawerOpen(false)}
        />
      </div>
      {unsavedNavigationWarning}
    </Layout>
  );
}
