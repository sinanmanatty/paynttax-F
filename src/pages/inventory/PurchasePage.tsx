import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";

import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import ProductTable from "../../components/Billing/ProductTable";
import PaymentSection from "../../components/Billing/PaymentSection";
import SummaryCard from "../../components/Billing/SummaryCard";
import DeleteConfirmPopup from "../../components/common/DeleteConfirmPopup";
import BillingField from "../../components/Billing/BillingField";
import { inputCls, selectCls, readOnlyCls } from "../../components/Billing/billingStyles";
import { useSuppliers } from "../../components/Billing/useSuppliers";
import SupplierCreationDrawer from "../../components/Billing/SupplierCreationDrawer";

import {
  createPurchase,
  getNextPurchaseNo,
  getPurchaseFromPO,
  type PurchaseCreate,
  type PurchaseItemCreate,
} from "../../services/inventory/purchaseService";
import { getEmployees } from "../../services/creations/employeeService";
import { getAllBranches } from "../../services/creations/branchService";

// ─── Create From PO Modal ─────────────────────────────────────────────────────

function CreateFromPOModal({
  open,
  onClose,
  onSelect,
}: {
  open: boolean;
  onClose: () => void;
  onSelect: (poId: number) => void;
}) {
  const [poId, setPoId] = useState("");
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-xl p-6 w-80 space-y-4">
        <h3 className="text-base font-semibold text-gray-800">Create Purchase From PO</h3>
        <p className="text-sm text-gray-500">Enter the Purchase Order ID to pre-fill the form.</p>
        <input
          type="number"
          placeholder="Purchase Order ID"
          value={poId}
          onChange={(e) => setPoId(e.target.value)}
          className={inputCls}
        />
        <div className="flex gap-2 justify-end">
          <button
            onClick={onClose}
            className="px-4 h-9 border border-gray-300 rounded-lg text-sm text-gray-600 hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            onClick={() => { if (poId) { onSelect(Number(poId)); onClose(); } }}
            className="px-4 h-9 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700"
          >
            Load PO
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Purchase Form ────────────────────────────────────────────────────────────

interface PurchaseFormProps {
  formState: Record<string, any>;
  onFormChange: (key: string, value: any) => void;
  purchaseNo: string;
  purchaseDate: string;
  onDateChange: (d: string) => void;
}

function PurchaseForm({
  formState,
  onFormChange,
  purchaseNo,
  purchaseDate,
  onDateChange,
}: PurchaseFormProps) {
  const [employees, setEmployees] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const { suppliers, reloadSuppliers } = useSuppliers();
  const h = (key: string, val: any) => onFormChange(key, val);

  useEffect(() => {
    getEmployees()
      .then((res) => {
        const raw = res?.data?.data ?? res?.data ?? [];
        setEmployees(raw.map((e: any) => ({ id: e.id, name: e.name ?? e.employee_name ?? `Employee #${e.id}` })));
      })
      .catch(() => {});
    getAllBranches()
      .then((res) => {
        const raw = res?.data?.data ?? res?.data ?? [];
        setBranches(raw.map((b: any) => ({ id: b.id, name: b.name ?? b.branch_name ?? `Branch #${b.id}` })));
      })
      .catch(() => {});
  }, []);

  // Auto-fill supplier name when prefilled from PO
  useEffect(() => {
    if (formState.supplier_id && suppliers.length > 0) {
      const found = suppliers.find((s) => String(s.id) === String(formState.supplier_id));
      if (found) h("supplier_name", found.name);
    }
  }, [formState.supplier_id, suppliers]);

  return (
    <>
      <div className="grid grid-cols-5 gap-4">
        {/* Row 1 — meta */}
        <BillingField label="Purchase No">
          <input readOnly value={purchaseNo || "—"} className={readOnlyCls} />
        </BillingField>

        <BillingField label="Purchase Date">
          <input
            type="date"
            value={purchaseDate}
            onChange={(e) => onDateChange(e.target.value)}
            className={inputCls}
          />
        </BillingField>

        <BillingField label="Employee">
          <select
            value={formState.employee_id || ""}
            onChange={(e) => h("employee_id", e.target.value)}
            className={selectCls}
          >
            <option value="">Select Employee</option>
            {employees.map((e) => (
              <option key={e.id} value={e.id}>{e.name}</option>
            ))}
          </select>
        </BillingField>

        <BillingField label="Stock Location (Branch)">
          <select
            value={formState.stock_location_id || ""}
            onChange={(e) => h("stock_location_id", e.target.value)}
            className={selectCls}
          >
            <option value="">Select Branch</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
        </BillingField>

        <BillingField label="Phone Number">
          <input
            value={formState.phone || ""}
            onChange={(e) => h("phone", e.target.value)}
            placeholder="Phone Number"
            className={inputCls}
          />
        </BillingField>

        {/* Row 2 — supplier */}
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-gray-500">Vendor Name *</label>
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="flex items-center gap-1 text-[#0146AD] text-xs font-medium hover:opacity-80 transition-opacity"
            >
              <span className="text-base leading-none">+</span> New Supplier
            </button>
          </div>
          <select
            value={formState.supplier_id || ""}
            onChange={(e) => {
              const found = suppliers.find((s) => String(s.id) === e.target.value);
              h("supplier_id", e.target.value);
              h("supplier_name", found?.name || "");
            }}
            className={selectCls}
          >
            <option value="">Select Supplier</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>

        <BillingField label="Invoice Number">
          <input
            value={formState.invoice_number || ""}
            onChange={(e) => h("invoice_number", e.target.value)}
            placeholder="Supplier Invoice No"
            className={inputCls}
          />
        </BillingField>

        <BillingField label="Invoice Date">
          <input
            type="date"
            value={formState.invoice_date || ""}
            onChange={(e) => h("invoice_date", e.target.value)}
            className={inputCls}
          />
        </BillingField>

        {/* Row 3 — PO reference */}
        <BillingField label="Purchase Order No">
          <input
            value={formState.purchase_order_no || ""}
            onChange={(e) => h("purchase_order_no", e.target.value)}
            placeholder="Linked PO Number"
            className={inputCls}
          />
        </BillingField>

        <BillingField label="Purchase Order Date">
          <input
            type="date"
            value={formState.purchase_order_date || ""}
            onChange={(e) => h("purchase_order_date", e.target.value)}
            className={inputCls}
          />
        </BillingField>
      </div>

      <SupplierCreationDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onCreated={(s) => {
          reloadSuppliers();
          h("supplier_id", String(s.id));
          h("supplier_name", s.name);
        }}
      />
    </>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function PurchasePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const poIdFromUrl = searchParams.get("from_po");
  const type = "purchase";

  const [purchaseNo, setPurchaseNo] = useState("");
  const [purchaseDate, setPurchaseDate] = useState(new Date().toISOString().split("T")[0]);
  const [formState, setFormState] = useState<Record<string, any>>({});
  const [saving, setSaving] = useState(false);
  const [showFromPO, setShowFromPO] = useState(false);
  const [loadingPO, setLoadingPO] = useState(false);

  const [subTotal, setSubTotal] = useState(0);
  const [taxAmount, setTaxAmount] = useState(0);
  const [itemsTotal, setItemsTotal] = useState(0); // subTotal + tax, pre discount/adjustment (already tax_mode-aware from backend calc)
  const [grandTotal, setGrandTotal] = useState(0); // final total, owned by SummaryCard

  const [discountAmount, setDiscountAmount] = useState(0);
  const [adjustmentAmount, setAdjustmentAmount] = useState(0);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [successOpen, setSuccessOpen] = useState(false);
  const [savedPurchaseNo, setSavedPurchaseNo] = useState("");

  const getItemsRef = useRef<(() => PurchaseItemCreate[]) | null>(null);

  const loadNextPurchaseNo = () => {
    getNextPurchaseNo()
      .then((res) => setPurchaseNo(res.data?.data?.purchase_no ?? "PINV-0001"))
      .catch(() => {});
  };

  useEffect(() => {
    loadNextPurchaseNo();
  }, []);

  useEffect(() => {
    if (poIdFromUrl) handleLoadFromPO(Number(poIdFromUrl));
  }, [poIdFromUrl]);

  const handleFormChange = (key: string, value: any) =>
    setFormState((prev) => ({ ...prev, [key]: value }));

  const handleLoadFromPO = async (poId: number) => {
    setLoadingPO(true);
    try {
      const res = await getPurchaseFromPO(poId);
      const prefill = res.data?.data;
      if (!prefill) { toast.error("Purchase Order not found"); return; }
      setFormState((prev) => ({
        ...prev,
        supplier_id: prefill.supplier_id,
        supplier_name: prefill.supplier_name,
        phone: prefill.phone,
        currency: prefill.currency,
        tax_mode: prefill.tax_mode,
        purchase_order_id: prefill.purchase_order_id,
        purchase_order_no: prefill.purchase_order_no,
      }));
      toast.success(`Loaded from Purchase Order ${prefill.purchase_order_no}`);
    } catch {
      toast.error("Failed to load Purchase Order");
    } finally {
      setLoadingPO(false);
    }
  };

  const handleSaveClick = () => {
    if (!formState.supplier_id) { toast.error("Please select a Supplier"); return; }
    const items = getItemsRef.current ? getItemsRef.current() : [];
    if (items.filter((i) => i.product_id && i.product_id !== 0).length === 0) {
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

  const handleConfirmedSave = async () => {
    setConfirmOpen(false);
    setSaving(true);

    const items = getItemsRef.current ? getItemsRef.current() : [];
    const validItems = items.filter((i) => i.product_id && i.product_id !== 0);

    const splits: { id: number; mode: string; amount: number }[] =
      formState.payments || [];

    try {
      const payload: PurchaseCreate = {
        supplier_id: Number(formState.supplier_id),
        invoice_number: formState.invoice_number || undefined,
        invoice_date: formState.invoice_date || undefined,
        purchase_date: purchaseDate,
        purchase_order_id: formState.purchase_order_id ? Number(formState.purchase_order_id) : undefined,
        purchase_order_no: formState.purchase_order_no || undefined,
        employee_id: formState.employee_id ? Number(formState.employee_id) : undefined,
        stock_location_id: formState.stock_location_id ? Number(formState.stock_location_id) : undefined,
        currency: formState.currency || "INR",
        tax_mode: formState.tax_mode || "exclusive",
        payment_method:
          splits.length > 1 ? "MULTIPLE"
            : splits.length === 1 ? splits[0].mode
              : (formState.payment_method || "CREDIT"),
        adjustment_amount: adjustmentAmount,
        narration: formState.narration || undefined,
        items: validItems,
      };

      await createPurchase(payload);

      const savedNo = purchaseNo;
      setSavedPurchaseNo(savedNo);
      setSuccessOpen(true);

      setFormState({});
      setPurchaseDate(new Date().toISOString().split("T")[0]);
      setSubTotal(0);
      setTaxAmount(0);
      setItemsTotal(0);
      setGrandTotal(0);
      setDiscountAmount(0);
      setAdjustmentAmount(0);
      loadNextPurchaseNo();
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Failed to create Purchase");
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
        <Breadcrumb type="purchase" />
        <ModuleTabs type="inventory" />

        <div className="bg-white rounded-xl shadow">
          <BillingHeaderCard
            type="purchase"
            onCreateClick={() => setShowFromPO(true)}
          />

          {loadingPO && (
            <div className="mx-4 mt-2 px-3 py-2 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-700">
              Loading Purchase Order data...
            </div>
          )}

          <div className="p-4 space-y-4">
            <PurchaseForm
              formState={formState}
              onFormChange={handleFormChange}
              purchaseNo={purchaseNo}
              purchaseDate={purchaseDate}
              onDateChange={setPurchaseDate}
            />

            {/* Tax mode toggle */}
            <div className="flex items-center gap-4 text-sm">
              <span className="text-gray-500 font-medium">Purchase Rate Is</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleFormChange("tax_mode", "exclusive")}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                    formState.tax_mode !== "inclusive"
                      ? "bg-blue-600 text-white"
                      : "border border-gray-300 text-gray-600"
                  }`}
                >
                  Tax Excluded
                </button>
                <button
                  onClick={() => handleFormChange("tax_mode", "inclusive")}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                    formState.tax_mode === "inclusive"
                      ? "bg-blue-600 text-white"
                      : "border border-gray-300 text-gray-600"
                  }`}
                >
                  Tax Included
                </button>
              </div>
            </div>

            <ProductTable
              type="purchase"
              onGetItems={(fn) => { getItemsRef.current = fn; }}
              onTotalChange={setItemsTotal}
              onSubTotalChange={setSubTotal}
              onTaxChange={setTaxAmount}
            />

            <div className="grid grid-cols-12 gap-4 border border-gray-200 rounded-xl p-3 bg-[#ebf2fe]">
              <div className="col-span-7">
                <PaymentSection
                  type={type}
                  saleTotal={grandTotal}
                  paymentMethod={formState.payment_method || "CREDIT"}
                  onPaymentMethodChange={(m) => handleFormChange("payment_method", m)}
                  payments={formState.payments || []}
                  onPaymentsChange={(p) => handleFormChange("payments", p)}
                  narration={formState.narration || ""}
                  onNarrationChange={(n) => handleFormChange("narration", n)}
                />
              </div>
              <div className="col-span-5">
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
          </div>

          {/* Footer */}
          <div className="border-t border-gray-200 px-4 py-3 flex items-center justify-between bg-gray-50 rounded-b-xl">
            <div className="space-y-0.5">
              <p className="text-sm font-medium text-gray-700">Grand Total : INR {grandTotal.toFixed(2)}</p>
              <p className="text-xs text-gray-400">Tax Amount : INR {taxAmount.toFixed(2)}</p>
            </div>
            <div className="flex items-center gap-2">
              <button className="px-4 h-9 rounded-lg border border-gray-300 text-gray-600 text-sm hover:bg-gray-50 transition-colors">
                Print Barcode Label
              </button>
              <button
                onClick={handleReset}
                className="px-4 h-9 rounded-lg bg-gray-700 text-white text-sm hover:bg-gray-800 transition-colors"
              >
                Reset
              </button>
              <button className="px-4 h-9 rounded-lg border border-blue-600 text-blue-600 text-sm hover:bg-blue-50 transition-colors">
                Save &amp; Print
              </button>
              <button
                onClick={handleSaveClick}
                disabled={saving}
                className="px-6 h-9 rounded-lg bg-blue-600 text-white text-sm hover:bg-blue-700 disabled:opacity-60 transition-colors"
              >
                {saving ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
        </div>
      </div>

      <CreateFromPOModal
        open={showFromPO}
        onClose={() => setShowFromPO(false)}
        onSelect={handleLoadFromPO}
      />

      <DeleteConfirmPopup
        open={confirmOpen}
        title="Save Purchase Invoice"
        message={`Are you sure you want to save Purchase Invoice ${purchaseNo || ""}?`}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmedSave}
        successOpen={successOpen}
        successMessage={`✓ Purchase Invoice ${savedPurchaseNo} saved! Stock has been updated.`}
        successDuration={3000}
        onSuccessClose={() => {
          setSuccessOpen(false);
          navigate("/inventory/purchase");
        }}
      />
    </Layout>
  );
}