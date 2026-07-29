import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { usePrintModal } from "../../context/PrintModalContext";
import toast from "react-hot-toast";
import { useAuthStore } from "../../store/authStore";

import Layout from "../../components/layout/Layout";
import CustomerSelect from "../../components/Billing/CustomerSelect";
import CustomerCreationDrawer from "../../components/Billing/CustomerCreationDrawer";
import BillingField from "../../components/Billing/BillingField";
import { inputCls, readOnlyCls } from "../../components/Billing/billingStyles";
import { useCustomers } from "../../components/Billing/useCustomers";
import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import BillingBasicInfoFields from "../../components/Billing/BillingBasicInfoFields";
import ProductTable from "../../components/Billing/ProductTable";
import PaymentSection from "../../components/Billing/PaymentSection";
import SummaryCard from "../../components/Billing/SummaryCard";
import ActionFooter from "../../components/Billing/ActionFooter";
import TaxModeToggle from "../../components/Billing/TaxModeToggle";
import CreateItemDrawer from "../../components/Billing/CreateItemDrawer";
import DeleteConfirmPopup from "../../components/common/DeleteConfirmPopup";
import MoreSalesInfoDrawer from "../../components/Billing/MoreSalesInfoDrawer";
import {
  updateFormStateWithSharedMoreInfo,
  useSharedMoreInfoDefaults,
} from "../../components/Billing/sharedMoreInfo";
import { usePersistentBooleanState } from "../../hooks/usePersistentBooleanState";

import {
  createQuotation,
  getNextQuotationNo,
  type QuotationCreate,
  type QuotationItemCreate,
} from "../../services/billing/quotationService";
import type { PurchaseOrderItemCreate } from "../../services/inventory/purchaseOrderService";
import {
  getPrintablePaymentMode,
  resolvePrintBankDetails,
  usePrintableBanks,
} from "../../utils/printBankDetails";

const Field = BillingField;

// ─── Quotation Form ───────────────────────────────────────────────────────────

interface QuotationFormProps {
  formState: Record<string, any>;
  onFormChange: (key: string, value: any) => void;
  quotationNo: string;
  quotationDate: string;
  onDateChange: (d: string) => void;
  basicOpen: boolean;
  advancedOpen: boolean;
}

function QuotationForm({
  formState,
  onFormChange,
  quotationNo,
  quotationDate,
  onDateChange,
  basicOpen,
  advancedOpen,
}: QuotationFormProps) {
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

  return (
    <>
      {(basicOpen || advancedOpen) && (
      <div className="grid grid-cols-4 gap-4">
        {basicOpen && (
          <>
        <Field label="Quotation No">
          <input
            readOnly
            value={quotationNo || "—"}
            className={`${inputCls} bg-gray-50 text-gray-500 cursor-not-allowed`}
          />
        </Field>

        <Field label="Quotation Date">
          <input
            type="date"
            value={quotationDate}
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
            onChange={(c) => handleCustomerChange(String(c.id))}
            onClear={() => { h("customer_id", ""); h("customer_name", ""); h("trn_no", ""); h("phone", ""); h("email", ""); }}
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

export default function QuotationPage() {
  const navigate = useNavigate();
  const type = "quotation";
  const currentUserId = useAuthStore((s) => s.userId);
  const { openPrintForm } = usePrintModal();
  const banks = usePrintableBanks();

  const [quotationNo, setQuotationNo] = useState("");
  const [quotationDate, setQuotationDate] = useState(
    new Date().toISOString().split("T")[0],
  );
  const [formState, setFormState] = useState<Record<string, any>>({});
  useSharedMoreInfoDefaults(setFormState);
  const [saving, setSaving] = useState(false);
  const [moreInfoOpen, setMoreInfoOpen] = useState(false);

  // ── Totals ────────────────────────────────────────────────────────────────
  const [subTotal, setSubTotal] = useState(0);
  const [taxAmount, setTaxAmount] = useState(0);
  const [itemsTotal, setItemsTotal] = useState(0); // subTotal + tax, pre discount/adjustment
  const [grandTotal, setGrandTotal] = useState(0); // final total, owned by SummaryCard

  const [discountAmount, setDiscountAmount] = useState(0);
  const [adjustmentAmount, setAdjustmentAmount] = useState(0);

  // ── Popups ────────────────────────────────────────────────────────────────
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [successOpen, setSuccessOpen] = useState(false);
  const [itemDrawerOpen, setItemDrawerOpen] = useState(false);
  const [savedQuotationNo, setSavedQuotationNo] = useState("");
  const [basicOpen, setBasicOpen] = usePersistentBooleanState(
    "paynttax.quotation.header.basicOpen",
    true,
  );
  const [advancedOpen, setAdvancedOpen] = usePersistentBooleanState(
    "paynttax.quotation.header.advancedOpen",
    true,
  );

  const getItemsRef = useRef<(() => PurchaseOrderItemCreate[]) | null>(null);
  const printAfterSaveRef = useRef(false);

  // ── Load next quotation number ────────────────────────────────────────────
  const loadNextNo = () => {
    getNextQuotationNo()
      .then((res) => setQuotationNo(res.data?.data?.quotation_no ?? "QUO-0001"))
      .catch(() => {});
  };

  useEffect(() => {
    loadNextNo();
  }, []);

  const handleFormChange = (key: string, value: any) =>
    updateFormStateWithSharedMoreInfo(setFormState, key, value);

  // ── Save button → validate → confirm ─────────────────────────────────────
  const handleSaveClick = () => {
    if (!formState.customer_id) {
      toast.error("Please select a Customer");
      return;
    }
    const items = getItemsRef.current ? getItemsRef.current() : [];
    const validItems = items.filter((i) => i.product_id && i.product_id !== 0);
    if (validItems.length === 0) {
      toast.error("Please add at least one item");
      return;
    }
    const splits = formState.payments || [];
    if (splits.length > 0) {
      const paid = splits.reduce((s: number, p: any) => s + p.amount, 0);
      if (Math.abs(paid - grandTotal) > 0.01) {
        toast.error(`Split payments (${paid.toFixed(2)}) must equal Grand Total (${grandTotal.toFixed(2)})`);
        return;
      }
    }
    setConfirmOpen(true);
  };

  // ── Confirmed → API save ──────────────────────────────────────────────────
  const handleConfirmedSave = async () => {
    setConfirmOpen(false);
    setSaving(true);

    const items = getItemsRef.current ? getItemsRef.current() : [];
    const validItems = items.filter((i) => i.product_id && i.product_id !== 0);



    try {
      const payload: QuotationCreate = {
        customer_id: Number(formState.customer_id),
        customer_name: formState.customer_name || undefined,
        trn_no: formState.trn_no || undefined,
        phone: formState.phone || undefined,
        email: formState.email || undefined,
        employee_id: formState.employee_id
          ? Number(formState.employee_id)
          : undefined,
        quotation_date: quotationDate,
        branch_id: formState.branch_id
          ? Number(formState.branch_id)
          : undefined,
        branch_name: formState.branch_name || undefined,
        stock_location_id: formState.stock_location_id ? Number(formState.stock_location_id) : undefined,
        currency: formState.currency || "INR",
        tax_mode: formState.tax_mode || "exclusive",
        discount_amount: discountAmount,
        adjustment_amount: adjustmentAmount,
        narration: formState.narration || undefined,
        series: formState.series || "QT-Series",
        user_id: currentUserId ?? undefined,
        sales_ledger: formState.sales_ledger || undefined,
        pricelist: formState.pricelist || "Default",
        items: validItems.map((i): QuotationItemCreate => ({
          product_id: i.product_id,
          product_name: i.product_name,
          product_code: i.product_code,
          qty: i.qty,
          unit: i.unit,
          rate: i.rate,
          discount_pct: i.discount_pct,
          tax_pct: i.tax_pct,
        })),
      };

      const shouldPrint = printAfterSaveRef.current;
      const printSnapshot = shouldPrint ? buildPrintSnapshot() : null;

      await createQuotation(payload);

      setSavedQuotationNo(quotationNo);
      setSuccessOpen(true);

      if (shouldPrint) {
        printAfterSaveRef.current = false;
        openPrintForm("quotation", printSnapshot);
      }

      // Reset form + load next number
      setFormState({});
      setQuotationDate(new Date().toISOString().split("T")[0]);
      setSubTotal(0);
      setTaxAmount(0);
      setItemsTotal(0);
      setGrandTotal(0);
      setDiscountAmount(0);
      setAdjustmentAmount(0);
      loadNextNo();
    } catch (err: any) {
      printAfterSaveRef.current = false;
      toast.error(err?.response?.data?.detail || "Failed to create Quotation");
    } finally {
      setSaving(false);
    }
  };

  const buildPrintSnapshot = () => {
    const items = getItemsRef.current ? getItemsRef.current() : [];
    const paymentMode = getPrintablePaymentMode(formState, "CASH");
    return {
      documentTitle: "Quotation",
      invoiceNo: quotationNo,
      invoiceDate: quotationDate,
      customerName: formState.customer_name || "",
      customerPhone: formState.phone || "",
      customerAddress: formState.trn_no || "",
      paymentMode,
      bankDetails: resolvePrintBankDetails(banks, paymentMode),
      salesman: formState.employee_name || "",
      items: items
        .filter((i) => i.product_id && i.product_id !== 0)
        .map((i) => ({
          name: i.product_name,
          description: (i as any).specification || "",
          qty: i.qty,
          price: i.rate,
          tax: i.tax_pct,
          total: i.qty * i.rate,
        })),
      subtotal: subTotal,
      taxAmount,
      discount: 0,
      total: grandTotal,
      amountInWords: "",
      terms: "",
      companyName: "",
      companyAddress: "",
      companyPhone: "",
      trn: "",
      dueDate: quotationDate,
    };
  };

  const handleReset = () => {
    setFormState({});
    setSubTotal(0);
    setTaxAmount(0);
    setItemsTotal(0);
    setGrandTotal(0);
    setDiscountAmount(0);
    setAdjustmentAmount(0);
  };

  return (
    <Layout>
      <div className="space-y-2">
        <Breadcrumb type={type} />
        <ModuleTabs type="billing" />

        <div className="bg-white rounded-xl shadow">
          <BillingHeaderCard
            type={type}
            basicOpen={basicOpen}
            advancedOpen={advancedOpen}
            onBasicOpenChange={setBasicOpen}
            onAdvancedOpenChange={setAdvancedOpen}
            onPrintClick={() => navigate("/settings/print")}
            onAction={(action) => {
              if (action === "more_info") setMoreInfoOpen(true);
              if (action === "settings") navigate("/settings");
            }}
            showDropdownControls
            basicInfo={
              <BillingBasicInfoFields
                docLabel="Quotation No"
                docNo={quotationNo}
                dateLabel="Quotation Date"
                dateValue={quotationDate}
                onDateChange={setQuotationDate}
                formState={formState}
                onFormChange={handleFormChange}
              />
            }
          />

          <MoreSalesInfoDrawer
            open={moreInfoOpen}
            onClose={() => setMoreInfoOpen(false)}
            title="More Quotation Info"
            variant="quotation"
            date={quotationDate}
            onDateChange={setQuotationDate}
            formState={formState}
            onFormChange={handleFormChange}
          />

          <div className="p-4 space-y-4">
            <QuotationForm
              formState={formState}
              onFormChange={handleFormChange}
              quotationNo={quotationNo}
              quotationDate={quotationDate}
              onDateChange={setQuotationDate}
              basicOpen={false}
              advancedOpen={advancedOpen}
            />

            <ProductTable
              type="quotation"
              taxMode={formState.tax_mode || "exclusive"}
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
              onTaxChange={setTaxAmount}
            />

            <div className="grid grid-cols-12 gap-4 border border-gray-200 rounded-xl p-2 bg-[#ebf2fe]">
              <div className="col-span-7 space-y-3">
                <PaymentSection
                  type={type}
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
                  taxAmount={taxAmount}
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

          <ActionFooter
            grandTotal={grandTotal}
            taxAmount={taxAmount}
            onTertiary={handleReset}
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

      <DeleteConfirmPopup
        open={confirmOpen}
        title="Save Quotation"
        message={`Are you sure you want to save Quotation ${quotationNo || ""}?`}
        onClose={() => {
          printAfterSaveRef.current = false;
          setConfirmOpen(false);
        }}
        onConfirm={handleConfirmedSave}
        successOpen={successOpen}
        successMessage={`✓ Quotation ${savedQuotationNo} created successfully!`}
        successDuration={3000}
        onSuccessClose={() => {
          setSuccessOpen(false);
          navigate("/billing/quotation");
        }}
      />

      <CreateItemDrawer
        open={itemDrawerOpen}
        onClose={() => setItemDrawerOpen(false)}
      />
    </Layout>
  );
}
