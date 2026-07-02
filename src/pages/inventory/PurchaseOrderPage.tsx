import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";

import Layout            from "../../components/layout/Layout";
import Breadcrumb        from "../../components/common/Breadcrumb";
import ModuleTabs        from "../../components/common/ModuleTabs";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import ProductTable      from "../../components/Billing/ProductTable";
import PaymentSection    from "../../components/Billing/PaymentSection";
import SummaryCard       from "../../components/Billing/SummaryCard";
import DeleteConfirmPopup from "../../components/common/DeleteConfirmPopup";

import {
  createPurchaseOrder,
  getNextOrderNo,
  type PurchaseOrderCreate,
  type PurchaseOrderItemCreate,
} from "../../services/inventory/purchaseOrderService";
import { getAllSuppliers, createSupplier } from "../../services/creations/supplierService";
import { getEmployees }   from "../../services/creations/employeeService";
import { getAllBranches }  from "../../services/creations/branchService";
import RightDrawer   from "../../components/common/RightDrawer";
import CustomerForm  from "../../components/creation/CustomerForm";

// ─── Labelled field wrapper ───────────────────────────────────────────────────

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-xs font-medium text-gray-500">{label}</label>
      {children}
    </div>
  );
}

const inputCls =
  "w-full h-9 px-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-blue-500 bg-white placeholder:text-gray-400";
const selectCls =
  "w-full h-9 px-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-blue-500 bg-white text-gray-700";

// ─── Purchase Order Form ──────────────────────────────────────────────────────

interface POFormProps {
  formState:    Record<string, any>;
  onFormChange: (key: string, value: any) => void;
}

function PurchaseOrderForm({ formState, onFormChange }: POFormProps) {
  const [suppliers,   setSuppliers]   = useState<any[]>([]);
  const [employees,   setEmployees]   = useState<any[]>([]);
  const [branches,    setBranches]    = useState<any[]>([]);
  const [drawerOpen,  setDrawerOpen]  = useState(false);
  const [newFormData, setNewFormData] = useState<any>(null);
  const [saving,      setSaving]      = useState(false);

  const h = (key: string, val: any) => onFormChange(key, val);

  const loadSuppliers = () => {
    getAllSuppliers()
      .then((res) => {
        const raw = res?.data?.data ?? res?.data ?? [];
        setSuppliers(
          raw.map((s: any) => ({
            id:   s.id,
            name: s.name ?? s.ledger_name ?? s.supplier_name ?? `Supplier #${s.id}`,
          }))
        );
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadSuppliers();

    getEmployees()
      .then((res) => {
        const raw = res?.data?.data ?? res?.data ?? [];
        setEmployees(raw.map((e: any) => ({
          id:   e.id,
          name: e.name ?? e.employee_name ?? `Employee #${e.id}`,
        })));
      })
      .catch(() => {});

    getAllBranches()
      .then((res) => {
        const raw = res?.data?.data ?? res?.data ?? [];
        setBranches(raw.map((b: any) => ({
          id:   b.id,
          name: b.name ?? b.branch_name ?? `Branch #${b.id}`,
        })));
      })
      .catch(() => {});
  }, []);

  const handleCreateSupplier = async () => {
    if (!newFormData) return;
    setSaving(true);
    try {
      const payload = {
        ledger_name:       newFormData?.ledger_name       || "",
        ledger_code:       newFormData?.ledger_code       || "",
        ledger_local_name: newFormData?.ledger_local_name || "",
        account_group:     newFormData?.account_group     || "SUNDRY CREDITORS",
        maintain_billwise: newFormData?.maintain_billwise  || false,
        is_customer:       newFormData?.is_customer        || false,
        is_vendor:         newFormData?.is_vendor          || false,
        opening_type:      newFormData?.opening_type       || "Credit",
        opening_balance:   Number(newFormData?.opening_balance || 0),
        phone_number:      newFormData?.phone_number       || "",
        pricelist:         newFormData?.pricelist          || "",
        sub_ledger:        newFormData?.sub_ledger         || false,
        address:           newFormData?.address            || "",
        local_address:     newFormData?.local_address      || "",
        trn:               newFormData?.trn                || "",
        zipcode:           newFormData?.zipcode            || "",
        phone:             newFormData?.phone              || "",
        mobile:            newFormData?.mobile             || "",
        email:             newFormData?.email              || "",
        country:           newFormData?.country            || "",
        state:             newFormData?.state              || "",
        status:            newFormData?.status             || "Active",
      };

      const res = await createSupplier(payload);
      const newId = res?.data?.data?.id;
      loadSuppliers();
      setDrawerOpen(false);
      setNewFormData(null);
      if (newId) {
        h("supplier_id",   String(newId));
        h("supplier_name", payload.ledger_name);
      }
    } catch (err: any) {
      alert(err?.response?.data?.detail || "Failed to create supplier");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="grid grid-cols-4 gap-4">

        {/* Row 1 */}
        <Field label="Order No">
          <input
            readOnly
            value={formState.order_no || "—"}
            className={`${inputCls} bg-gray-50 text-gray-500 cursor-not-allowed`}
          />
        </Field>

        <Field label="Order Date">
          <input
            type="date"
            value={formState.order_date || ""}
            onChange={(e) => h("order_date", e.target.value)}
            className={inputCls}
          />
        </Field>

        <Field label="Employee">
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
        </Field>

        <Field label="Stock Location (Branch)">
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
        </Field>

        {/* Row 2 — Vendor with New Supplier button */}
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
              h("supplier_id",   e.target.value);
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

        <Field label="Phone Number">
          <input
            value={formState.phone || ""}
            onChange={(e) => h("phone", e.target.value)}
            placeholder="Phone Number"
            className={inputCls}
          />
        </Field>

        <Field label="Delivery Date">
          <input
            type="date"
            value={formState.delivery_date || ""}
            onChange={(e) => h("delivery_date", e.target.value)}
            className={inputCls}
          />
        </Field>

      </div>

      {/* New Supplier Drawer */}
      <RightDrawer
        open={drawerOpen}
        onClose={() => { setDrawerOpen(false); setNewFormData(null); }}
        title="Create Supplier"
        submitLabel={saving ? "CREATING..." : "CREATE"}
        onSubmit={handleCreateSupplier}
      >
        <CustomerForm
          formType="supplier"
          mode="create"
          initialData={null}
          setFormData={setNewFormData}
          onStatusChange={() => {}}
        />
      </RightDrawer>
    </>
  );
}


// ─── Page ─────────────────────────────────────────────────────────────────────

export default function PurchaseOrderPage() {

  const navigate = useNavigate();

  const [formState,  setFormState]  = useState<Record<string, any>>({
    order_date: new Date().toISOString().split("T")[0],
  });
  const [saving,     setSaving]     = useState(false);
  const [subTotal,   setSubTotal]   = useState(0);
  const [taxAmount,  setTaxAmount]  = useState(0);
  const [grandTotal, setGrandTotal] = useState(0);

  // ── Popup state ───────────────────────────────────────────────────────────
  const [confirmOpen,  setConfirmOpen]  = useState(false);   // "Are you sure?"
  const [successOpen,  setSuccessOpen]  = useState(false);   // "Saved!"
  const [savedOrderNo, setSavedOrderNo] = useState("");      // show in success

  const getItemsRef = useRef<(() => PurchaseOrderItemCreate[]) | null>(null);

  // ── Load next order number ────────────────────────────────────────────────
  const loadNextOrderNo = () => {
    getNextOrderNo()
      .then((res) => {
        const order_no = res.data?.data?.order_no ?? "PO-0001";
        setFormState((prev) => ({ ...prev, order_no }));
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadNextOrderNo();
  }, []);

  const handleFormChange = (key: string, value: any) =>
    setFormState((prev) => ({ ...prev, [key]: value }));

  // ── Save button click → open confirm popup ────────────────────────────────
  const handleSaveClick = () => {
    if (!formState.supplier_id) {
      toast.error("Please select a Supplier");
      return;
    }
    const items      = getItemsRef.current ? getItemsRef.current() : [];
    const validItems = items.filter((i) => i.product_id && i.product_id !== 0);
    if (validItems.length === 0) {
      toast.error("Please add at least one item");
      return;
    }
    setConfirmOpen(true);
  };

  // ── Confirmed → actually save ─────────────────────────────────────────────
  const handleConfirmedSave = async () => {
    setConfirmOpen(false);
    setSaving(true);

    const items      = getItemsRef.current ? getItemsRef.current() : [];
    const validItems = items.filter((i) => i.product_id && i.product_id !== 0);

    try {
      const payload: PurchaseOrderCreate = {
        supplier_id:       Number(formState.supplier_id),
        order_date:        formState.order_date,
        delivery_date:     formState.delivery_date     || undefined,
        employee_id:       formState.employee_id       ? Number(formState.employee_id)       : undefined,
        stock_location_id: formState.stock_location_id ? Number(formState.stock_location_id) : undefined,
        currency:          formState.currency          || "INR",
        tax_mode:          formState.tax_mode          || "exclusive",
        comment:           formState.comment           || undefined,
        narration:         formState.narration         || undefined,
        items:             validItems,
      };

      await createPurchaseOrder(payload);

      // ── Save success ──────────────────────────────────────────────────────
      const savedNo = formState.order_no || "PO";
      setSavedOrderNo(savedNo);
      setSuccessOpen(true);

      // Reset form for next order
      setFormState({ order_date: new Date().toISOString().split("T")[0] });
      setSubTotal(0);
      setTaxAmount(0);
      setGrandTotal(0);

      // ✅ Auto-load next order number immediately after save
      loadNextOrderNo();

    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Failed to create Purchase Order");
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    setFormState({ order_date: new Date().toISOString().split("T")[0] });
    setSubTotal(0);
    setTaxAmount(0);
    setGrandTotal(0);
  };

  return (
    <Layout>
      <div className="space-y-2">

        <Breadcrumb type="purchase_order" />
        <ModuleTabs type="inventory" />

        <div className="bg-white rounded-xl shadow">

          <BillingHeaderCard type="purchase_order" />

          <div className="p-4 space-y-4">

            <PurchaseOrderForm
              formState={formState}
              onFormChange={handleFormChange}
            />

            {/* Tax mode + Currency */}
            <div className="flex items-center gap-4 text-sm">
              <span className="text-gray-500 font-medium">Purchase Rate Is</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleFormChange("tax_mode", "exclusive")}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors
                    ${formState.tax_mode !== "inclusive"
                      ? "bg-blue-600 text-white"
                      : "border border-gray-300 text-gray-600"}`}
                >
                  Tax Excluded
                </button>
                <button
                  onClick={() => handleFormChange("tax_mode", "inclusive")}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors
                    ${formState.tax_mode === "inclusive"
                      ? "bg-blue-600 text-white"
                      : "border border-gray-300 text-gray-600"}`}
                >
                  Tax Included
                </button>
              </div>
            </div>

            <ProductTable
              type="purchase_order"
              onGetItems={(fn) => { getItemsRef.current = fn; }}
              onTotalChange={setGrandTotal}
              onSubTotalChange={setSubTotal}
              onTaxChange={setTaxAmount}
            />

            <div className="grid grid-cols-12 gap-4 border border-gray-200 rounded-xl p-3 bg-[#ebf2fe]">
              <div className="col-span-7">
                <PaymentSection type="purchase_order" />
              </div>
              <div className="col-span-5">
                <SummaryCard
                  type="purchase_order"
                  subTotal={subTotal}
                  taxAmount={taxAmount}
                  grandTotal={grandTotal}
                />
              </div>
            </div>

          </div>

          {/* Footer */}
          <div className="border-t border-gray-200 px-4 py-3 flex items-center justify-between bg-gray-50 rounded-b-xl">
            <span className="text-sm font-medium text-gray-700">
              Grand Total : INR {grandTotal.toFixed(2)}
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={handleReset}
                className="px-4 h-9 rounded-lg bg-gray-700 text-white text-sm hover:bg-gray-800 transition-colors"
              >
                Reset
              </button>
              <button
                className="px-4 h-9 rounded-lg border border-blue-600 text-blue-600 text-sm hover:bg-blue-50 transition-colors"
              >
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

      {/* ── Confirm popup + Success toast — both handled by DeleteConfirmPopup ── */}
      <DeleteConfirmPopup
        open={confirmOpen}
        title="Save Purchase Order"
        message={`Are you sure you want to save Purchase Order ${formState.order_no || ""}?`}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmedSave}
        successOpen={successOpen}
        successMessage={`✓ Purchase Order ${savedOrderNo} saved successfully!`}
        successDuration={3000}
        onSuccessClose={() => { setSuccessOpen(false); navigate("/inventory/purchase-order"); }}
      />



    </Layout>
  );
}