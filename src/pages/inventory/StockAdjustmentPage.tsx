import { getStockReport } from "../../services/inventory/StockService";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { FileText, Plus, Trash2 } from "lucide-react";

import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";
import ProductSearchInput, {
  findProductByBarcode,
  findProductById,
} from "../../components/common/ProductSearchInput";
import { useBarcodeScanner } from "../../hooks/useBarcodeScanner";
import CommonModal from "../../components/POS/CommonModal";
import Select from "../../components/common/Select";
import BillingField from "../../components/Billing/BillingField";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import BillingBasicInfoFields from "../../components/Billing/BillingBasicInfoFields";
import MoreSalesInfoDrawer from "../../components/Billing/MoreSalesInfoDrawer";
import CreateItemDrawer from "../../components/Billing/CreateItemDrawer";
import PaymentSection from "../../components/Billing/PaymentSection";
import { inputCls } from "../../components/Billing/billingStyles";
import ActionFooter from "../../components/Billing/ActionFooter";
import DeleteConfirmPopup from "../../components/common/DeleteConfirmPopup";
import RightDrawer from "../../components/common/RightDrawer";
import BatchSelectionModal from "../../components/Billing/BatchSelectionModal";
import BatchPickerModal from "../../components/Billing/BatchPickerModal";
import NewBatchModal from "../../components/Billing/NewBatchModal";
import NewInventoryUnitsModal, { type InventoryUnitLine } from "../../components/Billing/NewInventoryUnitsModal";
import SelectInventoryUnitsModal from "../../components/Billing/SelectInventoryUnitsModal";
import {
  isUnitTracked,
  saveErrorMessage,
  serialLineError,
  serialLocationError,
  serialPayloadFields,
  serialResetForEffect,
  serialResetForLocationChange,
  serialResetForProduct,
} from "./stockAdjustmentSerial";
import { usePrintModal } from "../../context/PrintModalContext";
import { getTenantCurrency } from "../../utils/printCompanyProfile";

import {
  getNextAdjustmentNo,
  createStockAdjustment,
  type StockAdjustmentItemPayload,
  type StockAdjustmentPayload,
} from "../../services/inventory/stockAdjustmentService";
import { createCheckoutStore, isUncertainOutcome } from "../../components/payment/checkoutIdempotency";
import { getBatchByBarcode, type Batch } from "../../services/inventory/batchService";
import {
  getStockAdjustmentTypes,
  createStockAdjustmentType,
  type StockAdjustmentType,
} from "../../services/inventory/stockAdjustmentTypeService";
import { todayLocalDate } from "../../utils/localDate";
import { useDocumentUnsavedWarning } from "../../hooks/useDocumentUnsavedWarning";
// @ts-expect-error UOM v3 unit picker is authored in JavaScript; its props are typed at each call site.
import UnitQuantityPicker from "../../components/inventory/UnitQuantityPicker";
import { useAuthStore } from "../../store/authStore";
import { canWrite } from "../../utils/permissionAliases";
import { formatMoney as formatAmount } from "../../utils/currency";
import { toNumber } from "../../utils/number";

type LineRow = {
  key: string;
  product_id: string;
  product_name: string;
  product_code: string;
  stock: number;
  unit: string;
  entered_unit_id: number | null;
  // UOM v3 S6: content for an Editable / Variable unit, the base-unit cost of the product, the server's
  // converted base quantity (display only) and whether the rate still follows the selected unit.
  package_content_qty: string;
  base_rate: number;
  base_qty: string | null;
  rate_follows_unit: boolean;
  qty: string;
  rate: string;
  adjustmentTypeId: string;
  effect: "in" | "out";
  note: string;
  // Batch fields — mirrors ProductTable's (Purchase/Sales) batch flow.
  // requires_batch comes straight off the selected product (Product.
  // requires_batch), same source of truth used server-side in
  // enforce_batch_required.
  requires_batch: boolean;
  batch_id: number | null;
  batch_no: string;
  batch_barcode: string | null;
  batch_expiry: string | null;
  batch_available: number | null;
  // Serial/IMEI units (see ./stockAdjustmentSerial.ts): new entries for a
  // Stock In line, exact existing AVAILABLE unit ids for a Stock Out line.
  tracking_mode: string;
  units: InventoryUnitLine[];
  unit_ids: number[];
};

const emptyRow = (): LineRow => ({
  key: `${Date.now()}-${Math.random()}`,
  product_id: "",
  product_name: "",
  product_code: "",
  stock: 0,
  unit: "Nos",
  entered_unit_id: null,
  package_content_qty: "",
  base_rate: 0,
  base_qty: null,
  rate_follows_unit: true,
  qty: "",
  rate: "0",
  adjustmentTypeId: "",
  effect: "out",
  note: "",
  requires_batch: false,
  batch_id: null,
  batch_no: "",
  batch_barcode: null,
  batch_expiry: null,
  batch_available: null,
  tracking_mode: "quantity",
  units: [],
  unit_ids: [],
});


export default function StockAdjustmentPage() {
  const navigate = useNavigate();
  const canCreateItem = useAuthStore((state) => canWrite(state.role, state.permissions, "ITEM"));
  const { openPrintForm } = usePrintModal();

  const [adjustmentNo, setAdjustmentNo] = useState("");
  const [adjustmentDate, setAdjustmentDate] = useState(todayLocalDate());
  const [adjustmentTypes, setAdjustmentTypes] = useState<StockAdjustmentType[]>([]);

  const [formState, setFormState] = useState<Record<string, any>>({});
  // Stock of every product at the selected stock location (GET /stock/report?location_id=).
  // null until it loads, or when it cannot load: rows then show the product's total stock.
  const [locationStock, setLocationStock] = useState<Record<number, { qty: number; unit?: string }> | null>(null);
  const locationStockRef = useRef<Record<number, { qty: number; unit?: string }> | null>(null);
  const [moreInfoOpen, setMoreInfoOpen] = useState(false);
  const [rows, setRows] = useState<LineRow[]>([emptyRow()]);
  const [submitting, setSubmitting] = useState(false);

  const [noteRowKey, setNoteRowKey] = useState<string | null>(null);
  const [itemDrawerOpen, setItemDrawerOpen] = useState(false);
  const [typeDrawerOpen, setTypeDrawerOpen] = useState(false);


  const [confirmOpen, setConfirmOpen] = useState(false);
  const [successOpen, setSuccessOpen] = useState(false);
  const [savedAdjustmentNo, setSavedAdjustmentNo] = useState("");
  const printAfterSaveRef = useRef(false);
  const adjustmentStoreRef = useRef(createCheckoutStore<StockAdjustmentPayload>());
  const [tenantCurrency, setTenantCurrency] = useState("");
  useEffect(() => {
    getTenantCurrency().then(setTenantCurrency).catch(() => {});
  }, []);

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
  }, []);

  const handleFormChange = (key: string, value: any) => {
    if (key === "stock_location_id" && String(formState.stock_location_id || "") !== String(value)) {
      setRows((prev) => prev.map((row) => ({ ...row, ...serialResetForLocationChange(row) })));
      setUnitsRowKey(null);
      setPickRowKey(null);
      const locId = value ? Number(value) : null;
      locationStockRef.current = null;
      setLocationStock(null);
      if (locId) {
        getStockReport(locId)
          .then((res) => {
            const items: any[] = res?.data?.data ?? [];
            const byId: Record<number, { qty: number; unit?: string }> = {};
            for (const item of items) {
              const productId = Number(item.product_id);
              if (productId) byId[productId] = { qty: toNumber(item.stock), unit: item.unit || undefined };
            }
            locationStockRef.current = byId;
            setLocationStock(byId);
            // A product with no stock row at this location has none there.
            setRows((prev) =>
              prev.map((row) =>
                row.product_id ? { ...row, stock: byId[Number(row.product_id)]?.qty ?? 0 } : row,
              ),
            );
          })
          .catch(() => {});
      }
    }
    setFormState((prev) => ({ ...prev, [key]: value }));
  };

  const updateRow = (key: string, patch: Partial<LineRow>) =>
    setRows((prev) => prev.map((row) => (row.key === key ? { ...row, ...patch } : row)));

  const handleProductSelect = (key: string, product: any) => {
    updateRow(key, {
      product_id: String(product.id),
      product_name: product.name ?? product.product_name ?? "",
      product_code: product.code ?? product.product_code ?? "",
      // Stock at the selected location (the server checks the same), not the all-location total.
      stock: locationStockRef.current
        ? locationStockRef.current[Number(product.id)]?.qty ?? 0
        : toNumber(product.stock_qty),
      unit: product.base_unit_name || product.stock_unit || product.unit_name || "Nos",
      entered_unit_id: product.base_unit_id ? Number(product.base_unit_id) : null,
      package_content_qty: "",
      base_rate: toNumber(product.purchase_cost),
      base_qty: null,
      rate_follows_unit: true,
      rate: String(product.purchase_cost ?? 0),
      requires_batch: Boolean(product.requires_batch),
      // A newly-selected product always starts with no batch attached —
      // matches ProductTable's same reset-on-reselect behaviour.
      batch_id: null,
      batch_no: "",
      batch_barcode: null,
      batch_expiry: null,
      batch_available: null,
      ...serialResetForProduct(product),
    });
  };

  // The rate is per selected unit. Until the user types a rate, it follows the server's conversion factor
  // (base cost x factor), so changing the unit never changes the value of the line.
  const applyUnitPreview = (key: string, snap: { base_qty?: string; conversion_factor?: string } | null) =>
    setRows((prev) => prev.map((row) => {
      if (row.key !== key) return row;
      const next = { ...row, base_qty: snap?.base_qty ?? null };
      if (snap && row.rate_follows_unit) {
        next.rate = String(Number((row.base_rate * toNumber(snap.conversion_factor || 1)).toFixed(6)));
      }
      return next;
    }));

  const addRow = () => setRows((prev) => [...prev, emptyRow()]);
  const removeRow = (key: string) =>
    setRows((prev) => (prev.length > 1 ? prev.filter((row) => row.key !== key) : prev));

  // ── Barcode scanner hook (warehouse scanning, Phase 2) ────────────────────
  // Batch barcode first (exact batch, mirrors POS's scan resolution order --
  // see docs/BATCH_BARCODE_SCANNING.md), falling back to product barcode.
  // Lands on the first empty row if one exists, otherwise appends a new row
  // -- so scanning repeatedly just fills the grid downward, same rhythm as
  // manually picking a product into each row one at a time.
  const ensureTargetRowKey = (): string => {
    const existingEmpty = rows.find((r) => !r.product_id);
    if (existingEmpty) return existingEmpty.key;
    const newRow = emptyRow();
    setRows((prev) => [...prev, newRow]);
    return newRow.key;
  };

  const handleBarcodeScanned = async (code: string) => {
    try {
      const res = await getBatchByBarcode(code);
      const batch = res?.data?.data;
      if (batch) {
        const targetKey = ensureTargetRowKey();
        const product = findProductById(batch.product_id);
        if (product) handleProductSelect(targetKey, product);
        applyBatchToRow(targetKey, {
          id: batch.batch_id,
          batch_no: batch.batch_no,
          barcode: batch.barcode,
          expiry_date: batch.expiry_date,
          quantity: batch.quantity,
        });
        toast.success(`Scanned batch ${batch.batch_no}`);
        return;
      }
    } catch {
      // 404 (or any lookup failure) -- fall through to product-barcode match,
      // same as pos.tsx's handleScan.
    }

    const product = findProductByBarcode(code);
    if (!product) {
      toast.error(`Barcode not found: ${code}`);
      return;
    }
    const targetKey = ensureTargetRowKey();
    handleProductSelect(targetKey, product);
    toast.success(`Scanned ${product.name ?? product.product_name ?? "product"}`);
  };

  useBarcodeScanner({ onScan: handleBarcodeScanned });

  // ── Batch flow (mirrors ProductTable's Purchase-side batch flow) ─────────
  // Keyed by row.key (not index) so it stays correct if rows are
  // added/removed while a batch flow is open for a specific row.
  const [batchRowKey, setBatchRowKey] = useState<string | null>(null);
  const [batchStep, setBatchStep] = useState<"selection" | "existing" | "create" | null>(null);

  const batchRow = rows.find((r) => r.key === batchRowKey) || null;

  // ── Serial/IMEI unit flows (reuse Purchase entry + Sales picker modals) ──
  const [unitsRowKey, setUnitsRowKey] = useState<string | null>(null);
  const [pickRowKey, setPickRowKey] = useState<string | null>(null);
  const unitsRow = rows.find((r) => r.key === unitsRowKey) || null;
  const pickRow = rows.find((r) => r.key === pickRowKey) || null;

  const openBatchFlow = (key: string) => {
    setBatchRowKey(key);
    setBatchStep("selection");
  };
  const closeBatchFlow = () => {
    setBatchRowKey(null);
    setBatchStep(null);
  };

  const applyBatchToRow = (key: string, batch: {
    id: number; batch_no: string; barcode?: string | null; expiry_date?: string | null; quantity: number;
  }) => {
    const row = rows.find((r) => r.key === key);
    if (row && row.effect === "out") {
      const requested = Math.abs(toNumber(row.base_qty ?? row.qty));
      if (requested > 0 && requested > batch.quantity) {
        toast.error(
          `Batch ${batch.batch_no} only has ${batch.quantity} available — requested ${requested}. ` +
          `You can still save; the server will reject it if quantity isn't corrected.`,
          { duration: 6000 },
        );
      }
    }
    updateRow(key, {
      batch_id: batch.id,
      batch_no: batch.batch_no,
      batch_barcode: batch.barcode || null,
      batch_expiry: batch.expiry_date || null,
      batch_available: batch.quantity,
    });
  };

  const handleBatchPicked = (batch: Batch) => {
    if (!batchRowKey) return;
    applyBatchToRow(batchRowKey, batch as any);
    closeBatchFlow();
  };

  const handleBatchCreated = (batch: Batch) => {
    if (!batchRowKey) return;
    // New batch always starts at quantity 0 (see NewBatchModal — no qty
    // field, deliberately, per the Purchase->Batch fix's design: the
    // *adjustment itself* is what applies the quantity, exactly once).
    applyBatchToRow(batchRowKey, batch as any);
    closeBatchFlow();
  };

  // Batch-barcode scan, reusing the same GET /batch/by-barcode/{barcode}
  // endpoint POS uses. Distinguishes "not found" (404 — tell the user, try
  // something else) from an actual lookup failure (network/5xx — tell the
  // user the lookup itself failed, don't imply the barcode is simply
  // unknown). Batch.ean is never used here, same rule as everywhere else.
  const handleBatchScan = async (barcode: string) => {
    if (!batchRowKey) return;
    const row = rows.find((r) => r.key === batchRowKey);
    if (!row) return;
    try {
      const res = await getBatchByBarcode(barcode);
      const batch = res?.data?.data;
      if (!batch) return; // shouldn't happen — 404 goes through the catch below
      if (row.product_id && Number(batch.product_id) !== Number(row.product_id)) {
        toast.error(`This barcode belongs to a different product (${batch.product_name || "unknown"}), not ${row.product_name}.`);
        return;
      }
      applyBatchToRow(batchRowKey, {
        id: batch.batch_id, batch_no: batch.batch_no, barcode: batch.barcode,
        expiry_date: batch.expiry_date, quantity: batch.quantity,
      });
      closeBatchFlow();
    } catch (err: any) {
      const status = err?.response?.status;
      if (status === 404) {
        toast.error(`No batch found for barcode "${barcode}".`);
      } else {
        toast.error(`Batch lookup failed (${status ? `HTTP ${status}` : "network error"}) — try again.`);
      }
    }
  };

  // row.effect is derived from the selected Adjustment Type (see the
  // adjustmentTypeId <Select> onChange) — Stock In/Out is fixed per type,
  // not chosen independently per row. Signed so the total shown here
  // matches what gets saved and later shown in the Stock Adjustment Report
  // (net value impact, not gross value).
  const rowTotal = (row: LineRow) => {
    const magnitude = Math.max(0, toNumber(row.qty)) * Math.max(0, toNumber(row.rate));
    return row.effect === "out" ? -magnitude : magnitude;
  };

  const grandTotal = useMemo(() => rows.reduce((sum, row) => sum + rowTotal(row), 0), [rows]);
  const totalItemsQty = useMemo(() => rows.reduce((sum, row) => sum + Math.max(0, toNumber(row.qty)), 0), [rows]);
  const unitTotalsLabel = useMemo(() => {
    const byUnit = new Map<string, number>();
    for (const row of rows) {
      const q = Math.max(0, toNumber(row.qty));
      if (!row.product_id && q === 0) continue;
      const unit = row.unit || "Nos";
      byUnit.set(unit, (byUnit.get(unit) ?? 0) + q);
    }
    if (byUnit.size === 0) return "0 Nos";
    return Array.from(byUnit.entries())
      .map(([unit, qty]) => `${Number(qty.toFixed(4))} ${unit}`)
      .join(" + ");
  }, [rows]);

  const unsavedNavigationWarning = useDocumentUnsavedWarning({
    formState,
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
    // Client-side mirror of enforce_batch_required (services/inventory/
    // expiryPolicyService.py) — same rule, checked here too so the user
    // sees it before hitting Save instead of only after a 400 comes back.
    // Only applies to "out" lines — an "in" line is receiving stock, not
    // depleting a specific batch, so nothing to require a batch against.
    const missingBatch = validRows.find(
      (row) => row.requires_batch && row.effect === "out" && !row.batch_id,
    );
    if (missingBatch) {
      toast.error(`${missingBatch.product_name} requires a batch to be selected for a Stock Out adjustment.`);
      return null;
    }
    const outExceedsStock = validRows.find((row) => {
      if (row.effect !== "out") return false;
      const entered = Math.max(0, toNumber(row.qty));
      const baseNeeded = row.base_qty != null ? Math.max(0, toNumber(row.base_qty)) : entered;
      return baseNeeded > row.stock;
    });
    if (outExceedsStock) {
      toast.error(
        `Stock Out quantity for ${outExceedsStock.product_name} exceeds available stock (${outExceedsStock.stock} ${outExceedsStock.unit}).`,
      );
      return null;
    }
    // Serial/IMEI lines must carry exactly |qty| units (UX mirror of the
    // backend's count rule -- the backend re-validates everything).
    for (const row of validRows) {
      const locationError = serialLocationError(row, formState.stock_location_id);
      if (locationError) {
        toast.error(locationError);
        return null;
      }
      const serialError = serialLineError(row);
      if (serialError) {
        toast.error(serialError);
        return null;
      }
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
        ...(row.entered_unit_id ? { entered_unit_id: row.entered_unit_id } : {}),
        ...(row.entered_unit_id && row.package_content_qty ? { package_content_qty: row.package_content_qty } : {}),
        unit_cost: toNumber(row.rate),
        reason: [adjType?.name, row.note].filter(Boolean).join(" — ") || null,
        batch_id: row.batch_id ?? null,
        ...serialPayloadFields(row),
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

  const openSerialUnitFlow = (row: LineRow) => {
    const locationError = serialLocationError(row, formState.stock_location_id);
    if (locationError) {
      toast.error(locationError);
      return;
    }
    if (row.effect === "in") setUnitsRowKey(row.key);
    else setPickRowKey(row.key);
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
      const payload: StockAdjustmentPayload = {
        reference_no: formState.reference_no?.trim() || null,
        stock_location_id: formState.stock_location_id ? Number(formState.stock_location_id) : null,
        employee_id: formState.employee_id ? Number(formState.employee_id) : null,
        adjustment_date: adjustmentDate || null,
        narration: formState.narration || null,
        items,
      };
      // One idempotency key per logical save. After an uncertain outcome (no response /
      // gateway timeout) the original key AND request are resent unchanged, so a retry
      // can never post the adjustment twice.
      const store = adjustmentStoreRef.current;
      const resumed = store.resume(payload);
      if (resumed.kind === "conflict") {
        toast.error(
          "The previous save was not confirmed and the form has changed. Check the Stock Adjustment report for the earlier entry, then press Save again to save the changed adjustment.",
          { duration: 8000 },
        );
        return;
      }
      let key: string;
      let sendPayload: StockAdjustmentPayload;
      if (resumed.kind === "resume") {
        key = resumed.key;
        sendPayload = resumed.payload;
      } else {
        sendPayload = payload;
        key = store.start(payload, payload).key;
      }
      try {
        await createStockAdjustment({ ...sendPayload, idempotency_key: key });
      } catch (err: any) {
        const uncertain = isUncertainOutcome(err);
        store.settle(uncertain ? "uncertain" : "rejected");
        if (uncertain) {
          toast.error("Save not confirmed. Press Save again to retry safely, or check the Stock Adjustment report.", { duration: 8000 });
          return;
        }
        throw err;
      }
      store.settle("success");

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
      toast.error(saveErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  const handlePrint = () => {
    const items = buildItems();
    openPrintForm("report", buildPrintSnapshot(items || []));
  };

  const handleReset = () => {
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

        <div className="min-w-0 bg-white rounded-xl shadow">
          <BillingHeaderCard
            type="stock_adjustment_create"
            title="Stock Adjustment"
            onPrintClick={handlePrint}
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

          <div className="grid grid-cols-1 gap-4 px-5 py-4 sm:grid-cols-3">
            <BillingField label="Reference No">
              <input
                className={inputCls}
                value={formState.reference_no || ""}
                onChange={(event) => handleFormChange("reference_no", event.target.value)}
                placeholder="Reference No"
              />
            </BillingField>
          </div>

          <div className="space-y-4 p-3 pb-40 sm:p-4 sm:pb-24">
            <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                {canCreateItem && (
                  <button
                    type="button"
                    onClick={() => setItemDrawerOpen(true)}
                    className="flex items-center gap-1 rounded-lg bg-[#0146AD] px-4 py-2 text-xs font-medium text-white"
                  >
                    <Plus size={14} /> Create New Item
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setTypeDrawerOpen(true)}
                  className="flex items-center gap-1 rounded-lg bg-[#0146AD] px-4 py-2 text-xs font-medium text-white"
                >
                  <Plus size={14} /> New Adjustment Type
                </button>
              </div>
            </div>

            <div>
            <div className="border border-gray-200 rounded-t-lg overflow-x-auto">
              <table className="w-full min-w-[1080px] text-sm border-separate border-spacing-0">
                <thead>
                  <tr className="bg-[#f0f4fa] text-gray-500 text-[11px] font-semibold uppercase tracking-wide">
                    <th className="px-3 py-2 text-left w-8 border-b border-r border-gray-200">#</th>
                    <th className="px-3 py-2 text-left border-b border-r border-gray-200">Code Or Item Name</th>
                    <th className="px-3 py-2 text-left border-b border-r border-gray-200">Stock</th>
                    <th className="px-3 py-2 text-left border-b border-r border-gray-200">Qty</th>
                    <th className="px-3 py-2 text-left border-b border-r border-gray-200">Unit</th>
                    <th className="px-3 py-2 text-left border-b border-r border-gray-200">Batch</th>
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
                                onClick={() => updateRow(row.key, { product_id: "", product_name: "", product_code: "", stock: 0, ...serialResetForProduct(null) })}
                                className="shrink-0 text-lg leading-none text-slate-400 hover:text-red-600"
                              >
                                x
                              </button>
                            </div>
                          ) : (
                            <ProductSearchInput
                              forPurchase
                              locationStock={locationStock ?? undefined}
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
                            onChange={(event) => {
                              const raw = event.target.value;
                              if (raw !== "" && Number(raw) < 0) {
                                updateRow(row.key, { qty: "0" });
                                return;
                              }
                              updateRow(row.key, { qty: raw });
                            }}
                          />
                          {row.product_id && row.effect === "out" && (() => {
                            const entered = Math.max(0, toNumber(row.qty));
                            const baseNeeded = row.base_qty != null ? Math.max(0, toNumber(row.base_qty)) : entered;
                            return baseNeeded > row.stock ? (
                              <span className="block px-1 text-right text-[10px] font-medium text-red-600">
                                Exceeds stock ({row.stock})
                              </span>
                            ) : null;
                          })()}
                          {row.product_id && isUnitTracked(row.tracking_mode) && (() => {
                            const required = Math.abs(toNumber(row.qty));
                            const count = row.effect === "in" ? row.units.length : row.unit_ids.length;
                            const ok = required > 0 && count === required;
                            const label = row.tracking_mode === "imei" ? "IMEI" : "Serial";
                            return (
                              <button
                                type="button"
                                data-testid={`serial-units-${row.key}`}
                                onClick={() => openSerialUnitFlow(row)}
                                className={`mt-0.5 w-full rounded px-1 text-[10px] ${ok ? "text-[#0146AD] hover:bg-blue-50" : "text-red-500 hover:bg-red-50"}`}
                                title={row.effect === "in"
                                  ? `Enter ${required} new ${label} value(s)`
                                  : `Select the exact ${label} unit(s) being removed`}
                              >
                                {row.effect === "in" ? `${label}s ${count}/${required}` : `Units ${count}/${required}`}
                              </button>
                            );
                          })()}
                        </td>
                        <td className="px-1 py-1 text-gray-500 border-b border-r border-gray-200">
                          {row.product_id && !isUnitTracked(row.tracking_mode) ? (
                            <UnitQuantityPicker
                              productId={Number(row.product_id)}
                              unitId={row.entered_unit_id}
                              qty={row.qty}
                              content={row.package_content_qty}
                              side="stock"
                              unitLabel={row.unit}
                              onChange={({ unit_id, package_content_qty }: { unit_id: number; package_content_qty: string }) =>
                                updateRow(row.key, { entered_unit_id: unit_id, package_content_qty, rate_follows_unit: true })}
                              onPreview={(snap: { base_qty?: string; conversion_factor?: string } | null) =>
                                applyUnitPreview(row.key, snap)}
                            />
                          ) : (
                            <span className="px-2">{row.unit}</span>
                          )}
                        </td>
                        <td className="px-2 py-1.5 min-w-[150px] border-b border-r border-gray-200">
                          {row.product_id ? (
                            <button
                              type="button"
                              onClick={() => openBatchFlow(row.key)}
                              className={`flex w-full flex-col items-start rounded px-1.5 py-1 text-left text-xs transition-colors ${
                                row.batch_no
                                  ? "text-[#0146AD] hover:bg-blue-50"
                                  : row.requires_batch
                                    ? "text-red-500 hover:bg-red-50"
                                    : "text-gray-400 hover:bg-gray-100"
                              }`}
                              title={
                                row.batch_no
                                  ? `Batch ${row.batch_no}${row.batch_expiry ? ` — exp ${row.batch_expiry}` : ""}`
                                  : row.requires_batch
                                    ? "Batch required for a Stock Out on this product — click to select"
                                    : "Optional — click to attach a batch"
                              }
                            >
                              {row.batch_no ? (
                                <>
                                  <span className="font-medium">{row.batch_no}</span>
                                  <span className="text-[10px] text-gray-400">
                                    {row.batch_expiry ? `exp ${row.batch_expiry}` : "no expiry"} · avail {row.batch_available ?? "-"}
                                  </span>
                                </>
                              ) : (
                                <span>{row.requires_batch ? "Batch required" : "+ Batch"}</span>
                              )}
                            </button>
                          ) : (
                            <span className="text-xs text-gray-300">—</span>
                          )}
                        </td>
                        <td className="px-1 py-1 border-b border-r border-gray-200">
                          <input
                            type="number"
                            min="0"
                            className="w-full border-0 bg-transparent px-2 py-1 text-xs text-right focus:outline-none"
                            value={row.rate}
                            onChange={(event) => {
                              const raw = event.target.value;
                              if (raw !== "" && Number(raw) < 0) {
                                updateRow(row.key, { rate: "0", rate_follows_unit: false });
                                return;
                              }
                              updateRow(row.key, { rate: raw, rate_follows_unit: false });
                            }}
                          />
                        </td>
                        <td className={`px-3 py-1.5 text-right font-medium border-b border-r border-gray-200 bg-gray-50 ${rowTotal(row) < 0 ? "text-red-600" : "text-gray-700"}`}>{formatAmount(rowTotal(row))}</td>
                        <td className="px-1 py-1 border-b border-r border-gray-200">
                          <Select
                            className="w-full min-w-[150px] border-0 bg-transparent px-2 py-1 text-xs focus:outline-none"
                            value={row.adjustmentTypeId}
                            onChange={(event) => {
                              const selected = adjustmentTypes.find(
                                (t) => String(t.id) === event.target.value,
                              );
                              const nextEffect = selected?.effect === "in" ? "in" : "out";
                              updateRow(row.key, {
                                adjustmentTypeId: event.target.value,
                                // Direction follows the type — see AdjustmentTypeForm.
                                effect: nextEffect,
                                // Units entered for one direction don't apply to the other.
                                ...serialResetForEffect(row, nextEffect),
                              });
                            }}
                          >
                            <option value="">Select</option>
                            {adjustmentTypes.map((adjType) => (
                              <option key={adjType.id} value={adjType.id}>
                                {adjType.name} ({adjType.effect === "in" ? "Stock In" : "Stock Out"})
                              </option>
                            ))}
                          </Select>
                        </td>
                        <td className="px-1 py-1.5 border-b border-r border-gray-200">
                          <StockEffectBadge value={row.effect} />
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
                Total Items : {unitTotalsLabel}
              </span>
            </div>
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
            sticky
            grandTotal={grandTotal}
            currency={tenantCurrency || ""}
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

      <BatchSelectionModal
        open={batchStep === "selection"}
        onClose={closeBatchFlow}
        onCreateNew={() => setBatchStep("create")}
        onSelectExisting={() => setBatchStep("existing")}
        onScanBarcode={handleBatchScan}
        // Stock Out can only draw from a batch that already exists — you
        // can't take stock out of a batch you're creating in the same
        // breath. Stock In (or no adjustment type picked yet) allows both.
        hideCreateNew={batchRow?.effect === "out"}
      />

      <BatchPickerModal
        open={batchStep === "existing"}
        onClose={closeBatchFlow}
        productId={batchRow ? Number(batchRow.product_id) || null : null}
        productName={batchRow?.product_name || ""}
        onSelect={handleBatchPicked}
      />

      <NewBatchModal
        open={batchStep === "create"}
        onClose={closeBatchFlow}
        onBack={() => setBatchStep("selection")}
        productId={batchRow ? Number(batchRow.product_id) || null : null}
        productName={batchRow?.product_name || ""}
        defaultPurchaseCost={batchRow ? Number(batchRow.rate) || 0 : 0}
        onCreated={handleBatchCreated}
      />

      <NewInventoryUnitsModal
        open={!!unitsRow}
        onClose={() => setUnitsRowKey(null)}
        productName={unitsRow?.product_name || ""}
        trackingMode={unitsRow?.tracking_mode === "imei" ? "imei" : "serial"}
        requiredQty={unitsRow ? Math.abs(toNumber(unitsRow.qty)) : 0}
        existingUnits={unitsRow?.units}
        onSave={(units) => {
          if (unitsRowKey) updateRow(unitsRowKey, { units, unit_ids: [] });
          setUnitsRowKey(null);
        }}
      />

      <SelectInventoryUnitsModal
        open={!!pickRow}
        onClose={() => setPickRowKey(null)}
        productId={pickRow ? Number(pickRow.product_id) || null : null}
        productName={pickRow?.product_name || ""}
        trackingMode={pickRow?.tracking_mode === "imei" ? "imei" : "serial"}
        locationId={formState.stock_location_id ? Number(formState.stock_location_id) : null}
        requireLocationMatch
        existingUnitIds={pickRow?.unit_ids}
        onSave={(unitIds) => {
          if (pickRowKey) updateRow(pickRowKey, { unit_ids: unitIds, units: [] });
          setPickRowKey(null);
        }}
      />
    </Layout>
  );
}

// ─── New Adjustment Type (inline) ──────────────────────────────────────────
// Stock Adjustment Type is the SOURCE OF TRUTH for direction — the reason
// (Damaged, Recount, Found Extra...) has a fixed Stock In/Out effect chosen
// here once, at type-creation time. It is NOT chosen per-row on the
// adjustment itself (see StockEffectBadge below — read-only display,
// derived from whichever type the row has selected).
function AdjustmentTypeForm({
  onCancel,
  onCreated,
}: {
  onCancel: () => void;
  onCreated: () => void;
}) {
  const [name, setName] = useState("");
  const [effect, setEffect] = useState<"in" | "out">("out");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error("Enter a name for the adjustment type");
      return;
    }
    setSaving(true);
    try {
      await createStockAdjustmentType({ name: name.trim(), effect });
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
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-600">Stock Effect</label>
        <div className="grid grid-cols-2 gap-2 text-xs">
          {(
            [
              ["in", "Stock In"],
              ["out", "Stock Out"],
            ] as [ "in" | "out", string][]
          ).map(([value, label]) => (
            <label
              key={value}
              className={`flex items-center gap-1.5 rounded border px-2 py-1.5 cursor-pointer ${
                effect === value
                  ? value === "in"
                    ? "border-green-500 bg-green-50 text-green-700"
                    : "border-red-500 bg-red-50 text-red-700"
                  : "border-slate-300 text-slate-600"
              }`}
            >
              <input
                type="radio"
                name="inline-effect"
                value={value}
                checked={effect === value}
                onChange={() => setEffect(value)}
              />
              {label}
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Stock Effect (read-only, derived from the row's Adjustment Type) ─────
// Direction is fixed by the chosen type (StockAdjustmentType.effect) — this
// is display-only so the user can see what will happen before saving, not
// an independent control. Backend recomputes the sign from the type either
// way, so this can never disagree with what actually gets saved.
function StockEffectBadge({ value }: { value: "in" | "out" }) {
  return (
    <span
      className={`inline-block rounded px-2 py-0.5 text-xs font-semibold ${
        value === "in" ? "bg-green-50 text-green-600" : "bg-red-50 text-red-600"
      }`}
    >
      {value === "in" ? "Stock In" : "Stock Out"}
    </span>
  );
}
