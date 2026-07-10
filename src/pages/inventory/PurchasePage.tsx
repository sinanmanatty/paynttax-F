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
import RightDrawer from "../../components/common/RightDrawer";
import CustomerForm from "../../components/creation/CustomerForm";

import {
  createPurchase,
  getNextPurchaseNo,
  getPurchaseFromPO,
  type PurchaseCreate,
  type PurchaseItemCreate,
} from "../../services/inventory/purchaseService";
import {
  getAllSuppliers,
  createSupplier,
} from "../../services/creations/supplierService";
import { getEmployees } from "../../services/creations/employeeService";
import { getAllBranches } from "../../services/creations/branchService";

// ─── Labelled field wrapper ───────────────────────────────────────────────────

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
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
  if (!open) return null;
  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-xl p-6 w-80 space-y-4">
        <h3 className="text-base font-semibold text-gray-800">
          Create Purchase From PO
        </h3>
        <p className="text-sm text-gray-500">
          Enter the Purchase Order ID to pre-fill the form.
        </p>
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
            onClick={() => {
              if (poId) {
                onSelect(Number(poId));
                onClose();
              }
            }}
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
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [newFormData, setNewFormData] = useState<any>(null);
  const [saving, setSaving] = useState(false);

  const h = (key: string, val: any) => onFormChange(key, val);

  const loadSuppliers = () => {
    getAllSuppliers()
      .then((res) => {
        const raw = res?.data?.data ?? res?.data ?? [];
        setSuppliers(
          raw.map((s: any) => ({
            id: s.id,
            name:
              s.name ?? s.ledger_name ?? s.supplier_name ?? `Supplier #${s.id}`,
          })),
        );
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadSuppliers();
    getEmployees()
      .then((res) => {
        const raw = res?.data?.data ?? res?.data ?? [];
        setEmployees(
          raw.map((e: any) => ({
            id: e.id,
            name: e.name ?? e.employee_name ?? `Employee #${e.id}`,
          })),
        );
      })
      .catch(() => {});
    getAllBranches()
      .then((res) => {
        const raw = res?.data?.data ?? res?.data ?? [];
        setBranches(
          raw.map((b: any) => ({
            id: b.id,
            name: b.name ?? b.branch_name ?? `Branch #${b.id}`,
          })),
        );
      })
      .catch(() => {});
  }, []);

  // Auto-fill supplier when prefilled from PO
  useEffect(() => {
    if (formState.supplier_id && suppliers.length > 0) {
      const found = suppliers.find(
        (s) => String(s.id) === String(formState.supplier_id),
      );
      if (found) h("supplier_name", found.name);
    }
  }, [formState.supplier_id, suppliers]);

  const handleCreateSupplier = async () => {
    if (!newFormData) return;
    setSaving(true);
    try {
      const payload = {
        ledger_name: newFormData?.ledger_name || "",
        ledger_code: newFormData?.ledger_code || "",
        ledger_local_name: newFormData?.ledger_local_name || "",
        account_group: newFormData?.account_group || "SUNDRY CREDITORS",
        maintain_billwise: newFormData?.maintain_billwise || false,
        is_customer: newFormData?.is_customer || false,
        is_vendor: newFormData?.is_vendor || false,
        opening_type: newFormData?.opening_type || "Credit",
        opening_balance: Number(newFormData?.opening_balance || 0),
        phone_number: newFormData?.phone_number || "",
        pricelist: newFormData?.pricelist || "",
        sub_ledger: newFormData?.sub_ledger || false,
        address: newFormData?.address || "",
        local_address: newFormData?.local_address || "",
        trn: newFormData?.trn || "",
        zipcode: newFormData?.zipcode || "",
        phone: newFormData?.phone || "",
        mobile: newFormData?.mobile || "",
        email: newFormData?.email || "",
        country: newFormData?.country || "",
        state: newFormData?.state || "",
        status: newFormData?.status || "Active",
      };
      const res = await createSupplier(payload);
      const newId = res?.data?.data?.id;
      loadSuppliers();
      setDrawerOpen(false);
      setNewFormData(null);
      if (newId) {
        h("supplier_id", String(newId));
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
      <div className="grid grid-cols-5 gap-4">
        {/* Row 1 — meta */}
        <Field label="Purchase No">
          <input
            readOnly
            value={purchaseNo || "—"}
            className={`${inputCls} bg-gray-50 text-gray-500 cursor-not-allowed`}
          />
        </Field>

        <Field label="Purchase Date">
          <input
            type="date"
            value={purchaseDate}
            onChange={(e) => onDateChange(e.target.value)}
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
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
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
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Phone Number">
          <input
            value={formState.phone || ""}
            onChange={(e) => h("phone", e.target.value)}
            placeholder="Phone Number"
            className={inputCls}
          />
        </Field>

        {/* Row 2 — supplier */}

        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-gray-500">
              Vendor Name *
            </label>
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
              const found = suppliers.find(
                (s) => String(s.id) === e.target.value,
              );
              h("supplier_id", e.target.value);
              h("supplier_name", found?.name || "");
            }}
            className={selectCls}
          >
            <option value="">Select Supplier</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <Field label="Invoice Number">
          <input
            value={formState.invoice_number || ""}
            onChange={(e) => h("invoice_number", e.target.value)}
            placeholder="Supplier Invoice No"
            className={inputCls}
          />
        </Field>

        <Field label="Invoice Date">
          <input
            type="date"
            value={formState.invoice_date || ""}
            onChange={(e) => h("invoice_date", e.target.value)}
            className={inputCls}
          />
        </Field>

        {/* Row 3 — PO reference */}
        <Field label="Purchase Order No">
          <input
            value={formState.purchase_order_no || ""}
            onChange={(e) => h("purchase_order_no", e.target.value)}
            placeholder="Linked PO Number"
            className={inputCls}
          />
        </Field>

        <Field label="Purchase Order Date">
          <input
            type="date"
            value={formState.purchase_order_date || ""}
            onChange={(e) => h("purchase_order_date", e.target.value)}
            className={inputCls}
          />
        </Field>
      </div>

      {/* New Supplier Drawer */}
      <RightDrawer
        open={drawerOpen}
        onClose={() => {
          setDrawerOpen(false);
          setNewFormData(null);
        }}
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

export default function PurchasePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const poIdFromUrl = searchParams.get("from_po");

  const [purchaseNo, setPurchaseNo] = useState("");
  const [purchaseDate, setPurchaseDate] = useState(
    new Date().toISOString().split("T")[0],
  );
  const [formState, setFormState] = useState<Record<string, any>>({});
  const [saving, setSaving] = useState(false);
  const [showFromPO, setShowFromPO] = useState(false);
  const [loadingPO, setLoadingPO] = useState(false);

  // ── Totals ────────────────────────────────────────────────────────────────
  const [subTotal, setSubTotal] = useState(0);
  const [taxAmount, setTaxAmount] = useState(0);
  const [grandTotal, setGrandTotal] = useState(0);

  // ── Popups ────────────────────────────────────────────────────────────────
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [successOpen, setSuccessOpen] = useState(false);
  const [savedPurchaseNo, setSavedPurchaseNo] = useState("");

  const getItemsRef = useRef<(() => PurchaseItemCreate[]) | null>(null);

  // ── Load next purchase number ─────────────────────────────────────────────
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

  // ── Load from PO ──────────────────────────────────────────────────────────
  const handleLoadFromPO = async (poId: number) => {
    setLoadingPO(true);
    try {
      const res = await getPurchaseFromPO(poId);
      const prefill = res.data?.data;
      if (!prefill) {
        toast.error("Purchase Order not found");
        return;
      }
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

  // ── Save button → validate → confirm popup ────────────────────────────────
  const handleSaveClick = () => {
    if (!formState.supplier_id) {
      toast.error("Please select a Supplier");
      return;
    }
    const items = getItemsRef.current ? getItemsRef.current() : [];
    const validItems = items.filter((i) => i.product_id && i.product_id !== 0);
    if (validItems.length === 0) {
      toast.error("Please add at least one item");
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
      const payload: PurchaseCreate = {
        supplier_id: Number(formState.supplier_id),
        invoice_number: formState.invoice_number || undefined,
        invoice_date: formState.invoice_date || undefined,
        purchase_date: purchaseDate,
        purchase_order_id: formState.purchase_order_id
          ? Number(formState.purchase_order_id)
          : undefined,
        purchase_order_no: formState.purchase_order_no || undefined,
        employee_id: formState.employee_id
          ? Number(formState.employee_id)
          : undefined,
        stock_location_id: formState.stock_location_id
          ? Number(formState.stock_location_id)
          : undefined,
        currency: formState.currency || "INR",
        tax_mode: formState.tax_mode || "exclusive",
        payment_method: formState.payment_method || "CREDIT",
        adjustment_amount: Number(formState.adjustment_amount || 0),
        narration: formState.narration || undefined,
        items: validItems,
      };

      await createPurchase(payload);

      const savedNo = purchaseNo;
      setSavedPurchaseNo(savedNo);
      setSuccessOpen(true);

      // Reset form + load next number
      setFormState({});
      setPurchaseDate(new Date().toISOString().split("T")[0]);
      setSubTotal(0);
      setTaxAmount(0);
      setGrandTotal(0);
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
    setGrandTotal(0);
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
            {/* All form fields */}
            <PurchaseForm
              formState={formState}
              onFormChange={handleFormChange}
              purchaseNo={purchaseNo}
              purchaseDate={purchaseDate}
              onDateChange={setPurchaseDate}
            />

            {/* Tax mode + Currency */}
            <div className="flex items-center gap-4 text-sm">
              <span className="text-gray-500 font-medium">
                Purchase Rate Is
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleFormChange("tax_mode", "exclusive")}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors
                    ${
                      formState.tax_mode !== "inclusive"
                        ? "bg-blue-600 text-white"
                        : "border border-gray-300 text-gray-600"
                    }`}
                >
                  Tax Excluded
                </button>
                <button
                  onClick={() => handleFormChange("tax_mode", "inclusive")}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors
                    ${
                      formState.tax_mode === "inclusive"
                        ? "bg-blue-600 text-white"
                        : "border border-gray-300 text-gray-600"
                    }`}
                >
                  Tax Included
                </button>
              </div>
            </div>

            {/* Product table — connected to page */}
            <ProductTable
              type="purchase"
              onGetItems={(fn) => {
                getItemsRef.current = fn;
              }}
              onTotalChange={setGrandTotal}
              onSubTotalChange={setSubTotal}
              onTaxChange={setTaxAmount}
            />

            <div className="grid grid-cols-12 gap-4 border border-gray-200 rounded-xl p-3 bg-[#ebf2fe]">
              <div className="col-span-7">
                <PaymentSection type="purchase" />
              </div>
              <div className="col-span-5">
                <SummaryCard
                  type="purchase"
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
              <p className="text-sm font-medium text-gray-700">
                Grand Total : INR {grandTotal.toFixed(2)}
              </p>
              <p className="text-xs text-gray-400">
                Tax Amount : INR {taxAmount.toFixed(2)}
              </p>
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

      {/* Create From PO Modal */}
      <CreateFromPOModal
        open={showFromPO}
        onClose={() => setShowFromPO(false)}
        onSelect={handleLoadFromPO}
      />

      {/* Confirm + Success — same DeleteConfirmPopup pattern */}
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
