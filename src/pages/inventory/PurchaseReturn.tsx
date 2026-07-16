import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";

import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import ProductTable, { type PresetItem } from "../../components/Billing/ProductTable";
import PaymentSection from "../../components/Billing/PaymentSection";
import SummaryCard from "../../components/Billing/SummaryCard";
import DeleteConfirmPopup from "../../components/common/DeleteConfirmPopup";
import BillingField from "../../components/Billing/BillingField";
import { inputCls, selectCls, readOnlyCls } from "../../components/Billing/billingStyles";

import {
  getNextReturnNo,
  getReturnableItems,
  createPurchaseReturn,
  type ReturnableItem,
  type PurchaseReturnItemCreate,
} from "../../services/inventory/Purchasereturnservice ";
import { getAllPurchases } from "../../services/inventory/purchaseService";
import type { PurchaseOrderItemCreate } from "../../services/inventory/purchaseOrderService";

// ─── Map backend ReturnableItem → ProductTable's PresetItem shape ─────────────

function toPresetItems(items: ReturnableItem[]): PresetItem[] {
  return items
    .filter((i) => i.returnable_qty > 0)
    .map((i) => ({
      product_id: i.product_id,
      product_name: i.product_name,
      product_code: i.product_code,
      qty: i.returnable_qty,
      unit: i.unit,
      rate: i.rate,
      tax_pct: i.tax_pct,
      sub_label: `${i.product_code ? i.product_code + " · " : ""}Purchased ${i.purchased_qty} · Returned ${i.already_returned_qty} · Max ${i.returnable_qty}`,
    }));
}

// ─── Purchase Return Form ─────────────────────────────────────────────────────

interface ReturnFormProps {
  formState: Record<string, any>;
  onFormChange: (key: string, value: any) => void;
  purchases: any[];
  onSelectPurchase: (purchaseId: string) => void;
}

function PurchaseReturnForm({
  formState,
  onFormChange,
  purchases,
  onSelectPurchase,
}: ReturnFormProps) {
  const h = (key: string, val: any) => onFormChange(key, val);

  return (
    <div className="grid grid-cols-4 gap-4">
      <BillingField label="Return No">
        <input
          readOnly
          value={formState.return_no || "—"}
          className={readOnlyCls}
        />
      </BillingField>

      <BillingField label="Return Date">
        <input
          type="date"
          value={formState.return_date || ""}
          onChange={(e) => h("return_date", e.target.value)}
          className={inputCls}
        />
      </BillingField>

      <BillingField label="Receipt No (Purchase Invoice) *">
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
      </BillingField>

      <BillingField label="Supplier">
        <input
          readOnly
          value={formState.supplier_name || ""}
          placeholder="Auto-filled from Purchase"
          className={readOnlyCls}
        />
      </BillingField>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function PurchaseReturnPage() {
  const navigate = useNavigate();
  const type = "purchase_return";

  const [formState, setFormState] = useState<Record<string, any>>({
    return_date: new Date().toISOString().split("T")[0],
  });

  const [purchases, setPurchases] = useState<any[]>([]);
  const [presetItems, setPresetItems] = useState<PresetItem[] | undefined>(undefined);
  const [loadingItems, setLoadingItems] = useState(false);
  const [selectedCount, setSelectedCount] = useState(0);

  const [generateDebitNote, setGenerateDebitNote] = useState(true);
  const [saving, setSaving] = useState(false);
  const [subTotal, setSubTotal] = useState(0);
  const [taxAmount, setTaxAmount] = useState(0);
  const [itemsTotal, setItemsTotal] = useState(0); // subTotal + tax, pre discount/adjustment
  const [grandTotal, setGrandTotal] = useState(0); // final total, owned by SummaryCard

  const [discountAmount, setDiscountAmount] = useState(0);
  const [adjustmentAmount, setAdjustmentAmount] = useState(0);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [successOpen, setSuccessOpen] = useState(false);
  const [savedReturnNo, setSavedReturnNo] = useState("");

  const getItemsRef = useRef<(() => PurchaseOrderItemCreate[]) | null>(null);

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

  const handleSelectPurchase = (purchaseId: string) => {
    setFormState((prev) => ({
      ...prev,
      purchase_id: purchaseId,
      supplier_id: undefined,
      supplier_name: "",
    }));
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

  const handleSaveClick = () => {
    if (!formState.purchase_id) { toast.error("Please select a Purchase Invoice"); return; }
    if (selectedCount === 0) { toast.error("Please select at least one item with a return quantity"); return; }
    setConfirmOpen(true);
  };

  const handleConfirmedSave = async () => {
    setConfirmOpen(false);
    setSaving(true);

    const tableItems = getItemsRef.current ? getItemsRef.current() : [];

    try {
      const items: PurchaseReturnItemCreate[] = tableItems.map((r) => ({
        product_id: r.product_id,
        product_name: r.product_name,
        product_code: r.product_code,
        purchased_qty: 0,
        qty: r.qty,
        unit: r.unit,
        rate: r.rate,
        discount_pct: r.discount_pct,
        tax_pct: r.tax_pct,
      }));

      await createPurchaseReturn({
        purchase_id: Number(formState.purchase_id),
        receipt_no: formState.purchase_no,
        supplier_id: formState.supplier_id ?? 0,
        return_date: formState.return_date,
        discount_amount: discountAmount,
        narration: formState.narration || undefined,
        items,
      });

      const savedNo = formState.return_no || "PRTN";
      setSavedReturnNo(savedNo);
      setSuccessOpen(true);

      setFormState({ return_date: new Date().toISOString().split("T")[0] });
      setPresetItems(undefined);
      setSubTotal(0);
      setTaxAmount(0);
      setItemsTotal(0);
      setGrandTotal(0);
      setDiscountAmount(0);
      setAdjustmentAmount(0);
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
    setItemsTotal(0);
    setGrandTotal(0);
    setDiscountAmount(0);
    setAdjustmentAmount(0);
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
              onTotalChange={setItemsTotal}
              onSubTotalChange={setSubTotal}
              onTaxChange={setTaxAmount}
              onSelectedCountChange={setSelectedCount}
            />

            <div className="grid grid-cols-12 gap-4 border border-gray-200 rounded-xl p-3 bg-[#ebf2fe]">
              <div className="col-span-7">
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
        title="Save Purchase Return"
        message={`Confirm Purchase Return ${formState.return_no || ""}? Stock will be decreased${generateDebitNote ? " and a Debit Note will be generated." : "."}`}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmedSave}
        successOpen={successOpen}
        successMessage={`✓ Purchase Return ${savedReturnNo} saved! Stock updated${generateDebitNote ? " and Debit Note generated." : "."}`}
        successDuration={3000}
        onSuccessClose={() => {
          setSuccessOpen(false);
          navigate("/inventory/purchase-return");
        }}
      />
    </Layout>
  );
}