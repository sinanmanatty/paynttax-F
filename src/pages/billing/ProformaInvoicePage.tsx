import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";

import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import ProductTable from "../../components/Billing/ProductTable";
import PaymentSection from "../../components/Billing/PaymentSection";
import SummaryCard from "../../components/Billing/SummaryCard";
import DeleteConfirmPopup from "../../components/common/DeleteConfirmPopup";
import RightDrawer from "../../components/common/RightDrawer";
import CustomerForm from "../../components/creation/CustomerForm";

import {
  createProforma,
  getNextProformaNo,
  type ProformaCreate,
  type ProformaItemCreate,
} from "../../services/billing/proformaInvoiceServic";
import { getAllCustomers, createCustomer } from "../../services/creations/customerService";
import { getEmployees } from "../../services/creations/employeeService";
import { getAllBranches } from "../../services/creations/branchService";
import type { PurchaseOrderItemCreate } from "../../services/inventory/purchaseOrderService";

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

// ─── Proforma Invoice Form ────────────────────────────────────────────────────

interface ProformaFormProps {
  formState:    Record<string, any>;
  onFormChange: (key: string, value: any) => void;
  proformaNo:   string;
  proformaDate: string;
  onDateChange: (d: string) => void;
}

function ProformaForm({
  formState, onFormChange, proformaNo, proformaDate, onDateChange,
}: ProformaFormProps) {

  const [customers,   setCustomers]   = useState<any[]>([]);
  const [employees,   setEmployees]   = useState<any[]>([]);
  const [branches,    setBranches]    = useState<any[]>([]);
  const [drawerOpen,  setDrawerOpen]  = useState(false);
  const [newFormData, setNewFormData] = useState<any>(null);
  const [saving,      setSaving]      = useState(false);

  const h = (key: string, val: any) => onFormChange(key, val);

  const loadCustomers = () => {
    getAllCustomers()
      .then((res) => {
        const raw = res?.data?.data ?? res?.data ?? [];
        setCustomers(
          raw.map((c: any) => ({
            id:    c.id,
            name:  c.name ?? c.ledger_name ?? c.customer_name ?? `Customer #${c.id}`,
            trn:   c.trn ?? c.trn_no ?? "",
            phone: c.phone ?? c.mobile ?? c.phone_number ?? "",
            email: c.email ?? "",
          }))
        );
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadCustomers();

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

  // Auto-fill TRN / phone / email when customer is selected
  const handleCustomerChange = (id: string) => {
    const found = customers.find((c) => String(c.id) === id);
    h("customer_id",   id);
    h("customer_name", found?.name  || "");
    h("trn_no",        found?.trn   || "");
    h("phone",         found?.phone || "");
    h("email",         found?.email || "");
  };

  // Auto-fill branch_name when branch is selected
  const handleBranchChange = (id: string) => {
    const found = branches.find((b) => String(b.id) === id);
    h("branch_id",   id);
    h("branch_name", found?.name || "");
  };

  // Create new customer from drawer
  const handleCreateCustomer = async () => {
    if (!newFormData) return;
    setSaving(true);
    try {
      const payload = {
        ledger_name:       newFormData?.ledger_name       || "",
        ledger_code:       newFormData?.ledger_code       || "",
        ledger_local_name: newFormData?.ledger_local_name || "",
        account_group:     newFormData?.account_group     || "SUNDRY DEBTORS",
        maintain_billwise: newFormData?.maintain_billwise  || false,
        is_customer:       true,
        is_vendor:         newFormData?.is_vendor          || false,
        opening_type:      newFormData?.opening_type       || "Debit",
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

      const res   = await createCustomer(payload);
      const newId = res?.data?.data?.id;
      loadCustomers();
      setDrawerOpen(false);
      setNewFormData(null);
      if (newId) {
        h("customer_id",   String(newId));
        h("customer_name", payload.ledger_name);
        h("trn_no",        payload.trn);
        h("phone",         payload.phone || payload.mobile);
        h("email",         payload.email);
      }
    } catch (err: any) {
      alert(err?.response?.data?.detail || "Failed to create customer");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="grid grid-cols-4 gap-4">

        {/* Row 1 */}
        <Field label="Proforma No">
          <input
            readOnly
            value={proformaNo || "—"}
            className={`${inputCls} bg-gray-50 text-gray-500 cursor-not-allowed`}
          />
        </Field>

        <Field label="Proforma Date">
          <input
            type="date"
            value={proformaDate}
            onChange={(e) => onDateChange(e.target.value)}
            className={inputCls}
          />
        </Field>

        <Field label="Stock Location (Branch)">
          <select
            value={formState.branch_id || ""}
            onChange={(e) => handleBranchChange(e.target.value)}
            className={selectCls}
          >
            <option value="">Select Branch</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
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

        {/* Row 2 — customer */}
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-gray-500">Customer *</label>
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="flex items-center gap-1 text-[#0146AD] text-xs font-medium hover:opacity-80 transition-opacity"
            >
              <span className="text-base leading-none">+</span> New Customer
            </button>
          </div>
          <select
            value={formState.customer_id || ""}
            onChange={(e) => handleCustomerChange(e.target.value)}
            className={selectCls}
          >
            <option value="">Select Customer</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>

        <Field label="Phone">
          <input
            value={formState.phone || ""}
            onChange={(e) => h("phone", e.target.value)}
            placeholder="Phone Number"
            className={inputCls}
          />
        </Field>

        <Field label="TRN No">
          <input
            value={formState.trn_no || ""}
            onChange={(e) => h("trn_no", e.target.value)}
            placeholder="Tax Reg No"
            className={inputCls}
          />
        </Field>

        {/* Proforma-specific: advance payment */}
        <Field label="Advance Amount">
          <input
            type="number"
            min={0}
            value={formState.advance_amount ?? ""}
            onChange={(e) => h("advance_amount", e.target.value)}
            placeholder="0.00"
            className={inputCls}
          />
        </Field>

      </div>

      {/* New Customer Drawer */}
      <RightDrawer
        open={drawerOpen}
        onClose={() => { setDrawerOpen(false); setNewFormData(null); }}
        title="Create Customer"
        submitLabel={saving ? "CREATING..." : "CREATE"}
        onSubmit={handleCreateCustomer}
      >
        <CustomerForm
          formType="customer"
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

export default function ProformaInvoicePage() {

  const navigate = useNavigate();
  const type = "proforma_invoice";

  const [proformaNo,   setProformaNo]   = useState("");
  const [proformaDate, setProformaDate] = useState(new Date().toISOString().split("T")[0]);
  const [formState,    setFormState]    = useState<Record<string, any>>({});
  const [saving,       setSaving]       = useState(false);

  // ── Totals ────────────────────────────────────────────────────────────────
  const [subTotal,   setSubTotal]   = useState(0);
  const [taxAmount,  setTaxAmount]  = useState(0);
  const [grandTotal, setGrandTotal] = useState(0);

  // ── Popups ────────────────────────────────────────────────────────────────
  const [confirmOpen,     setConfirmOpen]     = useState(false);
  const [successOpen,     setSuccessOpen]     = useState(false);
  const [savedProformaNo, setSavedProformaNo] = useState("");

  const getItemsRef = useRef<(() => PurchaseOrderItemCreate[]) | null>(null);

  // ── Load next proforma number ─────────────────────────────────────────────
  const loadNextNo = () => {
    getNextProformaNo()
      .then((res) => setProformaNo(res.data?.data?.proforma_no ?? "PRO-0001"))
      .catch(() => {});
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
    const items      = getItemsRef.current ? getItemsRef.current() : [];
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

    const items      = getItemsRef.current ? getItemsRef.current() : [];
    const validItems = items.filter((i) => i.product_id && i.product_id !== 0);

    try {
      const payload: ProformaCreate = {
        customer_id:       Number(formState.customer_id),
        customer_name:     formState.customer_name  || undefined,
        trn_no:            formState.trn_no         || undefined,
        phone:             formState.phone          || undefined,
        email:             formState.email          || undefined,
        employee_id:       formState.employee_id    ? Number(formState.employee_id)  : undefined,
        branch_id:         formState.branch_id      ? Number(formState.branch_id)    : undefined,
        branch_name:       formState.branch_name    || undefined,
        currency:          formState.currency       || "INR",
        tax_mode:          formState.tax_mode       || "exclusive",
        payment_method:    formState.payment_method || "CASH",   // ✅ now filled by PaymentSection
        advance_amount:    formState.advance_amount ? Number(formState.advance_amount) : 0,
        discount_amount:   0,
        adjustment_amount: 0,
        narration:         formState.narration      || undefined, // ✅ now filled by PaymentSection
        items: validItems.map((i): ProformaItemCreate => ({
          product_id:   i.product_id,
          product_name: i.product_name,
          product_code: i.product_code,
          qty:          i.qty,
          unit:         i.unit,
          rate:         i.rate,
          discount_pct: i.discount_pct,
          tax_pct:      i.tax_pct,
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
      <div className="space-y-2">

        <Breadcrumb type={type} />
        <ModuleTabs type="billing" />

        <div className="bg-white rounded-xl shadow">

          <BillingHeaderCard type={type} />

          <div className="p-4 space-y-4">

            <ProformaForm
              formState={formState}
              onFormChange={handleFormChange}
              proformaNo={proformaNo}
              proformaDate={proformaDate}
              onDateChange={setProformaDate}
            />

            {/* Tax mode toggle */}
            <div className="flex items-center gap-4 text-sm">
              <span className="text-gray-500 font-medium">Rate Is</span>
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
              type={type}
              onGetItems={(fn) => { getItemsRef.current = fn; }}
              onTotalChange={setGrandTotal}
              onSubTotalChange={setSubTotal}
              onTaxChange={setTaxAmount}
            />

            {/* ✅ UPDATED — PaymentSection fully wired to formState.
                type="quotation" keeps the same UI config as before
                (single payment method + narration, no multiple mode).
                payment_method → proforma.payment_method
                narration      → proforma.narration               */}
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
                  type="quotation"
                  subTotal={subTotal}
                  taxAmount={taxAmount}
                  grandTotal={grandTotal}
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

      <DeleteConfirmPopup
        open={confirmOpen}
        title="Save Proforma Invoice"
        message={`Are you sure you want to save Proforma Invoice ${proformaNo || ""}?`}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmedSave}
        successOpen={successOpen}
        successMessage={`✓ Proforma Invoice ${savedProformaNo} created successfully!`}
        successDuration={3000}
        onSuccessClose={() => { setSuccessOpen(false); navigate("/billing/proforma"); }}
      />

    </Layout>
  );
}