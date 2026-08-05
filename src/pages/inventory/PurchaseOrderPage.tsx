import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { ChevronDown, ChevronUp, Printer, Settings } from "lucide-react";

import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";
import ProductTable from "../../components/Billing/ProductTable";
import PaymentSection from "../../components/Billing/PaymentSection";
import SummaryCard from "../../components/Billing/SummaryCard";
import DeleteConfirmPopup from "../../components/common/DeleteConfirmPopup";
import DraftsModal, { type DraftRow } from "../../components/common/DraftsModal";
import BillingField from "../../components/Billing/BillingField";
import { inputCls } from "../../components/Billing/billingStyles";
import SupplierSearchInput from "../../components/common/SupplierSearchInput";
import MoreSalesInfoDrawer from "../../components/Billing/MoreSalesInfoDrawer";

import {
  createPurchaseOrder,
  getPurchaseOrderById,
  getNextOrderNo,
  updatePurchaseOrder,
  getPurchaseOrderDrafts,
  deleteDraftPurchaseOrder,
  type PurchaseOrderCreate,
  type PurchaseOrderItemCreate,
} from "../../services/inventory/purchaseOrderService";
import {
  updateFormStateWithSharedMoreInfo,
  useSharedMoreInfoDefaults,
} from "../../components/Billing/sharedMoreInfo";
import { usePersistentBooleanState } from "../../hooks/usePersistentBooleanState";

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

interface POFormProps {
  formState: Record<string, any>;
  onFormChange: (key: string, value: any) => void;
  onMoreInfo: () => void;
  onDrafts: () => void;
}

function PurchaseOrderForm({ formState, onFormChange, onMoreInfo, onDrafts }: POFormProps) {
  const [basicOpen, setBasicOpen] = usePersistentBooleanState(
    "paynttax.purchaseOrder.header.basicOpen",
    true,
  );
  const [advancedOpen, setAdvancedOpen] = usePersistentBooleanState(
    "paynttax.purchaseOrder.header.advancedOpen",
    true,
  );

  const h = (key: string, val: any) => onFormChange(key, val);

  return (
    <>
      <div className="bg-white">
        <div className="flex flex-wrap items-start justify-between gap-4 px-4 py-3">
          <div>
            <h2 className="text-lg font-semibold text-[#102c57]">Purchase Order</h2>
          </div>

          <div className="flex w-[760px] max-w-full flex-col items-end gap-2">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setAdvancedOpen((open) => !open)}
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0146AD] text-white shadow-sm transition-colors hover:bg-[#003f98]"
                title={advancedOpen ? "Hide advanced info" : "Show advanced info"}
              >
                {advancedOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
              </button>
              <button
                type="button"
                onClick={() => setBasicOpen((open) => !open)}
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0146AD] text-white shadow-sm transition-colors hover:bg-[#003f98]"
                title={basicOpen ? "Hide basic info" : "Show basic info"}
              >
                {basicOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
              </button>
            </div>

            {basicOpen && (
              <>
                <div className="grid w-full grid-cols-2 gap-2">
                  <InfoCell label="Order No">
                    <span>{formState.order_no || "-"}</span>
                  </InfoCell>
                  <InfoCell label="Order Date">
                    <input
                      type="date"
                      value={formState.order_date || ""}
                      onChange={(event) => h("order_date", event.target.value)}
                      className="h-7 w-full bg-transparent text-sm outline-none"
                    />
                  </InfoCell>
                  <InfoCell label="Employee">
                    <input
                      readOnly
                      value={formState.employee_name || "Default"}
                      className="h-7 w-full cursor-default bg-transparent text-sm text-slate-400 outline-none"
                    />
                  </InfoCell>
                  <InfoCell label="Stock Location">
                    <input
                      readOnly
                      value={formState.stock_location_name || "IN Store"}
                      className="h-7 w-full cursor-default bg-transparent text-sm text-slate-400 outline-none"
                    />
                  </InfoCell>
                </div>

                <div className="flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    onClick={onDrafts}
                    className="h-9 rounded-md bg-[#0146AD] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#003f98]"
                  >
                    Drafts
                  </button>
                  <button
                    type="button"
                    onClick={onMoreInfo}
                    className="h-9 rounded-md bg-[#0146AD] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#003f98]"
                  >
                    More Voucher Info
                  </button>
                  <button
                    type="button"
                    className="flex h-9 w-9 items-center justify-center rounded-md border border-[#0146AD] bg-white text-[#0146AD] transition-colors hover:bg-blue-50"
                    aria-label="Print"
                  >
                    <Printer size={16} />
                  </button>
                  <button
                    type="button"
                    className="flex h-9 w-9 items-center justify-center rounded-md border border-[#0146AD] bg-white text-[#0146AD] transition-colors hover:bg-blue-50"
                    aria-label="Settings"
                  >
                    <Settings size={16} />
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        {advancedOpen && (
          <div className="grid grid-cols-4 gap-3 border-t border-gray-200 px-4 pb-4 pt-4">
            <div className="col-span-2">
              <SupplierSearchInput
                value={formState.supplier_id ? Number(formState.supplier_id) : null}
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
                onChange={(event) => h("phone", event.target.value)}
                placeholder="Phone Number"
                className={inputCls}
              />
            </BillingField>

            <BillingField label="Delivery Date">
              <input
                type="date"
                value={formState.delivery_date || ""}
                onChange={(event) => h("delivery_date", event.target.value)}
                className={inputCls}
              />
            </BillingField>
          </div>
        )}
      </div>

    </>
  );
}

export default function PurchaseOrderPage() {
  const navigate = useNavigate();
  const { state } = useLocation() as { state?: any };
  const type = "purchase_order";

  const [formState, setFormState] = useState<Record<string, any>>({
    order_date: new Date().toISOString().split("T")[0],
  });
  useSharedMoreInfoDefaults(setFormState);
  const [saving, setSaving] = useState(false);
  const [moreInfoOpen, setMoreInfoOpen] = useState(false);

  const [subTotal, setSubTotal] = useState(0);
  const [taxAmount, setTaxAmount] = useState(0);
  const [itemsTotal, setItemsTotal] = useState(0);
  const [grandTotal, setGrandTotal] = useState(0);

  const [discountAmount, setDiscountAmount] = useState(0);
  const [adjustmentAmount, setAdjustmentAmount] = useState(0);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [successOpen, setSuccessOpen] = useState(false);
  const [draftsOpen, setDraftsOpen] = useState(false);
  const [savedOrderNo, setSavedOrderNo] = useState("");
  const [prefillItems, setPrefillItems] = useState<any[] | null>(null);
  const [editingOrderId, setEditingOrderId] = useState<number | null>(null);

  const getItemsRef = useRef<(() => PurchaseOrderItemCreate[]) | null>(null);

  const loadNextOrderNo = () => {
    getNextOrderNo()
      .then((res) => {
        const order_no = res.data?.data?.order_no ?? "PO-0001";
        setFormState((prev) => ({ ...prev, order_no }));
      })
      .catch(() => {});
  };

  // Reusable loader — used by the route-state edit effect AND by "Load Draft".
  // Single code path so a loaded draft is edited in place, never duplicated.
  const loadPurchaseOrderById = (orderId: number) => {
    setEditingOrderId(orderId);
    getPurchaseOrderById(orderId)
      .then((res) => {
        const loaded = res.data?.data;
        if (!loaded) return;
        setFormState((prev) => ({
          ...prev,
          ...loaded,
          order_date: loaded.order_date?.slice?.(0, 10) || prev.order_date,
          delivery_date: loaded.delivery_date?.slice?.(0, 10) || "",
        }));
        setPrefillItems(loaded.items || []);
        toast.success(`Loaded ${loaded.order_no || "purchase order"}`);
      })
      .catch(() => toast.error("Failed to load Purchase Order"));
  };

  useEffect(() => {
    const editOrderId = state?.purchaseOrderId || state?.orderId;
    if (!editOrderId) {
      loadNextOrderNo();
      return;
    }
    loadPurchaseOrderById(Number(editOrderId));
  }, [state?.purchaseOrderId, state?.orderId]);

  // "Load Draft" from the Drafts modal — same loader, so editing continues
  // on the same record (no duplicate document is ever created).
  const handleLoadDraft = (orderId: number) => {
    setDraftsOpen(false);
    loadPurchaseOrderById(orderId);
  };

  const handleFormChange = (key: string, value: any) =>
    updateFormStateWithSharedMoreInfo(setFormState, key, value);

  const handleSaveClick = () => {
    if (!formState.supplier_id) {
      toast.error("Please select a Supplier");
      return;
    }

    const items = getItemsRef.current ? getItemsRef.current() : [];
    if (items.filter((item) => item.product_id && item.product_id !== 0).length === 0) {
      toast.error("Please add at least one item");
      return;
    }

    const splits = formState.payments || [];
    if (splits.length > 0) {
      const paid = splits.reduce((sum: number, payment: any) => sum + payment.amount, 0);
      if (Math.abs(paid - grandTotal) > 0.01) {
        toast.error(`Split payments (${paid.toFixed(2)}) must equal Grand Total (${grandTotal.toFixed(2)})`);
        return;
      }
    }

    setConfirmOpen(true);
  };

  // Single save path shared by Save and Save Draft — the only difference
  // between a draft and a final Purchase Order is the `status` field. Same
  // create/update service, same validation, same payload mapping.
  const performSave = async (status: "draft" | "pending") => {
    setSaving(true);

    const items = getItemsRef.current ? getItemsRef.current() : [];
    const validItems = items.filter((item) => item.product_id && item.product_id !== 0);

    try {
      const payload: PurchaseOrderCreate = {
        supplier_id: Number(formState.supplier_id),
        order_date: formState.order_date,
        delivery_date: formState.delivery_date || undefined,
        employee_id: formState.employee_id ? Number(formState.employee_id) : undefined,
        stock_location_id: formState.stock_location_id ? Number(formState.stock_location_id) : undefined,
        currency: formState.currency || "INR",
        tax_mode: formState.tax_mode || "exclusive",
        discount_amount: discountAmount,
        adjustment_amount: adjustmentAmount,
        comment: formState.comment || undefined,
        narration: formState.narration || undefined,
        status,
        items: validItems,
      };

      if (editingOrderId) {
        await updatePurchaseOrder(editingOrderId, payload);
      } else {
        await createPurchaseOrder(payload);
      }

      if (status === "draft") {
        toast.success(`Draft ${formState.order_no || "PO"} saved`);
      } else {
        setSavedOrderNo(formState.order_no || "PO");
        setSuccessOpen(true);
      }

      setFormState({ order_date: new Date().toISOString().split("T")[0] });
      setPrefillItems(null);
      setSubTotal(0);
      setTaxAmount(0);
      setItemsTotal(0);
      setGrandTotal(0);
      setDiscountAmount(0);
      setAdjustmentAmount(0);
      setEditingOrderId(null);
      loadNextOrderNo();
    } catch (err: any) {
      toast.error(
        err?.response?.data?.detail ||
          (editingOrderId ? "Failed to update Purchase Order" : "Failed to create Purchase Order"),
      );
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmedSave = async () => {
    setConfirmOpen(false);
    await performSave("pending");
  };

  // Save Draft — no downstream effects, so it skips the confirm dialog.
  const handleSaveDraftClick = () => {
    if (!formState.supplier_id) {
      toast.error("Please select a Supplier");
      return;
    }
    const items = getItemsRef.current ? getItemsRef.current() : [];
    if (items.filter((item) => item.product_id && item.product_id !== 0).length === 0) {
      toast.error("Please add at least one item");
      return;
    }
    performSave("draft");
  };

  const handleReset = () => {
    setFormState({ order_date: new Date().toISOString().split("T")[0] });
    setPrefillItems(null);
    setSubTotal(0);
    setTaxAmount(0);
    setItemsTotal(0);
    setGrandTotal(0);
    setDiscountAmount(0);
    setAdjustmentAmount(0);
    setEditingOrderId(null);
  };

  return (
    <Layout>
      <div className="space-y-2">
        <Breadcrumb type="purchase_order" />
        <ModuleTabs type="inventory" />

        <div className="rounded-xl bg-white shadow">
          <PurchaseOrderForm
            formState={formState}
            onFormChange={handleFormChange}
            onMoreInfo={() => setMoreInfoOpen(true)}
            onDrafts={() => setDraftsOpen(true)}
          />

          <div className="space-y-4 p-4">
            <div className="flex items-center gap-4 text-sm">
              <span className="font-medium text-gray-500">Purchase Rate Is</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleFormChange("tax_mode", "exclusive")}
                  className={`rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
                    formState.tax_mode !== "inclusive"
                      ? "bg-blue-600 text-white"
                      : "border border-gray-300 text-gray-600"
                  }`}
                >
                  Tax Excluded
                </button>
                <button
                  onClick={() => handleFormChange("tax_mode", "inclusive")}
                  className={`rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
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
              type="purchase_order"
              initialItems={prefillItems ?? undefined}
              taxMode={formState.tax_mode || "exclusive"}
              onGetItems={(fn) => { getItemsRef.current = fn; }}
              onTotalChange={setItemsTotal}
              onSubTotalChange={setSubTotal}
              onTaxChange={setTaxAmount}
            />

            <div className="grid grid-cols-12 gap-4 rounded-xl border border-gray-200 bg-[#ebf2fe] p-3">
              <div className="col-span-7">
                <PaymentSection
                  type={type}
                  saleTotal={grandTotal}
                  paymentMethod={formState.payment_method || "CREDIT"}
                  onPaymentMethodChange={(method) => handleFormChange("payment_method", method)}
                  payments={formState.payments || []}
                  onPaymentsChange={(payments) => handleFormChange("payments", payments)}
                  narration={formState.narration || ""}
                  onNarrationChange={(narration) => handleFormChange("narration", narration)}
                />
              </div>
              <div className="col-span-5">
                <SummaryCard
                  type={type}
                  subTotal={subTotal}
                  taxAmount={taxAmount}
                  itemsTotal={itemsTotal}
                  taxMode={formState.tax_mode || "exclusive"}
                  discountAmount={discountAmount}
                  onDiscountChange={(_pct, amt) => setDiscountAmount(amt)}
                  adjustmentAmount={adjustmentAmount}
                  onAdjustmentChange={setAdjustmentAmount}
                  onGrandTotalChange={setGrandTotal}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-b-xl border-t border-gray-200 bg-gray-50 px-4 py-3">
            <span className="text-sm font-medium text-gray-700">
              Grand Total : INR {grandTotal.toFixed(2)}
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={handleReset}
                className="h-9 rounded-lg bg-gray-700 px-4 text-sm text-white transition-colors hover:bg-gray-800"
              >
                Reset
              </button>
              <button
                onClick={handleSaveDraftClick}
                disabled={saving}
                className="h-9 rounded-lg border border-gray-400 px-4 text-sm text-gray-600 transition-colors hover:bg-gray-50 disabled:opacity-60"
              >
                {saving ? "Saving..." : "Save Draft"}
              </button>
              <button className="h-9 rounded-lg border border-blue-600 px-4 text-sm text-blue-600 transition-colors hover:bg-blue-50">
                Save &amp; Print
              </button>
              <button
                onClick={handleSaveClick}
                disabled={saving}
                className="h-9 rounded-lg bg-blue-600 px-6 text-sm text-white transition-colors hover:bg-blue-700 disabled:opacity-60"
              >
                {saving ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
        </div>
      </div>

      <MoreSalesInfoDrawer
        open={moreInfoOpen}
        onClose={() => setMoreInfoOpen(false)}
        title="More Purchase Order Info"
        date={formState.order_date || ""}
        onDateChange={(value) => handleFormChange("order_date", value)}
        formState={formState}
        onFormChange={handleFormChange}
        variant="purchase_order"
      />

      <DraftsModal
        open={draftsOpen}
        onClose={() => setDraftsOpen(false)}
        title="Purchase Order Drafts"
        docNoLabel="Order No"
        partyLabel="Supplier"
        fetchDrafts={() =>
          getPurchaseOrderDrafts().then((res) =>
            (res.data?.data || []).map((po: any): DraftRow => ({
              id: po.id,
              docNo: po.order_no,
              date: String(po.order_date || "").split("T")[0] || "",
              partyName: po.supplier_name || "",
              netAmount: Number(po.grand_total || 0),
              updatedAt: po.updated_at,
            })),
          )
        }
        onLoad={handleLoadDraft}
        onDelete={(id) => deleteDraftPurchaseOrder(id).then(() => {})}
      />

      <DeleteConfirmPopup
        open={confirmOpen}
        title="Save Purchase Order"
        message={`Are you sure you want to save Purchase Order ${formState.order_no || ""}?`}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmedSave}
        successOpen={successOpen}
        successMessage={`Purchase Order ${savedOrderNo} saved successfully!`}
        successDuration={3000}
        onSuccessClose={() => {
          setSuccessOpen(false);
          navigate("/inventory/purchase-order");
        }}
      />
    </Layout>
  );
}
