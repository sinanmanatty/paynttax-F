import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { useAuthStore } from "../../store/authStore";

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
import ProductTable from "../../components/Billing/ProductTable";
import PaymentSection from "../../components/Billing/PaymentSection";
import SummaryCard from "../../components/Billing/SummaryCard";
import ActionFooter from "../../components/Billing/ActionFooter";
import TaxModeToggle from "../../components/Billing/TaxModeToggle";
import CreateItemDrawer from "../../components/Billing/CreateItemDrawer";
import DeleteConfirmPopup from "../../components/common/DeleteConfirmPopup";
import MoreSalesInfoDrawer from "../../components/Billing/MoreSalesInfoDrawer";
import { usePrintModal } from "../../context/PrintModalContext";
import {
  updateFormStateWithSharedMoreInfo,
  useSharedMoreInfoDefaults,
} from "../../components/Billing/sharedMoreInfo";
import { usePersistentBooleanState } from "../../hooks/usePersistentBooleanState";

import {
  createProforma,
  getNextProformaNo,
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

const Field = BillingField;

// ─── Print data builder ───────────────────────────────────────────────────────

function buildPrintData(data: {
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
  return {
    documentTitle: "Proforma Invoice",
    invoiceNo: data.proformaNo,
    invoiceDate: data.proformaDate,
    customerName: data.formState.customer_name || "",
    customerPhone: data.formState.phone || "",
    customerAddress: data.formState.trn_no || "",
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
      })),
    subtotal: data.subTotal,
    taxAmount: data.taxAmount,
    discount: 0,
    total: data.grandTotal,
    amountInWords: "",
    terms: "Proforma Invoice – Not a tax invoice",
    companyName: "",
    companyAddress: "",
    companyPhone: "",
    trn: "",
    dueDate: data.proformaDate,
  };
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
      <div className="grid grid-cols-4 gap-4">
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

  const [proformaNo, setProformaNo] = useState("");
  const [proformaDate, setProformaDate] = useState(
    new Date().toISOString().split("T")[0],
  );
  const [formState, setFormState] = useState<Record<string, any>>({});
  useSharedMoreInfoDefaults(setFormState);
  const [saving, setSaving] = useState(false);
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
  const [taxAmount, setTaxAmount] = useState(0);
  const [itemsTotal, setItemsTotal] = useState(0); // subTotal + tax, pre discount/adjustment
  const [grandTotal, setGrandTotal] = useState(0); // final total, owned by SummaryCard

  const [discountAmount, setDiscountAmount] = useState(0);
  const [adjustmentAmount, setAdjustmentAmount] = useState(0);

  // ── Popups ───────────────────────────────────────────────────────────────
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [successOpen, setSuccessOpen] = useState(false);
  const [savedProformaNo, setSavedProformaNo] = useState("");

  const getItemsRef = useRef<(() => PurchaseOrderItemCreate[]) | null>(null);
  // Use ref so handleConfirmedSave closure always reads current value
  const printAfterSaveRef = useRef(false);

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
        `Advance Amount (${advance.toFixed(2)}) cannot exceed Grand Total (${grandTotal.toFixed(2)})`,
      );
      return false;
    }
    const splits = formState.payments || [];
    if (splits.length > 0) {
      const paid = splits.reduce((s: number, p: any) => s + p.amount, 0);
      if (Math.abs(paid - grandTotal) > 0.01) {
        toast.error(`Split payments (${paid.toFixed(2)}) must equal Grand Total (${grandTotal.toFixed(2)})`);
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
  const handleHeaderPrint = () => {
    const items = currentItems();
    const paymentMode = getPrintablePaymentMode(formState, "CASH");
    openPrintForm(
      "proforma_invoice",
      buildPrintData({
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
      currency: formState.currency || "INR",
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
      })),
    };
  };

  const handleConfirmedSave = async () => {
    setConfirmOpen(false);
    setSaving(true);

    // Capture print data before clearing state
    const shouldPrint = printAfterSaveRef.current;
    const paymentMode = getPrintablePaymentMode(formState, "CASH");
    const printSnapshot = shouldPrint
      ? buildPrintData({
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
      const res = await createProforma(buildPayload());
      // Prefer API response data for print (has server-assigned proforma_no)
      const savedData = res?.data?.data;

      if (shouldPrint) {
        printAfterSaveRef.current = false;
        openPrintForm("proforma_invoice", {
          ...printSnapshot,
          ...(savedData ?? {}),
          paymentMode: savedData?.payment_method || printSnapshot?.paymentMode,
          bankDetails: printSnapshot?.bankDetails ?? null,
        });
      } else {
        setSavedProformaNo(proformaNo);
        setSuccessOpen(true);
      }

      // Reset form after capturing print data
      setFormState({});
      setProformaDate(new Date().toISOString().split("T")[0]);
      setSubTotal(0);
      setTaxAmount(0);
      setItemsTotal(0);
      setGrandTotal(0);
      setDiscountAmount(0);
      setAdjustmentAmount(0);
      loadNextNo();
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Failed to create Proforma Invoice");
    } finally {
      setSaving(false);
    }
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

          <div className="p-4 space-y-4">
            <ProformaForm
              formState={formState}
              onFormChange={handleFormChange}
              advancedOpen={advancedOpen}
            />

            <ProductTable
              type={type}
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
            onSecondary={handleSaveAndPrint}
            onPrimary={handleSaveClick}
            primaryLoading={saving}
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
    </Layout>
  );
}
