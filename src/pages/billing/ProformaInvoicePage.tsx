import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-hot-toast";
import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";

import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import BillingBasicInfoFields from "../../components/Billing/BillingBasicInfoFields";
import BillingForm from "../../components/Billing/FilterForm";
import ProductTable from "../../components/Billing/ProductTable";
import PaymentSection from "../../components/Billing/PaymentSection";
import SummaryCard from "../../components/Billing/SummaryCard";
import TaxModeToggle from "../../components/Billing/TaxModeToggle";
import CreateItemDrawer from "../../components/Billing/CreateItemDrawer";

import {
  getNextProformaNo,
  createProforma,
} from "../../services/billing/proformaInvoiceServic"; // TODO: confirm exact filename
import type { ProformaCreate, ProformaItemCreate } from "../../services/billing/proformaInvoiceServic";
import type { PurchaseOrderItemCreate } from "../../services/inventory/purchaseOrderService";

export default function ProformaInvoicePage() {
  const navigate = useNavigate();
  const type = "proforma_invoice";

  // ── Header / layout state ───────────────────────────────────────────────
  const [taxMode, setTaxMode] = useState<"exclusive" | "inclusive">("exclusive");
  const [itemDrawerOpen, setItemDrawerOpen] = useState(false);
  const [basicOpen, setBasicOpen] = useState(true);
  const [advancedOpen, setAdvancedOpen] = useState(true);
  const [formState, setFormState] = useState<Record<string, any>>({});
  const [proformaNo, setProformaNo] = useState("");
  const [proformaDate, setProformaDate] = useState(
    new Date().toISOString().split("T")[0],
  );
  const [saving, setSaving] = useState(false);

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

  const getItemsFnRef = useRef<(() => PurchaseOrderItemCreate[]) | null>(null);

  // ── Load next proforma number ───────────────────────────────────────────
  const loadNextNo = () => {
    getNextProformaNo()
      .then((res) => setProformaNo(res.data?.data?.proforma_no ?? "PRO-0001"))
      .catch(() => {});
  };

  useEffect(() => {
    loadNextNo();
  }, []);

  const handleFormChange = (key: string, value: any) =>
    setFormState((prev) => ({ ...prev, [key]: value }));

  // ── Save button → validate → confirm ────────────────────────────────────
  const handleSaveClick = () => {
    if (!formState.customer_id) {
      toast.error("Please select a Customer");
      return;
    }
    const items = getItemsFnRef.current ? getItemsFnRef.current() : [];
    const validItems = items.filter((i) => i.product_id && i.product_id !== 0);
    if (validItems.length === 0) {
      toast.error("Please add at least one item");
      return;
    }
    const advance = Number(formState.advance_amount || 0);
    if (advance > grandTotal) {
      toast.error(
        `Advance Amount (${advance.toFixed(2)}) cannot exceed Grand Total (${grandTotal.toFixed(2)})`,
      );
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

  // ── Confirmed → API save ────────────────────────────────────────────────
  const handleConfirmedSave = async () => {
    setConfirmOpen(false);
    setSaving(true);

    const items = getItemsFnRef.current ? getItemsFnRef.current() : [];
    const validItems = items.filter((i) => i.product_id && i.product_id !== 0);

    const splits: { id: number; mode: string; amount: number }[] =
      formState.payments || [];

    try {
      const payload: ProformaCreate = {
        customer_id: Number(formState.customer_id),
        customer_name: formState.customer_name || undefined,
        trn_no: formState.trn_no || undefined,
        phone: formState.phone || undefined,
        email: formState.email || undefined,
        employee_id: formState.employee_id ? Number(formState.employee_id) : undefined,
        branch_id: formState.branch_id ? Number(formState.branch_id) : undefined,
        branch_name: formState.branch_name || undefined,
        currency: formState.currency || "INR",
        tax_mode: taxMode,
        payment_method:
          splits.length > 1 ? "MULTIPLE"
            : splits.length === 1 ? splits[0].mode
              : (formState.payment_method || "CASH"),
        advance_amount: formState.advance_amount ? Number(formState.advance_amount) : 0,
        discount_amount: discountAmount,
        adjustment_amount: adjustmentAmount,
        narration: formState.narration || undefined,
        items: validItems.map(
          (i): ProformaItemCreate => ({
            product_id: i.product_id,
            product_name: i.product_name,
            product_code: i.product_code,
            qty: i.qty,
            unit: i.unit,
            rate: i.rate,
            discount_pct: i.discount_pct,
            tax_pct: i.tax_pct,
          }),
        ),
      };

      await createProforma(payload);

      setSavedProformaNo(proformaNo);
      setSuccessOpen(true);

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
      <div className=" space-y-2">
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
            showDropdownControls
            basicInfo={
              <BillingBasicInfoFields
                docLabel="Proforma No"
                docNo={proformaNo}
                dateLabel="Date"
                dateValue={proformaDate}
                onDateChange={setProformaDate}
                formState={formState}
                onFormChange={handleFormChange}
              />
            }
          />

          <div className="p-4 space-y-4">
            <BillingForm
              type={type}
              formState={formState}
              onFormChange={handleFormChange}
              basicOpen={false}
              advancedOpen={advancedOpen}
            />

            <ProductTable
              type={type}
              onGetItems={(fn) => {
                getItemsFnRef.current = fn;
              }}
              onTotalChange={setItemsTotal}
              onSubTotalChange={setSubTotal}
              onTaxChange={setTaxAmount}
              onCreateItemClick={() => setItemDrawerOpen(true)}
              toolbarRight={
                <TaxModeToggle
                  value={taxMode}
                  onChange={setTaxMode}
                  exclusiveLabel="VAT Exclusive"
                  inclusiveLabel="VAT Inclusive"
                />
              }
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
                  discountAmount={discountAmount}
                  onDiscountChange={(_pct, amt) => setDiscountAmount(amt)}
                  adjustmentAmount={adjustmentAmount}
                  onAdjustmentChange={setAdjustmentAmount}
                  onGrandTotalChange={setGrandTotal}
                />
              </div>
            </div>

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={handleReset}
                disabled={saving}
                className="px-4 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 disabled:opacity-50"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={handleSaveClick}
                disabled={saving}
                className="px-4 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
        </div>

        {confirmOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
            <div className="bg-white rounded-xl shadow-lg p-6 w-full max-w-sm space-y-4">
              <h3 className="text-lg font-semibold">Confirm Save</h3>
              <p className="text-sm text-gray-600">
                Save Proforma Invoice <span className="font-medium">{proformaNo}</span>?
                Grand Total: <span className="font-medium">{grandTotal.toFixed(2)}</span>
              </p>
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setConfirmOpen(false)}
                  className="px-4 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmedSave}
                  className="px-4 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700"
                >
                  Confirm
                </button>
              </div>
            </div>
          </div>
        )}

        {successOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
            <div className="bg-white rounded-xl shadow-lg p-6 w-full max-w-sm space-y-4 text-center">
              <h3 className="text-lg font-semibold text-green-600">Proforma Invoice Saved</h3>
              <p className="text-sm text-gray-600">
                Proforma No. <span className="font-medium">{savedProformaNo}</span> created successfully.
              </p>
              <button
                type="button"
                onClick={() => setSuccessOpen(false)}
                className="px-4 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700"
              >
                OK
              </button>
            </div>
          </div>
        )}
      </div>

      <CreateItemDrawer open={itemDrawerOpen} onClose={() => setItemDrawerOpen(false)} />
    </Layout>
  );
}