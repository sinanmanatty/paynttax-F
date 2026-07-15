import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";

import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import BillingForm from "../../components/Billing/FilterForm";
import ProductTable from "../../components/Billing/ProductTable";
import PaymentSection from "../../components/Billing/PaymentSection";
import SummaryCard from "../../components/Billing/SummaryCard";
import { useEffect, useRef, useState } from "react";
import type { PurchaseOrderItemCreate } from "../../services/inventory/purchaseOrderService";
import { createProforma, getNextProformaNo, type ProformaCreate, type ProformaItemCreate } from "../../services/billing/proformaInvoiceServic";
import toast from "react-hot-toast";

export default function ProformaInvoicePage() {
  const type = "proforma_invoice";

  const [proformaNo, setProformaNo] = useState("");
  const [proformaDate, setProformaDate] = useState(new Date().toISOString().split("T")[0]);
  const [formState, setFormState] = useState<Record<string, any>>({});
  const [saving, setSaving] = useState(false);

  // ── Totals ────────────────────────────────────────────────────────────────
  const [subTotal, setSubTotal] = useState(0);
  const [taxAmount, setTaxAmount] = useState(0);
  const [grandTotal, setGrandTotal] = useState(0);

  // ── Popups ────────────────────────────────────────────────────────────────
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [successOpen, setSuccessOpen] = useState(false);
  const [savedProformaNo, setSavedProformaNo] = useState("");

  const getItemsRef = useRef<(() => PurchaseOrderItemCreate[]) | null>(null);

  // ── Load next proforma number ─────────────────────────────────────────────
  const loadNextNo = () => {
    getNextProformaNo()
      .then((res) => setProformaNo(res.data?.data?.proforma_no ?? "PRO-0001"))
      .catch(() => { });
  };

  useEffect(() => { loadNextNo(); }, []);

  const handleFormChange = (key: string, value: any) =>
    setFormState((prev) => ({ ...prev, [key]: value }));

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
    // Advance can never exceed the grand total
    const advance = Number(formState.advance_amount || 0);
    if (advance > grandTotal) {
      toast.error(
        `Advance Amount (${advance.toFixed(2)}) cannot exceed Grand Total (${grandTotal.toFixed(2)})`
      );
      return;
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
        tax_mode: formState.tax_mode || "exclusive",
        payment_method: formState.payment_method || "CASH",
        advance_amount: formState.advance_amount ? Number(formState.advance_amount) : 0,
        discount_amount: 0,
        adjustment_amount: 0,
        narration: formState.narration || undefined,
        items: validItems.map((i): ProformaItemCreate => ({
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

      await createProforma(payload);

      setSavedProformaNo(proformaNo);
      setSuccessOpen(true);

      // Reset form + load next number
      setFormState({});
      setProformaDate(new Date().toISOString().split("T")[0]);
      setSubTotal(0);
      setTaxAmount(0);
      setGrandTotal(0);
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
    setGrandTotal(0);
  };

  return (
    <Layout>
      <div className=" space-y-2">
        <Breadcrumb type={type} />
        <ModuleTabs type="billing" />

        <div className="bg-white rounded-xl shadow">
          <BillingHeaderCard
            type={type}
            proformaNo={proformaNo}
            proformaDate={proformaDate}
            onDateChange={setProformaDate}
          />
          <div className="p-4 space-y-4">
            <BillingForm type={type} />

            <ProductTable
              type={type}
              getItemsRef={getItemsRef}
              onTotalsChange={(sub, tax, grand) => {
                setSubTotal(sub);
                setTaxAmount(tax);
                setGrandTotal(grand);
              }}
            />
            <div className="grid grid-cols-12 gap-4 border border-gray-200 rounded-xl p-2 bg-[#ebf2fe]">
              <div className="col-span-7 space-y-3">
                <PaymentSection
                  type="quotation"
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
                  grandTotal={grandTotal}
                />
              </div>
            </div>

            {/* Action buttons */}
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

        {/* Confirm Save Modal */}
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

        {/* Success Modal */}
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
    </Layout>
  );
}