import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { FileText, Plus, Trash2 } from "lucide-react";

import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";
import ProductSearchInput from "../../components/common/ProductSearchInput";
import CommonModal from "../../components/POS/CommonModal";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import BillingBasicInfoFields from "../../components/Billing/BillingBasicInfoFields";
import MoreSalesInfoDrawer from "../../components/Billing/MoreSalesInfoDrawer";
import BillingField from "../../components/Billing/BillingField";
import CreateItemDrawer from "../../components/Billing/CreateItemDrawer";
import PaymentSection from "../../components/Billing/PaymentSection";
import { inputCls } from "../../components/Billing/billingStyles";
import ActionFooter from "../../components/Billing/ActionFooter";
import DeleteConfirmPopup from "../../components/common/DeleteConfirmPopup";
import RightDrawer from "../../components/common/RightDrawer";
import { usePrintModal } from "../../context/PrintModalContext";

import {
  getNextAdjustmentNo,
  createStockAdjustment,
  type StockAdjustmentItemPayload,
} from "../../services/inventory/stockAdjustmentService";
import {
  getStockAdjustmentTypes,
  createStockAdjustmentType,
  type StockAdjustmentType,
} from "../../services/inventory/stockAdjustmentTypeService";
import { getStockLocations } from "../../services/creations/stockLocationService";
import { todayLocalDate } from "../../utils/localDate";
import { usePersistentBooleanState } from "../../hooks/usePersistentBooleanState";
import { useDocumentUnsavedWarning } from "../../hooks/useDocumentUnsavedWarning";

type LineRow = {
  key: string;
  product_id: string;
  product_name: string;
  product_code: string;
  stock: number;
  unit: string;
  qty: string;
  rate: string;
  adjustmentTypeId: string;
  effect: "in" | "out";
  note: string;
};

const emptyRow = (): LineRow => ({
  key: `${Date.now()}-${Math.random()}`,
  product_id: "",
  product_name: "",
  product_code: "",
  stock: 0,
  unit: "Nos",
  qty: "",
  rate: "0",
  adjustmentTypeId: "",
  effect: "out",
  note: "",
});

const toNumber = (value: unknown) => Number(value ?? 0) || 0;
const formatAmount = (value: unknown) =>
  toNumber(value).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function StockAdjustmentPage() {
  const navigate = useNavigate();
  const { openPrintForm } = usePrintModal();

  const [adjustmentNo, setAdjustmentNo] = useState("");
  const [adjustmentDate, setAdjustmentDate] = useState(todayLocalDate());
  const [adjustmentTypes, setAdjustmentTypes] = useState<StockAdjustmentType[]>([]);
  const [stockLocations, setStockLocations] = useState<{ id: number; name: string }[]>([]);

  const [formState, setFormState] = useState<Record<string, any>>({});
  const [moreInfoOpen, setMoreInfoOpen] = useState(false);
  const [referenceNo, setReferenceNo] = useState("");
  const [rows, setRows] = useState<LineRow[]>([emptyRow()]);
  const [submitting, setSubmitting] = useState(false);

  const [noteRowKey, setNoteRowKey] = useState<string | null>(null);
  const [itemDrawerOpen, setItemDrawerOpen] = useState(false);
  const [typeDrawerOpen, setTypeDrawerOpen] = useState(false);

  const [basicOpen, setBasicOpen] = usePersistentBooleanState(
    "paynttax.stockAdjustment.header.basicOpen",
    true,
  );
  const [advancedOpen, setAdvancedOpen] = usePersistentBooleanState(
    "paynttax.stockAdjustment.header.advancedOpen",
    true,
  );

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [successOpen, setSuccessOpen] = useState(false);
  const [savedAdjustmentNo, setSavedAdjustmentNo] = useState("");
  const printAfterSaveRef = useRef(false);

  const loadTypes = () =>
    getStockAdjustmentTypes()
      .then((res) => setAdjustmentTypes(res?.data?.data ?? []))
      .catch(() => setAdjustmentTypes([]));

  const loadNextAdjustmentNo = () =>
    getNextAdjustmentNo()
      .then((res) => setAdjustmentNo(res?.data?.data?.adjustment_no ?? ""))
      .catch(() => setAdjustmentNo(""));

  useEffect(() => {
    loadNextAdjustmentNo();
    loadTypes();
    getStockLocations()
      .then((res) => {
        const rows = res?.data?.data ?? res?.data ?? [];
        setStockLocations(
          rows.map((location: any) => ({
            id: location.id,
            name: location.name ?? location.stock_location_name ?? `Stock Location #${location.id}`,
          })),
        );
      })
      .catch(() => setStockLocations([]));
  }, []);

  const handleFormChange = (key: string, value: any) =>
    setFormState((prev) => ({ ...prev, [key]: value }));

  const handleStockLocationChange = (locationId: string) => {
    const location = stockLocations.find((item) => String(item.id) === locationId);
    handleFormChange("stock_location_id", locationId);
    handleFormChange("stock_location_name", location?.name || "");
  };

  const updateRow = (key: string, patch: Partial<LineRow>) =>
    setRows((prev) => prev.map((row) => (row.key === key ? { ...row, ...patch } : row)));

  const handleProductSelect = (key: string, product: any) => {
    updateRow(key, {
      product_id: String(product.id),
      product_name: product.name ?? product.product_name ?? "",
      product_code: product.code ?? product.product_code ?? "",
      stock: toNumber(product.stock_qty),
      unit: product.stock_unit || product.unit_name || "Nos",
      rate: String(product.purchase_cost ?? 0),
    });
  };

  const addRow = () => setRows((prev) => [...prev, emptyRow()]);
  const removeRow = (key: string) =>
    setRows((prev) => (prev.length > 1 ? prev.filter((row) => row.key !== key) : prev));

  // Stock Effect is a manual per-row choice (Stock In / Stock Out), set
  // directly in the table — independent of Adjustment Type, which is just
  // the reason (Damaged, Recount, ...).
  // Signed so the total shown here matches what gets saved and later shown
  // in the Stock Adjustment Report (net value impact, not gross value).
  const rowTotal = (row: LineRow) => {
    const magnitude = Math.abs(toNumber(row.qty)) * toNumber(row.rate);
    return row.effect === "out" ? -magnitude : magnitude;
  };

  const grandTotal = useMemo(() => rows.reduce((sum, row) => sum + rowTotal(row), 0), [rows]);
  const totalItemsQty = useMemo(() => rows.reduce((sum, row) => sum + toNumber(row.qty), 0), [rows]);

  const unsavedNavigationWarning = useDocumentUnsavedWarning({
    formState: { ...formState, reference_no: referenceNo },
    pageName: "Stock Adjustment",
    prefillItems: rows.filter((row) => row.product_id && toNumber(row.qty) > 0),
    defaultValues: { adjustment_date: todayLocalDate() },
    totals: [grandTotal],
  });

  const getValidRows = () => rows.filter((row) => row.product_id && toNumber(row.qty) > 0);

  const buildItems = (): StockAdjustmentItemPayload[] | null => {
    const validRows = getValidRows();
    if (validRows.length === 0) {
      toast.error("Add at least one item with a quantity");
      return null;
    }
    if (validRows.some((row) => !row.adjustmentTypeId)) {
      toast.error("Select an Adjustment Type for each line item");
      return null;
    }

    return validRows.map((row) => {
      const adjType = adjustmentTypes.find((t) => String(t.id) === row.adjustmentTypeId);
      const qty = Math.abs(toNumber(row.qty));
      const signedQty = row.effect === "in" ? qty : -qty;
      return {
        product_id: Number(row.product_id),
        product_name: row.product_name,
        product_code: row.product_code || null,
        adjustment_type_id: adjType ? Number(adjType.id) : null,
        quantity: signedQty,
        unit_cost: toNumber(row.rate),
        reason: [adjType?.name, row.note].filter(Boolean).join(" — ") || null,
      };
    });
  };

  const buildPrintSnapshot = (items: StockAdjustmentItemPayload[]) => ({
    title: "Stock Adjustment",
    subtitle: adjustmentNo,
    columns: [
      { key: "product_name", label: "Item" },
      { key: "quantity", label: "Qty", format: "number" as const },
      { key: "unit_cost", label: "Rate", format: "currency" as const },
      { key: "reason", label: "Adjustment Type" },
    ],
    rows: items,
    totals: { quantity: totalItemsQty },
  });

  const handleSaveClick = () => {
    if (!buildItems()) return;
    printAfterSaveRef.current = false;
    setConfirmOpen(true);
  };

  const handleSaveAndPrintClick = () => {
    if (!buildItems()) return;
    printAfterSaveRef.current = true;
    setConfirmOpen(true);
  };

  const handleConfirmedSave = async () => {
    const items = buildItems();
    if (!items) {
      setConfirmOpen(false);
      return;
    }

    setConfirmOpen(false);
    const shouldPrint = printAfterSaveRef.current;
    const savedNoSnapshot = adjustmentNo;

    setSubmitting(true);
    try {
      await createStockAdjustment({
        reference_no: referenceNo || null,
        stock_location_id: formState.stock_location_id ? Number(formState.stock_location_id) : null,
        employee_id: formState.employee_id ? Number(formState.employee_id) : null,
        adjustment_date: adjustmentDate || null,
        narration: formState.narration || null,
        items,
      });

      if (shouldPrint) {
        printAfterSaveRef.current = false;
        openPrintForm("report", buildPrintSnapshot(items));
      } else {
        setSavedAdjustmentNo(savedNoSnapshot);
        setSuccessOpen(true);
      }

      // Match Purchase/Billing workflow: stay on the create screen, reset
      // the form, and pull a fresh adjustment number for the next entry
      // instead of forcing navigation away to the report.
      handleReset();
      loadNextAdjustmentNo();
    } catch (error: any) {
      toast.error(error?.response?.data?.detail || "Failed to record adjustment");
    } finally {
      setSubmitting(false);
    }
  };

  const handlePrint = () => {
    const items = buildItems();
    openPrintForm("report", buildPrintSnapshot(items || []));
  };

  const handleReset = () => {
    setReferenceNo("");
    setFormState({});
    setAdjustmentDate(todayLocalDate());
    setRows([emptyRow()]);
  };

  const noteRow = rows.find((row) => row.key === noteRowKey) || null;

  return (
    <Layout>
      <div className="space-y-2">
        <Breadcrumb type="stock_adjustment_create" />
        <ModuleTabs type="inventory" />

        <div className="bg-white rounded-xl shadow">
          <BillingHeaderCard
            type="stock_adjustment_create"
            title="Stock Adjustment"
            onPrintClick={handlePrint}
            basicOpen={basicOpen}
            advancedOpen={advancedOpen}
            onBasicOpenChange={setBasicOpen}
            onAdvancedOpenChange={setAdvancedOpen}
            showDropdownControls
            onAction={(action) => {
              if (action === "more_info") setMoreInfoOpen(true);
              if (action === "settings") navigate("/settings");
            }}
            basicInfo={
              <BillingBasicInfoFields
                docLabel="Stk. Adj No"
                docNo={adjustmentNo}
                dateLabel="Date"
                dateValue={adjustmentDate}
                onDateChange={setAdjustmentDate}
                formState={formState}
                onFormChange={handleFormChange}
                hideEmployee
                hideStockLocation
              />
            }
          />

          <MoreSalesInfoDrawer
            open={moreInfoOpen}
            onClose={() => setMoreInfoOpen(false)}
            title="More Stock Adjustment Info"
            variant="stock_adjustment_create"
            date={adjustmentDate}
            onDateChange={setAdjustmentDate}
            formState={formState}
            onFormChange={handleFormChange}
          />

          {advancedOpen && (
            <div className="grid grid-cols-1 gap-4 border-b border-gray-200 px-5 py-4 sm:grid-cols-3">
              <BillingField label="Reference No">
                <input
                  className={inputCls}
                  value={referenceNo}
                  onChange={(event) => setReferenceNo(event.target.value)}
                />
              </BillingField>
              <BillingField label="Stock Location">
                <select
                  className={inputCls}
                  value={formState.stock_location_id || ""}
                  onChange={(event) => handleStockLocationChange(event.target.value)}
                >
                  <option value="">IN Store</option>
                  {stockLocations.map((location) => (
                    <option key={location.id} value={location.id}>
                      {location.name}
                    </option>
                  ))}
                </select>
              </BillingField>
            </div>
          )}

          <div className="p-4 space-y-4">
            <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setItemDrawerOpen(true)}
                  className="flex items-center gap-1 rounded-full bg-[#0146AD] px-4 py-2 text-xs font-medium text-white"
                >
                  <Plus size={14} /> Create New Item
                </button>
                <button
                  type="button"
                  onClick={() => setTypeDrawerOpen(true)}
                  className="flex items-center gap-1 rounded-full border border-[#0146AD] px-4 py-2 text-xs font-medium text-[#0146AD]"
                >
                  <Plus size={14} /> New Adjustment Type
                </button>
              </div>
            </div>

            <div className="border border-gray-200 rounded-t-lg overflow-x-auto">
              <table className="w-full min-w-[1080px] text-sm border-separate border-spacing-0">
                <thead>
                  <tr className="bg-[#f0f4fa] text-gray-500 text-[11px] font-semibold uppercase tracking-wide">
                    <th className="px-3 py-2 text-left w-8 border-b border-r border-gray-200">#</th>
                    <th className="px-3 py-2 text-left border-b border-r border-gray-200">Code Or Item Name</th>
                    <th className="px-3 py-2 text-left border-b border-r border-gray-200">Stock</th>
                    <th className="px-3 py-2 text-left border-b border-r border-gray-200">Qty</th>
                    <th className="px-3 py-2 text-left border-b border-r border-gray-200">Unit</th>
                    <th className="px-3 py-2 text-left border-b border-r border-gray-200">Rate</th>
                    <th className="px-3 py-2 text-left border-b border-r border-gray-200">Total</th>
                    <th className="px-3 py-2 text-left border-b border-r border-gray-200">Adjustment Type</th>
                    <th className="px-3 py-2 text-left border-b border-r border-gray-200">Stock Effect</th>
                    <th className="px-3 py-2 w-14 border-b border-gray-200"></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => {
                    return (
                      <tr key={row.key} className="hover:bg-blue-50/30 transition-colors">
                        <td className="px-3 py-1.5 text-gray-400 text-[11px] border-b border-r border-gray-200">{index + 1}</td>
                        <td className="px-3 py-1.5 min-w-[200px] border-b border-r border-gray-200">
                          {row.product_id ? (
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate text-sm font-medium text-slate-700">
                                {row.product_name}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateRow(row.key, { product_id: "", product_name: "", product_code: "", stock: 0 })}
                                className="shrink-0 text-lg leading-none text-slate-400 hover:text-red-600"
                              >
                                x
                              </button>
                            </div>
                          ) : (
                            <ProductSearchInput
                              forPurchase
                              onSelect={(product) => handleProductSelect(row.key, product)}
                            />
                          )}
                        </td>
                        <td className="px-3 py-1.5 text-gray-500 border-b border-r border-gray-200">{row.stock}</td>
                        <td className="px-1 py-1 border-b border-r border-gray-200">
                          <input
                            type="number"
                            min="0"
                            className="w-full border-0 bg-transparent px-2 py-1 text-xs text-right focus:outline-none"
                            value={row.qty}
                            onChange={(event) => updateRow(row.key, { qty: event.target.value })}
                          />
                        </td>
                        <td className="px-3 py-1.5 text-gray-500 border-b border-r border-gray-200">{row.unit}</td>
                        <td className="px-1 py-1 border-b border-r border-gray-200">
                          <input
                            type="number"
                            min="0"
                            className="w-full border-0 bg-transparent px-2 py-1 text-xs text-right focus:outline-none"
                            value={row.rate}
                            onChange={(event) => updateRow(row.key, { rate: event.target.value })}
                          />
                        </td>
                        <td className={`px-3 py-1.5 text-right font-medium border-b border-r border-gray-200 bg-gray-50 ${rowTotal(row) < 0 ? "text-red-600" : "text-gray-700"}`}>{formatAmount(rowTotal(row))}</td>
                        <td className="px-1 py-1 border-b border-r border-gray-200">
                          <select
                            className="w-full min-w-[150px] border-0 bg-transparent px-2 py-1 text-xs focus:outline-none"
                            value={row.adjustmentTypeId}
                            onChange={(event) =>
                              updateRow(row.key, { adjustmentTypeId: event.target.value })
                            }
                          >
                            <option value="">Select</option>
                            {adjustmentTypes.map((adjType) => (
                              <option key={adjType.id} value={adjType.id}>
                                {adjType.name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-1 py-1.5 border-b border-r border-gray-200">
                          <StockEffectSelect
                            value={row.effect}
                            onChange={(effect) => updateRow(row.key, { effect })}
                          />
                        </td>
                        <td className="px-2 py-1.5 text-right border-b border-gray-200">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => removeRow(row.key)}
                              className="text-red-500 hover:text-red-700"
                              aria-label="Delete row"
                            >
                              <Trash2 size={16} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setNoteRowKey(row.key)}
                              className={`relative ${row.note ? "text-[#0146AD]" : "text-gray-400"} hover:text-[#0146AD]`}
                              aria-label="Item note"
                              title="Note"
                            >
                              <FileText size={16} />
                              {row.note && (
                                <span className="absolute -top-0.5 -right-0.5 h-1.5 w-1.5 rounded-full bg-[#0146AD]" />
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="border border-t-0 border-gray-200 rounded-b-lg px-3 py-2 flex items-center justify-between bg-white">
              <button
                type="button"
                onClick={addRow}
                className="flex items-center gap-1.5 text-xs font-semibold text-[#0146AD] transition-opacity hover:opacity-80"
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-full border-2 border-[#0146AD] text-sm leading-none">
                  +
                </span>
                Add New Row
              </button>
              <span className="text-xs text-gray-500 font-medium border border-[#0146AD] px-3 py-1 rounded">
                Total Items : {totalItemsQty} Nos
              </span>
            </div>

            <div className="grid grid-cols-12 gap-4 border border-gray-200 rounded-xl p-2 bg-[#ebf2fe]">
              <div className="col-span-12 space-y-3">
                <PaymentSection
                  type="stock_adjustment_create"
                  saleTotal={grandTotal}
                  paymentMethod=""
                  onPaymentMethodChange={() => {}}
                  payments={[]}
                  onPaymentsChange={() => {}}
                  narration={formState.narration || ""}
                  onNarrationChange={(n) => handleFormChange("narration", n)}
                />
              </div>
            </div>
          </div>

          <ActionFooter
            grandTotal={grandTotal}
            primaryLabel="Save"
            secondaryLabel="Save & Print"
            tertiaryLabel="Reset"
            primaryLoading={submitting}
            onPrimary={handleSaveClick}
            onSecondary={handleSaveAndPrintClick}
            onTertiary={handleReset}
          />
        </div>
      </div>

      <DeleteConfirmPopup
        open={confirmOpen}
        title="Save Stock Adjustment"
        message={`Confirm Stock Adjustment ${adjustmentNo || ""}? Stock levels will be updated.`}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmedSave}
        successOpen={successOpen}
        successMessage={`✓ Stock Adjustment ${savedAdjustmentNo} saved! Stock updated.`}
        successDuration={3000}
        onSuccessClose={() => setSuccessOpen(false)}
      />
      {unsavedNavigationWarning}

      <CommonModal
        open={Boolean(noteRow)}
        onClose={() => setNoteRowKey(null)}
        title={`Note — ${noteRow?.product_name || "Item"}`}
      >
        <textarea
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
          rows={4}
          placeholder="Add a note for this line item..."
          value={noteRow?.note || ""}
          onChange={(event) =>
            noteRow && updateRow(noteRow.key, { note: event.target.value })
          }
        />
        <div className="mt-3 flex justify-end">
          <button
            type="button"
            onClick={() => setNoteRowKey(null)}
            className="rounded-md bg-[#0146AD] px-5 py-1.5 text-sm text-white"
          >
            Done
          </button>
        </div>
      </CommonModal>

      <CreateItemDrawer
        open={itemDrawerOpen}
        onClose={() => setItemDrawerOpen(false)}
        onCreated={addRow}
      />

      <RightDrawer
        open={typeDrawerOpen}
        onClose={() => setTypeDrawerOpen(false)}
        title="New Adjustment Type"
      >
        <AdjustmentTypeForm
          onCancel={() => setTypeDrawerOpen(false)}
          onCreated={() => {
            setTypeDrawerOpen(false);
            loadTypes();
          }}
        />
      </RightDrawer>
    </Layout>
  );
}

// ─── New Adjustment Type (inline) ──────────────────────────────────────────
// Just the reason (Damaged, Recount, ...) — Stock In / Stock Out is set per
// row in the table itself via StockEffectSelect, not here.
function AdjustmentTypeForm({
  onCancel,
  onCreated,
}: {
  onCancel: () => void;
  onCreated: () => void;
}) {
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error("Enter a name for the adjustment type");
      return;
    }
    setSaving(true);
    try {
      // effect no longer chosen here — kept only because the backend still
      // requires the column; the row's own Stock Effect select is what
      // actually determines the signed quantity that gets saved.
      await createStockAdjustmentType({ name: name.trim(), effect: "out" });
      toast.success("Adjustment type created");
      onCreated();
    } catch (error: any) {
      toast.error(error?.response?.data?.detail || "Failed to create adjustment type");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4 text-sm">
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-600">Name</label>
        <input
          className={inputCls}
          placeholder="e.g. Damaged Goods"
          value={name}
          disabled={saving}
          autoFocus
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              handleSave();
            }
            if (event.key === "Escape") onCancel();
          }}
        />
      </div>
    </div>
  );
}

// ─── Stock Effect (per-row, manual Stock In / Stock Out) ──────────────────
const EFFECT_OPTIONS: { value: "in" | "out"; label: string }[] = [
  { value: "in", label: "Stock In" },
  { value: "out", label: "Stock Out" },
];

function StockEffectSelect({
  value,
  onChange,
}: {
  value: "in" | "out";
  onChange: (effect: "in" | "out") => void;
}) {
  const [open, setOpen] = useState(false);
  const [dropPos, setDropPos] = useState({ top: 0, left: 0, width: 0 });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const updateDropPos = () => {
    if (triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      setDropPos({
        top: rect.bottom + window.scrollY + 4,
        left: rect.left + window.scrollX,
        width: Math.max(rect.width, 110),
      });
    }
  };

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      const target = e.target as Node;
      const portalEl = document.getElementById("stock-effect-portal");
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        portalEl &&
        !portalEl.contains(target)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const dropdown = open
    ? createPortal(
        <div
          id="stock-effect-portal"
          style={{
            position: "absolute",
            top: dropPos.top,
            left: dropPos.left,
            width: dropPos.width,
            zIndex: 9999,
          }}
          className="overflow-hidden rounded-md border border-gray-200 bg-white shadow-lg"
        >
          {EFFECT_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                onChange(option.value);
                setOpen(false);
              }}
              className={`block w-full px-3 py-1.5 text-left text-xs font-semibold transition-colors ${
                option.value === value
                  ? option.value === "in"
                    ? "bg-green-50 text-green-700"
                    : "bg-red-50 text-red-700"
                  : "text-gray-600 hover:bg-gray-50"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>,
        document.body,
      )
    : null;

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => {
          updateDropPos();
          setOpen((prev) => !prev);
        }}
        className={`rounded px-2 py-0.5 text-xs font-semibold ${
          value === "in" ? "text-green-600" : "text-red-600"
        }`}
      >
        {value === "in" ? "Stock In" : "Stock Out"}
      </button>
      {dropdown}
    </div>
  );
}
