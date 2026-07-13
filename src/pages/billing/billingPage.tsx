import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";

import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import ProductTable, {
  type InitialItem,
} from "../../components/Billing/ProductTable";
import PaymentSection from "../../components/Billing/PaymentSection";
import SummaryCard from "../../components/Billing/SummaryCard";
import DeleteConfirmPopup from "../../components/common/DeleteConfirmPopup";
import RightDrawer from "../../components/common/RightDrawer";
import CustomerForm from "../../components/creation/CustomerForm";
import CreateInvoiceFromModal from "../../components/billing&inventory/Createinvoicefrommodal";

import {
  createInvoice,
  getNextInvoiceNo,
  type InvoiceCreate,
  type InvoiceItemCreate,
  type InvoiceSourceType,
} from "../../services/billing/invoiceService";
import { loadInvoiceFromSource } from "../../services/billing/Mergeinvoicesources";
import {
  getAllCustomers,
  createCustomer,
} from "../../services/creations/customerService";
import { getEmployees } from "../../services/creations/employeeService";
import { getAllBranches } from "../../services/creations/branchService";
import { updateKotStatus } from "../../services/creations/kotMasterService";
import type { PurchaseOrderItemCreate } from "../../services/inventory/purchaseOrderService";

type KotInvoiceState =
  | {
      source: "kot";
      kotIds: number[];
      kots: Record<string, any>[];
      items: InitialItem[];
      kotId?: number;
      kot?: Record<string, any>;
    }
  | {
      source: "kot-merge";
      kotIds: number[];
      kots: Record<string, any>[];
      items: InitialItem[];
    };

type PendingKotInvoice = {
  ids: number[];
  statusAfterSave: "billed";
};

function mapKotItemToInitialItem(item: Record<string, any>): InitialItem {
  return {
    product_id: item.product_id ?? undefined,
    product_name: item.product_name || "KOT Item",
    product_code: item.product_code || "",
    qty: Number(item.qty || 0),
    unit: item.unit || "Nos",
    rate: Number(item.rate || 0),
    discount_pct: Number(item.discount_pct || 0),
    tax_pct: Number(item.tax_pct || 0),
  };
}

function isValidInvoiceItem(item: PurchaseOrderItemCreate) {
  const hasProductId = Boolean(item.product_id && Number(item.product_id) !== 0);
  const hasNamedItem = Boolean(
    item.product_name && String(item.product_name).trim() && Number(item.qty || 0) > 0,
  );

  return hasProductId || hasNamedItem;
}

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

// ─── Sales Invoice Form ─────────────────────────────────────────────────────────

interface InvoiceFormProps {
  formState: Record<string, any>;
  onFormChange: (key: string, value: any) => void;
  invoiceNo: string;
  invoiceDate: string;
  onDateChange: (d: string) => void;
}

function InvoiceForm({
  formState,
  onFormChange,
  invoiceNo,
  invoiceDate,
  onDateChange,
}: InvoiceFormProps) {
  const [customers, setCustomers] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [newFormData, setNewFormData] = useState<any>(null);
  const [saving, setSaving] = useState(false);

  const h = (key: string, val: any) => onFormChange(key, val);

  const loadCustomers = () => {
    getAllCustomers()
      .then((res) => {
        const raw = res?.data?.data ?? res?.data ?? [];
        setCustomers(
          raw.map((c: any) => ({
            id: c.id,
            name:
              c.name ?? c.ledger_name ?? c.customer_name ?? `Customer #${c.id}`,
            trn: c.trn ?? c.trn_no ?? "",
            phone: c.phone ?? c.mobile ?? c.phone_number ?? "",
            email: c.email ?? "",
          })),
        );
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadCustomers();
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

  // Auto-fill when customer selected
  const handleCustomerChange = (id: string) => {
    const found = customers.find((c) => String(c.id) === id);
    h("customer_id", id);
    h("customer_name", found?.name || "");
    h("trn_no", found?.trn || "");
    h("phone", found?.phone || "");
    h("email", found?.email || "");
  };

  const handleBranchChange = (id: string) => {
    const found = branches.find((b) => String(b.id) === id);
    h("branch_id", id);
    h("branch_name", found?.name || "");
  };

  const handleCreateCustomer = async () => {
    if (!newFormData) return;
    setSaving(true);
    try {
      const payload = {
        ledger_name: newFormData?.ledger_name || "",
        ledger_code: newFormData?.ledger_code || "",
        ledger_local_name: newFormData?.ledger_local_name || "",
        account_group: newFormData?.account_group || "SUNDRY DEBTORS",
        maintain_billwise: newFormData?.maintain_billwise || false,
        is_customer: true,
        is_vendor: newFormData?.is_vendor || false,
        opening_type: newFormData?.opening_type || "Debit",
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
      const res = await createCustomer(payload);
      const newId = res?.data?.data?.id;
      loadCustomers();
      setDrawerOpen(false);
      setNewFormData(null);
      if (newId) {
        h("customer_id", String(newId));
        h("customer_name", payload.ledger_name);
        h("trn_no", payload.trn);
        h("phone", payload.phone || payload.mobile);
        h("email", payload.email);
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
        <Field label="Invoice No">
          <input
            readOnly
            value={invoiceNo || "—"}
            className={`${inputCls} bg-gray-50 text-gray-500 cursor-not-allowed`}
          />
        </Field>

        <Field label="Invoice Date">
          <input
            type="date"
            value={invoiceDate}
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
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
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
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </select>
        </Field>

        {/* Row 2 — customer */}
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
          <select
            value={formState.customer_id || ""}
            onChange={(e) => handleCustomerChange(e.target.value)}
            className={selectCls}
          >
            <option value="">Select Customer</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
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

        <Field label="Source Ref">
          <input
            readOnly
            value={formState.source_no || ""}
            placeholder="Auto-filled from Sales Order / Quotation / Delivery Note / KOT"
            className={`${inputCls} bg-gray-50 text-gray-500 cursor-not-allowed`}
          />
        </Field>
      </div>

      <RightDrawer
        open={drawerOpen}
        onClose={() => {
          setDrawerOpen(false);
          setNewFormData(null);
        }}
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

export default function BillingPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const type = "billing";

  const [invoiceNo, setInvoiceNo] = useState("");
  const [invoiceDate, setInvoiceDate] = useState(
    new Date().toISOString().split("T")[0],
  );
  const [formState, setFormState] = useState<Record<string, any>>({});
  const [saving, setSaving] = useState(false);
  const [showFromSource, setShowFromSource] = useState(false);
  const [loadingSource, setLoadingSource] = useState(false);

  // Items loaded in from the selected source document, fed into ProductTable
  const [prefillItems, setPrefillItems] = useState<InitialItem[] | null>(null);

  // ── Totals ────────────────────────────────────────────────────────────────
  const [subTotal, setSubTotal] = useState(0);
  const [taxAmount, setTaxAmount] = useState(0);
  const [grandTotal, setGrandTotal] = useState(0);

  // ── Popups ────────────────────────────────────────────────────────────────
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [successOpen, setSuccessOpen] = useState(false);
  const [savedInvoiceNo, setSavedInvoiceNo] = useState("");
  const [pendingKotInvoice, setPendingKotInvoice] =
    useState<PendingKotInvoice | null>(null);

  const getItemsRef = useRef<(() => PurchaseOrderItemCreate[]) | null>(null);
  const loadedRouteStateRef = useRef(false);

  // ── Load next invoice number ────────────────────────────────────────────
  const loadNextNo = () => {
    getNextInvoiceNo()
      .then((res) => setInvoiceNo(res.data?.data?.invoice_no ?? "INV-0001"))
      .catch(() => {});
  };

  useEffect(() => {
    loadNextNo();
  }, []);

  useEffect(() => {
    if (loadedRouteStateRef.current) return;

    const state = location.state as KotInvoiceState | null;
    if (!state || (state.source !== "kot" && state.source !== "kot-merge")) {
      return;
    }

    loadedRouteStateRef.current = true;

    if (state.source === "kot") {
      const kots = state.kots?.length ? state.kots : state.kot ? [state.kot] : [];
      const kot = kots[0] ?? {};
      const kotIds = state.kotIds?.length
        ? state.kotIds
        : state.kotId
          ? [state.kotId]
          : kots.map((item) => item.id).filter(Boolean);
      const sourceNos = kots.map((item) => item.kot_no).filter(Boolean);
      const items =
        state.items && state.items.length > 0
          ? state.items
          : kots.flatMap((item) =>
              (item.items ?? []).map(mapKotItemToInitialItem),
            );

      setFormState((prev) => ({
        ...prev,
        customer_id: kot.customer_id || "",
        customer_name: kot.customer_name || "Cash Sale",
        trn_no: kot.trn_no || "",
        phone: kot.phone || "",
        email: kot.email || "",
        employee_id: kot.employee_id || "",
        branch_id: kot.branch_id || "",
        branch_name: kot.branch_name || "",
        currency: kot.currency || "INR",
        tax_mode: kot.tax_mode || "exclusive",
        narration: kot.narration || "",
        source_type: "kot",
        source_id: kot.id,
        source_no: sourceNos.join(", ") || kot.kot_no,
      }));

      setPrefillItems(items);
      setPendingKotInvoice({ ids: kotIds, statusAfterSave: "billed" });
      toast.success(`Loaded ${kotIds.length || 1} KOT into invoice`);
      return;
    }

    const firstKot = state.kots[0] ?? {};
    const sourceNos = state.kots.map((kot) => kot.kot_no).filter(Boolean);
    const items =
      state.items && state.items.length > 0
        ? state.items
        : state.kots.flatMap((kot) =>
            (kot.items ?? []).map(mapKotItemToInitialItem),
          );

    setFormState((prev) => ({
      ...prev,
      customer_id: firstKot.customer_id || "",
      customer_name: firstKot.customer_name || "Cash Sale",
      trn_no: firstKot.trn_no || "",
      phone: firstKot.phone || "",
      email: firstKot.email || "",
      employee_id: firstKot.employee_id || "",
      branch_id: firstKot.branch_id || "",
      branch_name: firstKot.branch_name || "",
      currency: firstKot.currency || "INR",
      tax_mode: firstKot.tax_mode || "exclusive",
      source_type: "kot",
      source_id: state.kotIds[0],
      source_no: sourceNos.join(", "),
    }));

    setPrefillItems(items);
    setPendingKotInvoice({ ids: state.kotIds, statusAfterSave: "billed" });
    toast.success(`Loaded ${state.kotIds.length} KOTs into invoice`);
  }, [location.state]);

  const handleFormChange = (key: string, value: any) =>
    setFormState((prev) => ({ ...prev, [key]: value }));

  // ── Load from a single source document (Sales Order / Quotation / Delivery Note / KOT) ──
  const handleLoadFromSource = async (
    sourceType: InvoiceSourceType,
    _customerId: number,
    sourceId: number,
  ) => {
    setLoadingSource(true);
    try {
      const loaded = await loadInvoiceFromSource(sourceType, sourceId);
      if (!loaded) {
        toast.error("Could not load selected document");
        return;
      }
      setFormState((prev) => ({
        ...prev,
        customer_id: loaded.customer_id,
        customer_name: loaded.customer_name,
        trn_no: loaded.trn_no,
        phone: loaded.phone,
        email: loaded.email,
        employee_id: loaded.employee_id,
        branch_id: loaded.branch_id,
        branch_name: loaded.branch_name,
        currency: loaded.currency,
        tax_mode: loaded.tax_mode,
        source_type: loaded.source_type,
        source_id: loaded.source_id,
        source_no: loaded.source_no,
      }));
      setPrefillItems(loaded.items as InitialItem[]);
      toast.success(`Loaded from ${loaded.source_no ?? sourceType}`);
    } catch {
      toast.error("Failed to load source document");
    } finally {
      setLoadingSource(false);
    }
  };

  // ── Save ──────────────────────────────────────────────────────────────────
  const handleSaveClick = () => {
    if (!formState.customer_id && !pendingKotInvoice) {
      toast.error("Please select a Customer");
      return;
    }

    const items = getItemsRef.current ? getItemsRef.current() : [];
    const validItems = items.filter(isValidInvoiceItem);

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

  const handleConfirmedSave = async () => {
    setConfirmOpen(false);
    setSaving(true);

    const items = getItemsRef.current ? getItemsRef.current() : [];
    const validItems = items.filter(isValidInvoiceItem);

    // ── NEW 1: read the splits from formState ──
    const splits: { id: number; mode: string; amount: number }[] =
      formState.payments || [];

    try {
      const payload: InvoiceCreate = {
        customer_id: formState.customer_id
          ? Number(formState.customer_id)
          : undefined,
        customer_name: formState.customer_name || undefined,
        trn_no: formState.trn_no || undefined,
        phone: formState.phone || undefined,
        email: formState.email || undefined,
        employee_id: formState.employee_id
          ? Number(formState.employee_id)
          : undefined,
        invoice_date: invoiceDate,
        branch_id: formState.branch_id
          ? Number(formState.branch_id)
          : undefined,
        branch_name: formState.branch_name || undefined,
        currency: formState.currency || "INR",
        tax_mode: formState.tax_mode || "exclusive",

        // ── NEW 2: derive payment_method from splits ──
        payment_method:
          splits.length > 1 ? "MULTIPLE"
            : splits.length === 1 ? splits[0].mode
              : (formState.payment_method || "CASH"),

        // ── NEW 3: send the splits themselves ──
        payments: splits.map((p) => ({ mode: p.mode, amount: p.amount })),

        discount_amount: 0,
        adjustment_amount: 0,
        narration: formState.narration || undefined,
        source_type: formState.source_type || undefined,
        source_id: formState.source_id || undefined,
        source_no: formState.source_no || undefined,
        items: validItems.map((i): InvoiceItemCreate => ({
          product_id: i.product_id || undefined,
          product_name: i.product_name || "KOT Item",
          product_code: i.product_code || "",
          qty: Number(i.qty || 0),
          unit: i.unit || "Nos",
          rate: Number(i.rate || 0),
          discount_pct: Number(i.discount_pct || 0),
          tax_pct: Number(i.tax_pct || 0),
        })),
      };

      await createInvoice(payload);

      if (pendingKotInvoice) {
        await Promise.all(
          pendingKotInvoice.ids.map((id) =>
            updateKotStatus(id, pendingKotInvoice.statusAfterSave),
          ),
        );

        toast.success("Related KOTs marked as billed");
      }

      setSavedInvoiceNo(invoiceNo);
      setSuccessOpen(true);

      setFormState({});
      setPrefillItems(null);
      setPendingKotInvoice(null);
      setInvoiceDate(new Date().toISOString().split("T")[0]);
      setSubTotal(0);
      setTaxAmount(0);
      setGrandTotal(0);
      loadNextNo();
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Failed to create Invoice");
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    setFormState({});
    setPrefillItems(null);
    setPendingKotInvoice(null);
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
          <BillingHeaderCard
            type={type}
            onAction={(action) => {
              if (action === "create_invoice_from") setShowFromSource(true);
            }}
          />

          {loadingSource && (
            <div className="mx-4 mt-2 px-3 py-2 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-700">
              Loading source document data...
            </div>
          )}

          <div className="p-4 space-y-4">
            <InvoiceForm
              formState={formState}
              onFormChange={handleFormChange}
              invoiceNo={invoiceNo}
              invoiceDate={invoiceDate}
              onDateChange={setInvoiceDate}
            />

            {/* Tax mode toggle */}
            <div className="flex items-center gap-4 text-sm">
              <span className="text-gray-500 font-medium">Rate Is</span>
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

            <ProductTable
              type="billing"
              initialItems={prefillItems ?? undefined}
              onGetItems={(fn) => {
                getItemsRef.current = fn;
              }}
              onTotalChange={setGrandTotal}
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

      {/* Create Invoice From (source type → customer → single document) */}
      <CreateInvoiceFromModal
        open={showFromSource}
        onClose={() => setShowFromSource(false)}
        onConfirm={handleLoadFromSource}
      />

      <DeleteConfirmPopup
        open={confirmOpen}
        title="Save Invoice"
        message={`Are you sure you want to save Invoice ${invoiceNo || ""}?`}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmedSave}
        successOpen={successOpen}
        successMessage={`✓ Invoice ${savedInvoiceNo} created successfully!`}
        successDuration={3000}
        onSuccessClose={() => { setSuccessOpen(false); navigate("/billing"); }} />

    </Layout>
  );
}
