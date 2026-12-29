import { useEffect, useRef, useState } from "react";
import { getSupplierById } from "../../services/creations/supplierService";
import { withPartyIdentity } from "../../utils/printPartyIdentity";
import { useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { createCheckoutStore, isUncertainOutcome } from "../../components/payment/checkoutIdempotency";
import { apiErrorMessage } from "../../utils/apiError";
import { todayLocalDate } from "../../utils/localDate";

import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import BillingBasicInfoFields from "../../components/Billing/BillingBasicInfoFields";
import BillingField from "../../components/Billing/BillingField";
import { inputCls, selectCls } from "../../components/Billing/billingStyles";
import SupplierSearchInput from "../../components/common/SupplierSearchInput";
import ProductTable, { type PresetItem } from "../../components/Billing/ProductTable";
import PurchaseReturnInventoryUnitSelector from "../../components/inventory/PurchaseReturnInventoryUnitSelector";
import PaymentSection from "../../components/Billing/PaymentSection";
import SummaryCard from "../../components/Billing/SummaryCard";
import ActionFooter from "../../components/Billing/ActionFooter";
import MoreSalesInfoDrawer from "../../components/Billing/MoreSalesInfoDrawer";
import DeleteConfirmPopup from "../../components/common/DeleteConfirmPopup";
import DraftsModal, { type DraftRow } from "../../components/common/DraftsModal";
import { usePrintModal } from "../../context/PrintModalContext";
import { useAuthStore } from "../../store/authStore";
import {
  updateFormStateWithSharedMoreInfo,
  useSharedMoreInfoDefaults,
} from "../../components/Billing/sharedMoreInfo";
import { usePersistentBooleanState } from "../../hooks/usePersistentBooleanState";
import { useDocumentUnsavedWarning } from "../../hooks/useDocumentUnsavedWarning";
// role: "user" = normal user, employee/branch locked in More Info drawer

// ── fix #1: correct service path (was "Purchasereturnservice " — wrong case, trailing space)
import {
  getNextReturnNo,
  getReturnableItems,
  createPurchaseReturn,
  updatePurchaseReturn,
  getPurchaseReturnById,
  getPurchaseReturnDrafts,
  deleteDraftPurchaseReturn,
  getReturnableInventoryUnits,
  createInventoryUnitPurchaseReturn,
  type ReturnableItem,
  type ReturnableInventoryUnit,
  type PurchaseReturnItemCreate,
  type PurchaseReturnCreate,
} from "../../services/inventory/purchaseReturnService";
import { getAllPurchases } from "../../services/inventory/purchaseService";
import type { PurchaseOrderItemCreate } from "../../services/inventory/purchaseOrderService";
import { getPrintablePaymentMode } from "../../utils/printBankDetails";
import { toPresetItems, toPurchaseReturnPayloadItems } from "./purchaseReturnLines";
import { createBasePrintSnapshot, getTenantCurrency, usePrintCompanyProfile } from "../../utils/printCompanyProfile";
import { printBranchOf } from "../../utils/printBranch";
import Select from "../../components/common/Select";
import { previewSourceReturn } from "../../utils/purchaseReturnSourcePreview";
import { findOverReturn, previewUnitReturn, toSourceRequests } from "../../utils/purchaseReturnMapping";

// ─── Purchase Return Form ─────────────────────────────────────────────────────

interface ReturnFormProps {
  formState: Record<string, any>;
  onFormChange: (key: string, value: any) => void;
  purchases: any[];
  onSelectPurchase: (purchaseId: string) => void;
  advancedOpen: boolean;
}

function PurchaseReturnForm({
  formState,
  onFormChange,
  purchases,
  onSelectPurchase,
  advancedOpen,
}: ReturnFormProps) {
  const h = (key: string, val: any) => onFormChange(key, val);

  if (!advancedOpen) return null;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <div>
          <SupplierSearchInput
            hideCashOption
            value={formState.supplier_id ?? null}
            label={formState.supplier_name || ""}
            onChange={(id, supplier) => {
              if (formState.purchase_id && Number(formState.supplier_id) !== Number(id)) {
                onSelectPurchase("");
              }
              h("supplier_id", id);
              h("supplier_name", supplier.name);
              h("phone", supplier.phone || "");
            }}
            onClear={() => {
              if (formState.purchase_id) {
                onSelectPurchase("");
              }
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

        <BillingField label="Purchase Invoice *">
          <Select
            value={formState.purchase_id || ""}
            onChange={(e) => onSelectPurchase(e.target.value)}
            className={selectCls}
          >
            <option value="">Select Purchase Invoice</option>
            {(formState.supplier_id != null && formState.supplier_id !== ""
              ? purchases.filter((p: any) => Number(p.supplier_id) === Number(formState.supplier_id))
              : purchases
            ).map((p: any) => (
              <option key={p.id} value={p.id}>
                {p.purchase_no} — {p.supplier_name}
              </option>
            ))}
          </Select>
          <p className="mt-1 text-[11px] text-slate-500">
            Select the source purchase invoice to load returnable lines.
          </p>
        </BillingField>
      </div>

      <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
        <input
          type="checkbox"
          checked={Boolean(formState.generate_debit_note)}
          onChange={(e) => h("generate_debit_note", e.target.checked)}
        />
        Generate Debit Note
      </label>

    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function PurchaseReturnPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const type = "purchase_return";
  const { openPrintForm } = usePrintModal();
  // backend purchase_return has no user_id column — only need role for UI lock
  const role = useAuthStore((s) => s.role);
  const canUseSerializedInventory = useAuthStore((s) => s.businessCategory) === "HYPERMARKET";
  const isNormalUser = role === "user";

  const [formState, setFormState] = useState<Record<string, any>>({
    return_date: todayLocalDate(),
  });
  useSharedMoreInfoDefaults(setFormState);

  const [purchases, setPurchases] = useState<any[]>([]);
  const [presetItems, setPresetItems] = useState<PresetItem[] | undefined>(undefined);
  const [loadingItems, setLoadingItems] = useState(false);
  const [returnableUnits, setReturnableUnits] = useState<ReturnableInventoryUnit[]>([]);
  const [selectedUnitIds, setSelectedUnitIds] = useState<number[]>([]);
  const [, setSelectedCount] = useState(0);

  const [saving, setSaving] = useState(false);
  const [subTotal, setSubTotal] = useState(0);
  const [taxAmount, setTaxAmount] = useState(0);
  // Presentation only (SummaryCard "Taxable Amount" / "GST Amount (18%)" rows), same wiring as Sales Invoice.
  const [taxableTotal, setTaxableTotal] = useState(0);
  const [taxRate, setTaxRate] = useState<number | "multiple" | null>(null);
  const companyTaxProfile = usePrintCompanyProfile();
  const [taxComponents, setTaxComponents] = useState<{ component_name: string; amount: number }[]>([]);
  const [itemsTotal, setItemsTotal] = useState(0); // subTotal + tax, pre discount/adjustment
  const [grandTotal, setGrandTotal] = useState(0); // final total, owned by SummaryCard
  const [tenantCurrency, setTenantCurrency] = useState("");
  useEffect(() => {
    getTenantCurrency().then(setTenantCurrency).catch(() => {});
  }, []);

  const [discountAmount, setDiscountAmount] = useState(0);
  const [adjustmentAmount, setAdjustmentAmount] = useState(0);
  // Reverse charge: from the source purchase's snapshot (or the supplier when unlinked); a loaded return
  // keeps its own snapshot. Refund then excludes tax, as the backend computes it.
  const [reverseCharge, setReverseCharge] = useState(false);
  const [sourceReverseCharge, setSourceReverseCharge] = useState<boolean | null>(null);
  const loadedReturnReverseChargeRef = useRef<boolean | null>(null);

  const [basicOpen, setBasicOpen] = usePersistentBooleanState(
    "paynttax.purchaseReturn.header.basicOpen",
    true,
  );
  const [advancedOpen, setAdvancedOpen] = usePersistentBooleanState(
    "paynttax.purchaseReturn.header.advancedOpen",
    true,
  );
  const [moreInfoOpen, setMoreInfoOpen] = useState(false);
  const unsavedNavigationWarning = useDocumentUnsavedWarning({
    formState,
    pageName: "Purchase Return",
    prefillItems: presetItems,
    defaultValues: { return_date: todayLocalDate() },
    totals: [subTotal, taxAmount, itemsTotal, grandTotal, discountAmount, adjustmentAmount],
  });

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [successOpen, setSuccessOpen] = useState(false);
  const [draftsOpen, setDraftsOpen] = useState(false);
  const [savedReturnNo, setSavedReturnNo] = useState("");

  const getItemsRef = useRef<(() => PurchaseOrderItemCreate[]) | null>(null);
  // fix #6: ref pattern avoids stale closure in async save handler
  const printAfterSaveRef = useRef(false);
  const loadedRouteStateRef = useRef(false);
  const loadedReturnIdRef = useRef<number | null>(null);
  const unitReturnIdempotencyRef = useRef<string | null>(null);
  // Quantity returns: frozen key + request while a create's outcome is unknown (timeout / no response).
  const quantityReturnStoreRef = useRef(createCheckoutStore<PurchaseReturnCreate>());
  // `saving` state is async: a fast double click could enter performSave twice before it renders.
  const saveInFlightRef = useRef(false);
  const routeState = location.state as
    | {
        source?: string;
        purchaseId?: number;
        returnId?: number;
        /** Arrived from one IMEI/serial unit: pick only that unit, no quantity lines. */
        unitId?: number;
      }
    | null;
  const isPurchaseReturnReportOpen =
    routeState?.source === "purchase-return-report-open" && Boolean(routeState.returnId);
  // fix #5: maps product_id → returnable_qty for over-qty validation
  const returnableLimitRef = useRef<Map<number, number>>(new Map());
  const returnableBaseLimitRef = useRef<Map<number, { unitId: number; qty: number }>>(new Map());
  // Saved source lines of the selected purchase (empty for standalone / loaded saved returns): drives the exact
  // refund preview, mirroring what the server derives on save.
  const [sourceLines, setSourceLines] = useState<ReturnableItem[]>([]);
  const [editingReturnId, setEditingReturnId] = useState<number | null>(null);
  const [productTableResetKey, setProductTableResetKey] = useState(0);
  const [paymentLoadKey, setPaymentLoadKey] = useState(0);

  // New return: linked purchase snapshot wins; an unlinked return follows the supplier's flag.
  useEffect(() => {
    if (editingReturnId) return; // loaded return: the loader set its saved snapshot
    if (formState.purchase_id) {
      setReverseCharge(!!sourceReverseCharge);
      return;
    }
    const id = Number(formState.supplier_id);
    if (!(id > 0)) {
      setReverseCharge(false);
      return;
    }
    let cancelled = false;
    getSupplierById(id)
      .then((res) => {
        const sup = res?.data?.data ?? res?.data;
        if (!cancelled) setReverseCharge(!!sup?.reverse_charge);
      })
      .catch(() => {
        if (!cancelled) setReverseCharge(false);
      });
    return () => {
      cancelled = true;
    };
  }, [editingReturnId, formState.purchase_id, formState.supplier_id, sourceReverseCharge]);

  const loadNextReturnNo = () => {
    getNextReturnNo()
      .then((res) => {
        const return_no = res.data?.data?.return_no ?? "PRTN-0001";
        setFormState((prev) => ({ ...prev, return_no }));
      })
      .catch(() => {});
  };

  useEffect(() => {
    if (!isPurchaseReturnReportOpen) loadNextReturnNo();
    getAllPurchases()
      .then((res) => {
        const raw = res?.data?.data ?? res?.data ?? [];
        setPurchases(raw);
      })
      .catch(() => {});
  }, [isPurchaseReturnReportOpen]);

  const handleFormChange = (key: string, value: any) =>
    updateFormStateWithSharedMoreInfo(setFormState, key, value);

  const handleSelectPurchase = (purchaseId: string, unitId?: number) => {
    setFormState((prev) => ({
      ...prev,
      purchase_id: purchaseId,
      supplier_id: undefined,
      supplier_name: "",
      phone: "",
    }));
    setPresetItems(undefined);
    setReturnableUnits([]);
    setSelectedUnitIds([]);
    unitReturnIdempotencyRef.current = null;
    setSourceLines([]);
    setSourceReverseCharge(null);
    returnableLimitRef.current = new Map();
    returnableBaseLimitRef.current = new Map();

    if (!purchaseId) return;

    setLoadingItems(true);
    Promise.all([
      getReturnableItems(Number(purchaseId)),
      canUseSerializedInventory
        ? getReturnableInventoryUnits(Number(purchaseId)).catch(() => ({ data: { data: { units: [] } } }))
        : Promise.resolve({ data: { data: { units: [] as ReturnableInventoryUnit[] } } }),
    ])
      .then(([res, unitRes]) => {
        const data = res.data?.data;
        if (!data) return;

        setFormState((prev) => ({
          ...prev,
          purchase_no: data.purchase_no,
          supplier_id: data.supplier_id,
          supplier_name: data.supplier_name,
          // the return follows the purchase's tax mode, so previewed rows read the saved source rates correctly
          tax_mode: data.tax_mode || "exclusive",
        }));
        setSourceReverseCharge(!!data.reverse_charge);

        const items = data.items as ReturnableItem[];
        // fix #5: store returnable limits for validation
        const limitMap = new Map<number, number>();
        items.forEach((i) => {
          if (i.purchase_item_id != null) limitMap.set(i.purchase_item_id, Number(i.returnable_qty));
        });
        returnableLimitRef.current = limitMap;
        returnableBaseLimitRef.current = new Map(items
          .filter((i) => i.purchase_item_id != null && i.base_unit_id != null && i.returnable_base_qty != null)
          .map((i) => [i.purchase_item_id as number, {
            unitId: Number(i.base_unit_id), qty: Number(i.returnable_base_qty),
          }]));
        setSourceLines(items);

        const mapped = toPresetItems(items);
        const units: ReturnableInventoryUnit[] = unitRes.data?.data?.units || [];
        // Quantity lines and exact units cannot share a document, so none are pre-picked for a single unit.
        setPresetItems(unitId ? [] : mapped);
        setReturnableUnits(units);
        if (unitId) {
          if (units.some((unit) => unit.id === unitId)) setSelectedUnitIds([unitId]);
          else toast.error("This unit cannot be returned to its supplier right now.");
        }

        if (mapped.length === 0 && !(unitRes.data?.data?.units || []).length) {
          toast("All items from this purchase have already been fully returned.", { icon: "ℹ️" });
        }
      })
      .catch((err) => {
        toast.error(err?.response?.data?.detail || "Failed to load purchase items");
      })
      .finally(() => setLoadingItems(false));
  };

  useEffect(() => {
    const state = routeState;

    if (!state?.source) {
      return;
    }

    if (state.source === "purchase-report-return" && state.purchaseId) {
      if (loadedRouteStateRef.current) return;
      loadedRouteStateRef.current = true;
      handleSelectPurchase(String(state.purchaseId), state.unitId);
      return;
    }

    if (state.source === "purchase-return-report-open" && state.returnId) {
      const returnId = Number(state.returnId);
      if (loadedReturnIdRef.current === returnId) return;

      loadedReturnIdRef.current = returnId;
      loadPurchaseReturnById(returnId);
    }
  }, [routeState]);

  // Reusable loader — used by the route-state edit effect AND by "Load Draft".
  // Single code path so a loaded draft is edited in place, never duplicated.
  function loadPurchaseReturnById(returnId: number) {
    setEditingReturnId(returnId);
    setLoadingItems(true);
    getPurchaseReturnById(returnId)
      .then((res) => {
        const loaded = res.data?.data ?? res.data;
        loadedReturnReverseChargeRef.current = !!loaded.reverse_charge;
        setReverseCharge(!!loaded.reverse_charge);
        setFormState((prev) => ({
          ...prev,
          return_no: loaded.return_no || "",
          return_date: String(loaded.return_date || "").split("T")[0] || todayLocalDate(),
          purchase_id: loaded.purchase_id || "",
          purchase_no: loaded.receipt_no || "",
          supplier_id: loaded.supplier_id || "",
          supplier_name: loaded.supplier_name || "",
          employee_id: loaded.employee_id || "",
          stock_location_id: loaded.stock_location_id || "",
          tax_mode: loaded.tax_mode || "exclusive",
          payment_method: loaded.refund_method || "CREDIT",
          bank_id: loaded.bank_id ?? null,
          narration: loaded.narration || "",
          generate_debit_note: Boolean(loaded.generate_debit_note),
        }));

        const items = (loaded.items || []) as any[];
        setSourceLines([]);
        returnableLimitRef.current = new Map(
          items.map((item) => [
            Number(item.purchase_item_id),
            Number(item.qty || 0),
          ]),
        );
        returnableBaseLimitRef.current = new Map();
        setPresetItems(
          items.map((item) => ({
            purchase_item_id: Number(item.purchase_item_id) || undefined,
            return_unit_id: Number(item.return_unit_id || item.entered_unit_id) || undefined,
            entered_unit_id: Number(item.entered_unit_id) || undefined,
            conversion_factor: item.conversion_factor ?? undefined,
            package_content_qty: item.package_content_qty ?? undefined,
            batch_id: Number(item.batch_id) || undefined,
            product_id: Number(item.product_id),
            product_name: item.product_name || "",
            product_code: item.product_code || "",
            qty: Number(item.qty || 0),
            initial_qty: Number(item.qty || 0),
            unit: item.unit || "Nos",
            rate: Number(item.rate || 0),
            tax_pct: Number(item.tax_pct || 0),
            sub_label: `${item.product_code ? item.product_code + " - " : ""}Returned ${Number(item.qty || 0)}`,
          })),
        );
        setDiscountAmount(Number(loaded.discount_amount || 0));
        setAdjustmentAmount(Number(loaded.adjustment_amount || 0));
        toast.success(`Loaded ${loaded.return_no || "purchase return"}`);
      })
      .catch(() => toast.error("Failed to load purchase return"))
      .finally(() => setLoadingItems(false));
  }

  // "Load Draft" from the Drafts modal — same loader, so editing continues
  // on the same record (no duplicate document is ever created).
  const handleLoadDraft = (returnId: number) => {
    setDraftsOpen(false);
    loadedReturnIdRef.current = returnId;
    loadPurchaseReturnById(returnId);
  };

  // Refund preview for a source-linked return: the server takes the saved source line values and the original
  // header discount share for the returned quantities (see utils/purchaseReturnSourcePreview.ts). Standalone
  // returns and loaded saved returns have no source lines here and are left untouched.
  useEffect(() => {
    if (editingReturnId || sourceLines.length === 0 || !getItemsRef.current) return;
    const requests = toSourceRequests(getItemsRef.current() as any[]);
    if (requests.length === 0) return;   // nothing source-linked selected: leave the discount as entered
    const { headerDiscount } = previewSourceReturn(sourceLines, requests);
    setDiscountAmount(headerDiscount ?? 0);
  }, [itemsTotal, presetItems, editingReturnId, sourceLines]);

  // fix #3 + #5: filter valid items and validate qty caps
  // Exact units are not table rows: value them from the same saved purchase lines the server uses.
  const unitValue = previewUnitReturn(sourceLines, returnableUnits, selectedUnitIds);

  const getValidItems = (): PurchaseOrderItemCreate[] => {
    const all = getItemsRef.current ? getItemsRef.current() : [];
    // fix #3: only items with a real product and qty > 0
    return all.filter((r) => r.product_id && r.product_id !== 0 && r.qty > 0);
  };

  const validate = (): boolean => {
    if (!formState.purchase_id && !formState.supplier_id) {
      toast.error("Please select a Purchase Invoice or Supplier");
      return false;
    }
    const items = getValidItems();
    if (items.length === 0 && selectedUnitIds.length === 0) {
      toast.error("Please add at least one item with a return quantity");
      return false;
    }
    if (items.length > 0 && selectedUnitIds.length > 0) {
      toast.error("Return quantity items and exact IMEI/serial units in separate documents");
      return false;
    }
    if (formState.purchase_id && items.some((item) => !item.purchase_item_id)) {
      toast.error("Reload the Purchase Invoice to identify each original purchase line");
      return false;
    }
    const selectedWithoutLocation = returnableUnits.find(
      (unit) => selectedUnitIds.includes(unit.id) && unit.location_id == null,
    );
    if (selectedWithoutLocation) {
      toast.error("Selected IMEI/serial unit has no stock location and cannot be returned");
      return false;
    }

    // Source-linked return: quantity is checked per purchase line (purchase_item_id), so two lines of the same
    // product keep separate returnable quantities. The server is authoritative.
    if (sourceLines.length > 0) {
      const message = findOverReturn(sourceLines, items as any[]);
      if (message) {
        toast.error(message);
        return false;
      }
    } else if (returnableLimitRef.current.size > 0) {
      // fix #5: check qty against returnable limit (loaded saved return / legacy)
      for (const item of items) {
        const baseLimit = item.purchase_item_id
          ? returnableBaseLimitRef.current.get(item.purchase_item_id) : undefined;
        const max = baseLimit && Number((item as any).return_unit_id) === baseLimit.unitId
          ? baseLimit.qty
          : item.purchase_item_id ? returnableLimitRef.current.get(item.purchase_item_id) : undefined;
        if (max !== undefined && item.qty > max) {
          toast.error(
            `"${item.product_name}" return qty (${item.qty}) exceeds returnable qty (${max})`
          );
          return false;
        }
      }
    }
    return true;
  };

  const handleSaveClick = () => {
    if (!validate()) return;
    printAfterSaveRef.current = false;
    setConfirmOpen(true);
  };

  // fix #6: Save & Print — capture snapshot before clear, open print after API
  const handleSaveAndPrint = () => {
    if (!validate()) return;
    if (selectedUnitIds.length > 0) {
      toast.error("Post the exact-unit return first, then print it from Purchase Return history");
      return;
    }
    printAfterSaveRef.current = true;
    setConfirmOpen(true);
  };

  const buildPrintSnapshotBase = async (returnNo: string) => {
    const base = await createBasePrintSnapshot({
      documentTitle: "Purchase Return",
      invoiceNo: returnNo,
      invoiceDate: formState.return_date || "",
      dueDate: formState.return_date || "",
      branchId: printBranchOf(formState),
    });
    const originalPurchaseNo = String(formState.purchase_no || "").trim();
    return {
      ...base,
      numberLabel: "Return No",
      ...(originalPurchaseNo
        ? { referenceLabel: "Original Purchase", referenceNo: originalPurchaseNo }
        : {}),
      // Party slot is the supplier here, not a customer — see
      // PurchaseOrderPage.tsx buildPrintSnapshot for why the template prop
      // is still named customerName/customerAddress.
      customerName: formState.supplier_name || "",
      partyLabel: "Supplier" as const,
      customerPhone: formState.phone || "",
      paymentMode: getPrintablePaymentMode(formState, "CREDIT"),
      salesman: "",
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
      discount: discountAmount, // saved header discount; total already net of it
      total: grandTotal,
      amountInWords: "",
      terms: "",
    };
  };

  const buildPrintSnapshot = async (
    ...args: Parameters<typeof buildPrintSnapshotBase>
  ) =>
    withPartyIdentity(
      await buildPrintSnapshotBase(...args),
      "supplier",
      Number(formState.supplier_id) || null,
    );

  // Single save path shared by Save, Save & Print and Save Draft — the only
  // difference between a draft and a posted Purchase Return is the `status`
  // field. Same create/update service, same validation, same payload mapping.
  const performSave = async (status: "draft" | "posted", shouldPrint: boolean) => {
    if (saveInFlightRef.current) return;
    saveInFlightRef.current = true;
    setSaving(true);

    const returnNoSnapshot = formState.return_no || "PRTN";

    // fix #3: only valid items
    const validItems = getValidItems();

    try {
      // capture before state is cleared
      const printSnapshot = shouldPrint ? await buildPrintSnapshot(returnNoSnapshot) : null;
      // fix #4: include specification from ProductTable
      const items: PurchaseReturnItemCreate[] = toPurchaseReturnPayloadItems(validItems);

      const payload = {
        // fix #2: avoid NaN — only send purchase_id when a purchase was selected
        purchase_id: formState.purchase_id ? Number(formState.purchase_id) : undefined,
        receipt_no: formState.purchase_no,
        supplier_id: formState.supplier_id ?? 0,
        // fix #7: pass employee/stock location resolved from More Info drawer
        employee_id: formState.employee_id ? Number(formState.employee_id) : undefined,
        stock_location_id: formState.stock_location_id ? Number(formState.stock_location_id) : undefined,
        return_date: formState.return_date,
        tax_mode: formState.tax_mode || "exclusive",
        // How the supplier settles this return. Was collected by the
        // payment-mode control below but never sent, so the backend could
        // never post a CASH/BANK refund differently from a CREDIT
        // adjustment. CREDIT keeps the original payable-adjustment behavior.
        refund_method: (formState.payment_method || "CREDIT").toUpperCase(),
        // Specific Bank chosen when refund_method === "BANK" — same
        // bank_id plumbing as Purchase, so a bank-refunded return posts to
        // the right linked ledger instead of the backend guessing.
        bank_id: formState.bank_id || undefined,
        discount_amount: discountAmount,
        adjustment_amount: adjustmentAmount,
        generate_debit_note: Boolean(formState.generate_debit_note),
        narration: formState.narration || undefined,
        status,
        idempotency_key: editingReturnId ? undefined :
          (unitReturnIdempotencyRef.current ||= crypto.randomUUID()),
        items,
      };

      let response: { data?: { data?: { return_no?: string } } } | undefined;
      if (selectedUnitIds.length > 0) {
        if (status === "draft") {
          throw new Error("Exact IMEI/serial supplier returns cannot be saved as draft");
        }
        if (!formState.purchase_id) {
          throw new Error("A linked purchase is required for an exact IMEI/serial return");
        }
        if (!unitReturnIdempotencyRef.current) {
          unitReturnIdempotencyRef.current = crypto.randomUUID();
        }
        response = await createInventoryUnitPurchaseReturn({
          purchase_id: Number(formState.purchase_id),
          inventory_unit_ids: selectedUnitIds,
          return_date: formState.return_date,
          refund_method: (formState.payment_method || "CREDIT").toUpperCase(),
          bank_id: formState.bank_id || undefined,
          generate_debit_note: Boolean(formState.generate_debit_note),
          narration: formState.narration || undefined,
          idempotency_key: unitReturnIdempotencyRef.current,
        });
      } else if (editingReturnId) {
        response = await updatePurchaseReturn(editingReturnId, payload);
      } else {
        // Same request => same key, so a retry after a timeout replays the saved return
        // instead of posting a second stock/ledger movement.
        const store = quantityReturnStoreRef.current;
        const resumed = store.resume(payload);
        if (resumed.kind === "conflict") {
          toast.error(
            "The previous save was not confirmed and the return has changed. Check Purchase Return history for the earlier return, then press Save again to save the changed return.",
            { duration: 8000 },
          );
          return;
        }
        let key: string;
        let sendPayload: PurchaseReturnCreate;
        if (resumed.kind === "resume") {
          key = resumed.key;
          sendPayload = resumed.payload;
        } else {
          sendPayload = payload;
          key = store.start(payload, payload).key;
        }
        try {
          response = await createPurchaseReturn({ ...sendPayload, idempotency_key: key });
        } catch (err: any) {
          const uncertain = isUncertainOutcome(err);
          store.settle(uncertain ? "uncertain" : "rejected");
          if (uncertain) {
            toast.error("Save not confirmed. Press Save again to retry safely, or check Purchase Return history.", { duration: 8000 });
            return;
          }
          throw err;
        }
        store.settle("success");
      }

      const savedNo = response?.data?.data?.return_no || formState.return_no || "PRTN";
      setSavedReturnNo(savedNo);

      if (status === "draft") {
        toast.success(`Draft ${savedNo} saved`);
      } else if (shouldPrint) {
        openPrintForm("purchase_return", printSnapshot);
      } else {
        setSuccessOpen(true);
      }

      // reset after capturing print data
      setFormState({ return_date: todayLocalDate() });
      setPresetItems(undefined);
      setReturnableUnits([]);
      setSelectedUnitIds([]);
      unitReturnIdempotencyRef.current = null;
      setSourceLines([]);
      setSourceReverseCharge(null);
      returnableLimitRef.current = new Map();
      returnableBaseLimitRef.current = new Map();
      setSubTotal(0);
      setTaxAmount(0);
      setItemsTotal(0);
      setGrandTotal(0);
      setDiscountAmount(0);
      setAdjustmentAmount(0);
      setEditingReturnId(null);
      loadedReturnReverseChargeRef.current = null;
      setProductTableResetKey((k) => k + 1);
      setPaymentLoadKey((k) => k + 1);
      loadNextReturnNo();
    } catch (err: unknown) {
      toast.error(apiErrorMessage(
        err,
        editingReturnId
          ? "Failed to update Purchase Return"
          : "Failed to create Purchase Return",
      ));
    } finally {
      saveInFlightRef.current = false;
      setSaving(false);
      printAfterSaveRef.current = false;
    }
  };

  const handleConfirmedSave = async () => {
    setConfirmOpen(false);
    await performSave("posted", printAfterSaveRef.current);
  };

  // Save Draft — no stock/ledger side effects, so it skips the confirm dialog.
  const handleSaveDraftClick = () => {
    if (selectedUnitIds.length > 0) {
      toast.error("Exact IMEI/serial supplier returns must be posted immediately");
      return;
    }
    if (!formState.purchase_id && !formState.supplier_id) {
      toast.error("Please select a Purchase Invoice or Supplier");
      return;
    }
    if (getValidItems().length === 0) {
      toast.error("Please add at least one item with a return quantity");
      return;
    }
    printAfterSaveRef.current = false;
    performSave("draft", false);
  };

  const handleReset = () => {
    setFormState((prev) => ({
      return_date: todayLocalDate(),
      return_no: prev.return_no,
      employee_id: prev.employee_id,
      employee_name: prev.employee_name,
      branch_id: prev.branch_id,
      branch_name: prev.branch_name,
      stock_location_id: prev.stock_location_id,
      stock_location_name: prev.stock_location_name,
    }));
    setPresetItems(undefined);
    setReturnableUnits([]);
    setSelectedUnitIds([]);
    unitReturnIdempotencyRef.current = null;
    setSourceLines([]);
    setSourceReverseCharge(null);
    returnableLimitRef.current = new Map();
    returnableBaseLimitRef.current = new Map();
    setSubTotal(0);
    setTaxAmount(0);
    setItemsTotal(0);
    setGrandTotal(0);
    setDiscountAmount(0);
    setAdjustmentAmount(0);
    setEditingReturnId(null);
    loadedReturnReverseChargeRef.current = null;
    setProductTableResetKey((k) => k + 1);
    setPaymentLoadKey((k) => k + 1);
    if (!isPurchaseReturnReportOpen) loadNextReturnNo();
  };

  return (
    <Layout>
      <div className="space-y-2">
        <Breadcrumb type="purchase_return" />
        <ModuleTabs type="inventory" />

        <div className="min-w-0 bg-white rounded-xl shadow">
          <BillingHeaderCard
            type="purchase_return"
            title="Purchase Return"
            basicOpen={basicOpen}
            advancedOpen={advancedOpen}
            onBasicOpenChange={setBasicOpen}
            onAdvancedOpenChange={setAdvancedOpen}
            showDropdownControls
            onAction={async (action) => {
              if (action === "more_info") setMoreInfoOpen(true);
              if (action === "print") openPrintForm("purchase_return", await buildPrintSnapshot(formState.return_no || "—"));
              if (action === "settings") navigate("/settings");
              if (action === "drafts") setDraftsOpen(true);
            }}
            basicInfo={
              <BillingBasicInfoFields
                docLabel="Return No"
                docNo={formState.return_no || "—"}
                dateLabel="Return Date"
                dateValue={formState.return_date || ""}
                onDateChange={(v) => handleFormChange("return_date", v)}
                formState={formState}
                onFormChange={handleFormChange}
              />
            }
          />

          {/* fix #8: PaymentSection is kept — purchase_return config shows payment method +
              narration + attachment, which covers recording the refund settlement mode.
              The SummaryCard alongside it shows the credit amount. Appropriate. */}

          <MoreSalesInfoDrawer
            open={moreInfoOpen}
            onClose={() => setMoreInfoOpen(false)}
            title="More Purchase Return Info"
            variant="purchase_return"
            date={formState.return_date || ""}
            onDateChange={(v) => handleFormChange("return_date", v)}
            formState={formState}
            onFormChange={handleFormChange}
            disableEmployeeBranch={isNormalUser}
          />

          <div className="space-y-4 p-3 pb-40 sm:p-4 sm:pb-24">
            <PurchaseReturnForm
              formState={formState}
              onFormChange={handleFormChange}
              purchases={purchases}
              onSelectPurchase={handleSelectPurchase}
              advancedOpen={advancedOpen}
            />

            <ProductTable
              key={productTableResetKey}
              type="purchase_return"
              enableBarcodeScanner
              taxMode={formState.tax_mode || "exclusive"}
              presetItems={presetItems}
              sourceLines={sourceLines}
              salesStockLocationId={Number(formState.stock_location_id) || undefined}
              salesStockLocationName={formState.stock_location_name || undefined}
              loadingPreset={loadingItems}
              loadingMessage="Loading returnable items..."
              emptyMessage={
                formState.purchase_id
                  ? returnableUnits.length > 0
                    ? "No quantity-tracked items are available. Select exact IMEI/serial units below."
                    : "No returnable items found for this purchase — everything has already been returned."
                  : "Select a Purchase Invoice above to load its items here."
              }
              onGetItems={(fn) => { getItemsRef.current = fn; }}
              onTotalChange={setItemsTotal}
              onSubTotalChange={setSubTotal}
              onTaxChange={setTaxAmount}
              onTaxableChange={setTaxableTotal}
              onTaxRateChange={setTaxRate}
              onTaxComponentsChange={setTaxComponents}
              onSelectedCountChange={setSelectedCount}
            />

            {canUseSerializedInventory && (
              <PurchaseReturnInventoryUnitSelector
                units={returnableUnits}
                selectedIds={selectedUnitIds}
                onChange={(ids) => {
                  setSelectedUnitIds(ids);
                  unitReturnIdempotencyRef.current = null;
                }}
                loading={loadingItems}
              />
            )}

            <div className="grid grid-cols-12 gap-4 border border-gray-200 rounded-xl p-3 bg-[#ebf2fe]">
              <div className="col-span-7">
                <PaymentSection
                  type={type}
                  loadKey={paymentLoadKey}
                  saleTotal={grandTotal}
                  paymentMethod={formState.payment_method || "CREDIT"}
                  onPaymentMethodChange={(m) => handleFormChange("payment_method", m)}
                  payments={formState.payments || []}
                  onPaymentsChange={(p) => handleFormChange("payments", p)}
                  narration={formState.narration || ""}
                  onNarrationChange={(n) => handleFormChange("narration", n)}
                  bankId={formState.bank_id ?? null}
                  onBankIdChange={(id) => handleFormChange("bank_id", id)}
                />
              </div>
              <div className="col-span-5">
                <SummaryCard
                  type={type}
                  subTotal={unitValue?.taxable ?? subTotal}
                  taxAmount={unitValue?.tax ?? taxAmount}
                  taxableAmount={unitValue?.taxable ?? taxableTotal}
                  taxRate={taxRate}
                  country={companyTaxProfile.country}
                  taxComponents={unitValue ? [] : taxComponents}
                  itemsTotal={unitValue?.total ?? itemsTotal}
                  taxMode={formState.tax_mode || "exclusive"}
                  discountAmount={unitValue?.headerDiscount ?? discountAmount}
                  onDiscountChange={(_pct, amt) => setDiscountAmount(amt)}
                  adjustmentAmount={adjustmentAmount}
                  reverseCharge={reverseCharge}
                  onAdjustmentChange={setAdjustmentAmount}
                  onGrandTotalChange={setGrandTotal}
                />
              </div>
            </div>
          </div>

          {/* fix #6: onSecondary now wired to real Save & Print */}
          <ActionFooter
            sticky
            grandTotal={grandTotal}
            taxAmount={unitValue?.tax ?? taxAmount}
            currency={tenantCurrency || ""}
            onTertiary={handleReset}
            onSaveDraft={handleSaveDraftClick}
            saveDraftLoading={saving}
            onSecondary={handleSaveAndPrint}
            onPrimary={handleSaveClick}
            primaryLoading={saving}
          />
        </div>
      </div>

      <DraftsModal
        open={draftsOpen}
        onClose={() => setDraftsOpen(false)}
        title="Purchase Return Drafts"
        docNoLabel="Return No"
        partyLabel="Supplier"
        fetchDrafts={() =>
          getPurchaseReturnDrafts().then((res) =>
            (res.data?.data || []).map((r: any): DraftRow => ({
              id: r.id,
              docNo: r.return_no,
              date: String(r.return_date || "").split("T")[0] || "",
              partyName: r.supplier_name || "",
              netAmount: Number(r.grand_total || 0),
              updatedAt: r.updated_at,
            })),
          )
        }
        onLoad={handleLoadDraft}
        onDelete={(id) => deleteDraftPurchaseReturn(id).then(() => {})}
      />

      <DeleteConfirmPopup
        open={confirmOpen}
        title="Save Purchase Return"
        message={`Confirm Purchase Return ${formState.return_no || ""}? Stock will be decreased.`}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmedSave}
        successOpen={successOpen}
        successMessage={`✓ Purchase Return ${savedReturnNo} saved! Stock updated.`}
        successDuration={3000}
        onSuccessClose={() => {
          setSuccessOpen(false);
          navigate("/inventory/purchase-return");
        }}
      />
      {unsavedNavigationWarning}
    </Layout>
  );
}
