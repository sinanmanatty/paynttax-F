import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import { ChevronDown, ChevronUp } from "lucide-react";

import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";
import ProductTable from "../../components/Billing/ProductTable";
import PaymentSection from "../../components/Billing/PaymentSection";
import SummaryCard from "../../components/Billing/SummaryCard";
import DeleteConfirmPopup from "../../components/common/DeleteConfirmPopup";
import BillingField from "../../components/Billing/BillingField";
import { inputCls } from "../../components/Billing/billingStyles";
import SupplierSearchInput from "../../components/common/SupplierSearchInput";
import TaxModeToggle from "../../components/Billing/TaxModeToggle";
import MoreSalesInfoDrawer from "../../components/Billing/MoreSalesInfoDrawer";
import CreateItemDrawer from "../../components/Billing/CreateItemDrawer";
import { usePrintModal } from "../../context/PrintModalContext";

import {
  createPurchase,
  getNextPurchaseNo,
  getPurchaseFromPO,
  type PurchaseCreate,
  type PurchaseItemCreate,
} from "../../services/inventory/purchaseService";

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
            className="px-4 h-9 bg-[#087ec4] text-white rounded-lg text-sm hover:bg-[#056ca9]"
          >
            Load PO
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Info Cell ────────────────────────────────────────────────────────────────

function InfoCell({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid min-w-[240px] grid-cols-[116px_1fr] border border-slate-200">
      <div className="flex min-h-8 items-center justify-center bg-slate-100 px-2 py-1 text-center text-sm font-semibold leading-tight text-[#102c57]">
        {label}
      </div>
      <div className="flex h-8 items-center px-3 text-sm text-[#102c57]">
        {children}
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
  onCreateFromPO: () => void;
  onMoreInfo: () => void;
  onPrint: () => void;
}

function PurchaseForm({
  formState,
  onFormChange,
  purchaseNo,
  purchaseDate,
  onDateChange,
  onCreateFromPO,
  onMoreInfo,
  onPrint,
}: PurchaseFormProps) {
  const [basicOpen, setBasicOpen] = useState(true);
  const [advancedOpen, setAdvancedOpen] = useState(true);

  const h = (key: string, val: any) => onFormChange(key, val);

  return (
    <div className="bg-white">
      {/* ── Header ─────────────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-start justify-between gap-4 px-4 py-3">
        <div>
          <h2 className="text-lg font-semibold text-[#102c57]">Purchase Invoice</h2>
          <p className="text-xs text-gray-400">To Manage Purchase Invoices.</p>
        </div>

        <div className="flex w-[760px] max-w-full flex-col items-end gap-2">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setAdvancedOpen((o) => !o)}
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#087ec4] text-white shadow-sm transition-colors hover:bg-[#056ca9]"
              title={advancedOpen ? "Hide form fields" : "Show form fields"}
            >
              {advancedOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
            </button>
            <button
              type="button"
              onClick={() => setBasicOpen((o) => !o)}
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#087ec4] text-white shadow-sm transition-colors hover:bg-[#056ca9]"
              title={basicOpen ? "Hide header info" : "Show header info"}
            >
              {basicOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
            </button>
          </div>

          {basicOpen && (
            <>
              {/* ── Basic Info — 4 InfoCells (read-only display) ─────── */}
              <div className="grid w-full grid-cols-2 gap-2">
                <InfoCell label="Purchase No">
                  <span>{purchaseNo || "—"}</span>
                </InfoCell>
                <InfoCell label="Date">
                  <input
                    type="date"
                    value={purchaseDate}
                    onChange={(e) => onDateChange(e.target.value)}
                    className="h-7 w-full bg-transparent text-sm outline-none"
                  />
                </InfoCell>
                <InfoCell label="Employee">
                  <input
                    readOnly
                    value={formState.employee_name || "Default"}
                    className="h-7 w-full bg-transparent text-sm text-slate-400 outline-none cursor-default"
                  />
                </InfoCell>
                <InfoCell label="Stock Location">
                  <input
                    readOnly
                    value={formState.branch_name || "IN Store"}
                    className="h-7 w-full bg-transparent text-sm text-slate-400 outline-none cursor-default"
                  />
                </InfoCell>
              </div>

              {/* ── Action Buttons ─────────────────────────────────────── */}
              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={onCreateFromPO}
                  className="h-9 rounded-md bg-[#087ec4] px-3 text-sm font-bold text-white transition-colors hover:bg-[#056ca9]"
                >
                  Create Purchase From
                </button>
                <button
                  type="button"
                  onClick={onMoreInfo}
                  className="h-9 rounded-md bg-[#087ec4] px-3 text-sm font-bold text-white transition-colors hover:bg-[#056ca9]"
                >
                  More Info
                </button>
                <button
                  type="button"
                  onClick={onPrint}
                  className="flex h-9 w-9 items-center justify-center rounded-md bg-[#087ec4] text-white transition-colors hover:bg-[#056ca9]"
                  aria-label="Print"
                >
                  {/* printer icon via SVG to avoid lucide import */}
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={() => {}}
                  className="flex h-9 w-9 items-center justify-center rounded-md bg-[#087ec4] text-white transition-colors hover:bg-[#056ca9]"
                  aria-label="Settings"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
                  </svg>
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* ── Advanced Info — editable fields ────────────────────────────── */}
      {advancedOpen && (
        <div className="space-y-4 border-t border-gray-200 px-4 pb-4 pt-4">
          {/* Row 1: Invoice Number, Invoice Date, PO Number, PO Date */}
          <div className="grid grid-cols-4 gap-3">
            <BillingField label="Invoice Number *">
              <input
                value={formState.invoice_number || ""}
                onChange={(e) => h("invoice_number", e.target.value)}
                placeholder="Invoice Number"
                className={inputCls}
              />
            </BillingField>

            <BillingField label="Invoice Date *">
              <input
                type="date"
                value={formState.invoice_date || ""}
                onChange={(e) => h("invoice_date", e.target.value)}
                className={inputCls}
              />
            </BillingField>

            <BillingField label="Purchase Order Number">
              <input
                value={formState.purchase_order_no || ""}
                onChange={(e) => h("purchase_order_no", e.target.value)}
                placeholder="Purchase Order Number"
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

          {/* Row 2: Party Name (col-span-2) + Phone */}
          <div className="grid grid-cols-4 gap-3">
            <div className="col-span-2">
              <SupplierSearchInput
                value={formState.supplier_id ?? null}
                label={formState.supplier_name || ""}
                onChange={(id, supplier) => {
                  h("supplier_id", id);
                  h("supplier_name", supplier.name);
                  h("phone", supplier.phone || "");
                }}
                onClear={() => {
                  h("supplier_id", undefined);
                  h("supplier_name", "");
                  h("phone", "");
                }}
              />
            </div>

            <BillingField label="Phone Number">
              <input
                value={formState.phone || ""}
                onChange={(e) => h("phone", e.target.value)}
                placeholder="Phone Number"
                className={inputCls}
              />
            </BillingField>
          </div>

          {/* Row 3: Purchase Rate Is */}
          <div className="flex items-center h-9">
            <TaxModeToggle
              value={formState.tax_mode}
              onChange={(mode) => h("tax_mode", mode)}
              label="Purchase Rate Is"
              exclusiveLabel="Tax Excluded"
              inclusiveLabel="Tax Included"
            />
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function PurchasePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const poIdFromUrl = searchParams.get("from_po");
  const type = "purchase";
  const { openPrintForm } = usePrintModal();

  const [purchaseNo, setPurchaseNo] = useState("");
  const [purchaseDate, setPurchaseDate] = useState(new Date().toISOString().split("T")[0]);
  const [formState, setFormState] = useState<Record<string, any>>({});
  const [saving, setSaving] = useState(false);
  const [showFromPO, setShowFromPO] = useState(false);
  const [loadingPO, setLoadingPO] = useState(false);
  const [moreInfoOpen, setMoreInfoOpen] = useState(false);
  const [itemDrawerOpen, setItemDrawerOpen] = useState(false);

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
  const printAfterSaveRef = useRef(false);

  const loadNextPurchaseNo = () => {
    getNextPurchaseNo()
      .then((res) => setPurchaseNo(res.data?.data?.purchase_no ?? "PINV-0001"))
      .catch(() => {});
  };

  useEffect(() => { loadNextPurchaseNo(); }, []);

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

  const getValidItems = () =>
    (getItemsRef.current ? getItemsRef.current() : []).filter(
      (i) => i.product_id && i.product_id !== 0
    );

  const validate = () => {
    if (!formState.supplier_id) { toast.error("Please select a Supplier"); return false; }
    if (getValidItems().length === 0) { toast.error("Please add at least one item"); return false; }
    return true;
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
    if (!validate()) return;
    printAfterSaveRef.current = false;
    setConfirmOpen(true);
  };

  const handleSaveAndPrint = () => {
    if (!validate()) return;
    printAfterSaveRef.current = true;
    setConfirmOpen(true);
  };

  const buildPrintSnapshot = (no: string) => ({
    documentTitle: "Purchase Invoice",
    invoiceNo: no,
    invoiceDate: purchaseDate,
    customerName: formState.supplier_name || "",
    customerPhone: formState.phone || "",
    paymentMode: formState.payment_method || "CREDIT",
    salesman: formState.employee_name || "",
    items: getValidItems().map((i) => ({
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
    dueDate: purchaseDate,
  });

  const handleConfirmedSave = async () => {
    setConfirmOpen(false);
    setSaving(true);

    const shouldPrint = printAfterSaveRef.current;
    const printSnapshot = shouldPrint ? buildPrintSnapshot(purchaseNo) : null;
    const validItems = getValidItems();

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
        stock_location_id: formState.branch_id ? Number(formState.branch_id) : undefined,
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

      if (shouldPrint) {
        printAfterSaveRef.current = false;
        openPrintForm("purchase", printSnapshot);
      } else {
        setSuccessOpen(true);
      }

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
          {loadingPO && (
            <div className="mx-4 mt-2 px-3 py-2 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-700">
              Loading Purchase Order data...
            </div>
          )}

          <PurchaseForm
            formState={formState}
            onFormChange={handleFormChange}
            purchaseNo={purchaseNo}
            purchaseDate={purchaseDate}
            onDateChange={setPurchaseDate}
            onCreateFromPO={() => setShowFromPO(true)}
            onMoreInfo={() => setMoreInfoOpen(true)}
            onPrint={() => openPrintForm("purchase", buildPrintSnapshot(purchaseNo))}
          />

          <MoreSalesInfoDrawer
            open={moreInfoOpen}
            onClose={() => setMoreInfoOpen(false)}
            title="More Purchase Info"
            variant="purchase"
            date={purchaseDate}
            onDateChange={setPurchaseDate}
            formState={formState}
            onFormChange={handleFormChange}
          />

          <div className="p-4 space-y-4">
            <ProductTable
              type="purchase"
              onCreateItemClick={() => setItemDrawerOpen(true)}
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
              <button
                className="px-4 h-9 rounded-lg border border-gray-300 text-gray-600 text-sm hover:bg-gray-50 transition-colors"
                onClick={() => openPrintForm("purchase", buildPrintSnapshot(purchaseNo))}
              >
                Print Barcode Label
              </button>
              <button
                onClick={handleReset}
                className="px-4 h-9 rounded-lg bg-gray-700 text-white text-sm hover:bg-gray-800 transition-colors"
              >
                Reset
              </button>
              <button
                onClick={handleSaveAndPrint}
                className="px-4 h-9 rounded-lg border border-[#087ec4] text-[#087ec4] text-sm hover:bg-blue-50 transition-colors"
              >
                Save &amp; Print
              </button>
              <button
                onClick={handleSaveClick}
                disabled={saving}
                className="px-6 h-9 rounded-lg bg-[#087ec4] text-white text-sm hover:bg-[#056ca9] disabled:opacity-60 transition-colors"
              >
                {saving ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
        </div>
      </div>

      <CreateItemDrawer
        open={itemDrawerOpen}
        onClose={() => setItemDrawerOpen(false)}
      />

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