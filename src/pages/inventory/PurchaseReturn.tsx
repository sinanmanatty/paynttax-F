import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";

import Layout             from "../../components/layout/Layout";
import Breadcrumb         from "../../components/common/Breadcrumb";
import ModuleTabs         from "../../components/common/ModuleTabs";
import BillingHeaderCard  from "../../components/Billing/BillingHeaderCard";
import ProductTable, { type PresetItem } from "../../components/Billing/ProductTable";
import PaymentSection     from "../../components/Billing/PaymentSection";
import SummaryCard        from "../../components/Billing/SummaryCard";
import DeleteConfirmPopup from "../../components/common/DeleteConfirmPopup";

import {
  getNextReturnNo,
  getReturnableItems,
  createPurchaseReturn,
  type ReturnableItem,
  type PurchaseReturnItemCreate,
} from "../../services/inventory/Purchasereturnservice ";
import { getAllPurchases } from "../../services/inventory/purchaseService";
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

// ─── Map backend ReturnableItem → ProductTable's PresetItem shape ─────────────

function toPresetItems(items: ReturnableItem[]): PresetItem[] {
  return items
    .filter((i) => i.returnable_qty > 0)
    .map((i) => ({
      product_id:   i.product_id,
      product_name: i.product_name,
      product_code: i.product_code,
      qty:          i.returnable_qty,   // max selectable qty
      unit:         i.unit,
      rate:         i.rate,
      tax_pct:      i.tax_pct,
      sub_label:    `${i.product_code ? i.product_code + " · " : ""}Purchased ${i.purchased_qty} · Returned ${i.already_returned_qty} · Max ${i.returnable_qty}`,
    }));
}

// ─── Purchase Return Form ──────────────────────────────────────────────────────

interface ReturnFormProps {
  formState:        Record<string, any>;
  onFormChange:     (key: string, value: any) => void;
  purchases:        any[];
  onSelectPurchase: (purchaseId: string) => void;
}

function PurchaseReturnForm({ formState, onFormChange, purchases, onSelectPurchase }: ReturnFormProps) {
  const h = (key: string, val: any) => onFormChange(key, val);

  return (
    <div className="grid grid-cols-4 gap-4">

      <Field label="Return No">
        <input
          readOnly
          value={formState.return_no || "—"}
          className={`${inputCls} bg-gray-50 text-gray-500 cursor-not-allowed`}
        />
      </Field>

      <Field label="Return Date">
        <input
          type="date"
          value={formState.return_date || ""}
          onChange={(e) => h("return_date", e.target.value)}
          className={inputCls}
        />
      </Field>

      <Field label="Receipt No (Purchase Invoice) *">
        <select
          value={formState.purchase_id || ""}
          onChange={(e) => onSelectPurchase(e.target.value)}
          className={selectCls}
        >
          <option value="">Select Purchase Invoice</option>
          {purchases.map((p: any) => (
            <option key={p.id} value={p.id}>
              {p.purchase_no} — {p.supplier_name}
            </option>
          ))}
        </select>
      </Field>

      <Field label="Supplier">
        <input
          readOnly
          value={formState.supplier_name || ""}
          placeholder="Auto-filled from Purchase"
          className={`${inputCls} bg-gray-50 text-gray-500 cursor-not-allowed`}
        />
      </Field>

    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function PurchaseReturnPage() {

  const navigate = useNavigate();

  const [formState, setFormState] = useState<Record<string, any>>({
    return_date: new Date().toISOString().split("T")[0],
  });

  const [purchases, setPurchases]         = useState<any[]>([]);
  const [presetItems, setPresetItems]     = useState<PresetItem[] | undefined>(undefined);
  const [loadingItems, setLoadingItems]   = useState(false);
  const [selectedCount, setSelectedCount] = useState(0);

  const [generateDebitNote, setGenerateDebitNote] = useState(true);
  const [saving, setSaving]         = useState(false);
  const [subTotal, setSubTotal]     = useState(0);
  const [taxAmount, setTaxAmount]   = useState(0);
  const [grandTotal, setGrandTotal] = useState(0);

  // ── Popup state ───────────────────────────────────────────────────────────
  const [confirmOpen, setConfirmOpen]     = useState(false);
  const [successOpen, setSuccessOpen]     = useState(false);
  const [savedReturnNo, setSavedReturnNo] = useState("");

  const getItemsRef = useRef<(() => PurchaseOrderItemCreate[]) | null>(null);

  // ── Load next return number + purchase list ─────────────────────────────
  const loadNextReturnNo = () => {
    getNextReturnNo()
      .then((res) => {
        const return_no = res.data?.data?.return_no ?? "PRTN-0001";
        setFormState((prev) => ({ ...prev, return_no }));
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadNextReturnNo();
    getAllPurchases()
      .then((res) => {
        const raw = res?.data?.data ?? res?.data ?? [];
        setPurchases(raw);
      })
      .catch(() => {});
  }, []);

  const handleFormChange = (key: string, value: any) =>
    setFormState((prev) => ({ ...prev, [key]: value }));

  // ── Load returnable items when a purchase is selected ───────────────────
  const handleSelectPurchase = (purchaseId: string) => {
    setFormState((prev) => ({ ...prev, purchase_id: purchaseId, supplier_id: undefined, supplier_name: "" }));
    setPresetItems(undefined);

    if (!purchaseId) return;

    setLoadingItems(true);
    getReturnableItems(Number(purchaseId))
      .then((res) => {
        const data = res.data?.data;
        if (!data) return;

        setFormState((prev) => ({
          ...prev,
          purchase_no: data.purchase_no,
          supplier_id: data.supplier_id,
          supplier_name: data.supplier_name,
        }));

        const mapped = toPresetItems(data.items as ReturnableItem[]);
        setPresetItems(mapped);

        if (mapped.length === 0) {
          toast("All items from this purchase have already been fully returned.", { icon: "ℹ️" });
        }
      })
      .catch((err) => {
        toast.error(err?.response?.data?.detail || "Failed to load purchase items");
      })
      .finally(() => setLoadingItems(false));
  };

  // ── Save button click → open confirm popup ────────────────────────────────
  const handleSaveClick = () => {
    if (!formState.purchase_id) {
      toast.error("Please select a Purchase Invoice");
      return;
    }
    if (selectedCount === 0) {
      toast.error("Please select at least one item with a return quantity");
      return;
    }
    setConfirmOpen(true);
  };

  // ── Confirmed → actually save ─────────────────────────────────────────────
  const handleConfirmedSave = async () => {
    setConfirmOpen(false);
    setSaving(true);

    const tableItems = getItemsRef.current ? getItemsRef.current() : [];

    try {
      const items: PurchaseReturnItemCreate[] = tableItems.map((r) => ({
        product_id:    r.product_id,
        product_name:  r.product_name,
        product_code:  r.product_code,
        purchased_qty: 0, // backend re-derives this from purchase_id
        qty:           r.qty,
        unit:          r.unit,
        rate:          r.rate,
        discount_pct:  r.discount_pct,
        tax_pct:       r.tax_pct,
      }));

      await createPurchaseReturn({
        purchase_id:         Number(formState.purchase_id),
        receipt_no:          formState.purchase_no,
        supplier_id:         formState.supplier_id ?? 0,
        return_date:         formState.return_date,
        discount_amount:     0,
        generate_debit_note: generateDebitNote,
        narration:           formState.narration || undefined,
        items,
      });

      const savedNo = formState.return_no || "PRTN";
      setSavedReturnNo(savedNo);
      setSuccessOpen(true);

      // Reset form for next return
      setFormState({ return_date: new Date().toISOString().split("T")[0] });
      setPresetItems(undefined);
      setSubTotal(0);
      setTaxAmount(0);
      setGrandTotal(0);

      // Auto-load next return number immediately after save
      loadNextReturnNo();

    } catch (err: any) {
      toast.error(err?.response?.data?.detail || "Failed to create Purchase Return");
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    setFormState({ return_date: new Date().toISOString().split("T")[0] });
    setPresetItems(undefined);
    setSubTotal(0);
    setTaxAmount(0);
    setGrandTotal(0);
  };

  return (
    <Layout>
      <div className="space-y-2">

        <Breadcrumb type="purchase_return" />
        <ModuleTabs type="inventory" />

        <div className="bg-white rounded-xl shadow">

          <BillingHeaderCard type="purchase_return" title="Purchase Return" />

          <div className="p-4 space-y-4">

            <PurchaseReturnForm
              formState={formState}
              onFormChange={handleFormChange}
              purchases={purchases}
              onSelectPurchase={handleSelectPurchase}
            />

            {/* Generate Debit Note toggle */}
            <div className="flex items-center gap-4 text-sm">
              <label className="flex items-center gap-2 text-gray-700">
                <input
                  type="checkbox"
                  checked={generateDebitNote}
                  onChange={(e) => setGenerateDebitNote(e.target.checked)}
                  className="w-4 h-4 rounded"
                />
                Generate Debit Note
              </label>
            </div>

            {/* ── Items table — shared ProductTable, preset-items mode ────── */}
            <ProductTable
              type="purchase_return"
              presetItems={presetItems}
              loadingPreset={loadingItems}
              loadingMessage="Loading returnable items..."
              emptyMessage={
                formState.purchase_id
                  ? "No returnable items found for this purchase — everything has already been returned."
                  : "Select a Purchase Invoice above to load its items here."
              }
              onGetItems={(fn) => { getItemsRef.current = fn; }}
              onTotalChange={setGrandTotal}
              onSubTotalChange={setSubTotal}
              onTaxChange={setTaxAmount}
              onSelectedCountChange={setSelectedCount}
            />

            <div className="grid grid-cols-12 gap-4 border border-gray-200 rounded-xl p-3 bg-[#ebf2fe]">
              <div className="col-span-7">
                <PaymentSection type="purchase_return" />
              </div>
              <div className="col-span-5">
                <SummaryCard
                  type="purchase_return"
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

      {/* ── Confirm popup + Success toast ── */}
      <DeleteConfirmPopup
        open={confirmOpen}
        title="Save Purchase Return"
        message={`Confirm Purchase Return ${formState.return_no || ""}? Stock will be decreased${generateDebitNote ? " and a Debit Note will be generated." : "."}`}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmedSave}
        successOpen={successOpen}
        successMessage={`✓ Purchase Return ${savedReturnNo} saved! Stock updated${generateDebitNote ? " and Debit Note generated." : "."}`}
        successDuration={3000}
        onSuccessClose={() => { setSuccessOpen(false); navigate("/inventory/purchase-return"); }}
      />

    </Layout>
  );
}