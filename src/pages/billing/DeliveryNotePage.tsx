import { useRetryKey } from "../../utils/retryKey";
import { useEffect, useRef, useState } from "react";
import { withPartyIdentity } from "../../utils/printPartyIdentity";
import { useNavigate } from "react-router-dom";
import { usePrintModal } from "../../context/PrintModalContext";
import toast from "react-hot-toast";
import { useAuthStore } from "../../store/authStore";
import { todayLocalDate } from "../../utils/localDate";

import Layout from "../../components/layout/Layout";
import CustomerSelect from "../../components/Billing/CustomerSelect";
import CustomerCreationDrawer from "../../components/Billing/CustomerCreationDrawer";
import { usePriceListResolver } from "../../components/Billing/usePriceListResolver";
import BillingField from "../../components/Billing/BillingField";
import { inputCls, readOnlyCls } from "../../components/Billing/billingStyles";
import { useCustomers } from "../../components/Billing/useCustomers";
import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import BillingBasicInfoFields from "../../components/Billing/BillingBasicInfoFields";
import ProductTable, {
  type InitialItem,
} from "../../components/Billing/ProductTable";
import PaymentSection from "../../components/Billing/PaymentSection";
import SummaryCard from "../../components/Billing/SummaryCard";
import { formPrintExtras } from "../../utils/savedDocumentPrint";
import ActionFooter from "../../components/Billing/ActionFooter";
import TaxModeToggle from "../../components/Billing/TaxModeToggle";
import CreateItemDrawer from "../../components/Billing/CreateItemDrawer";
import DeleteConfirmPopup from "../../components/common/DeleteConfirmPopup";
import DraftsModal, { type DraftRow } from "../../components/common/DraftsModal";
import MoreSalesInfoDrawer from "../../components/Billing/MoreSalesInfoDrawer";
import CreateDeliveryNoteFromModal from "../../components/billing&inventory/Createdeliverynotefrommodal";
import {
  updateFormStateWithSharedMoreInfo,
  useSharedMoreInfoDefaults,
} from "../../components/Billing/sharedMoreInfo";
import { usePersistentBooleanState } from "../../hooks/usePersistentBooleanState";
import { useDocumentUnsavedWarning } from "../../hooks/useDocumentUnsavedWarning";

import {
  createDeliveryNote,
  getDeliveryNoteById,
  updateDeliveryNote,
  getNextDeliveryNoteNo,
  getDeliveryNoteDrafts,
  deleteDraftDeliveryNote,
  type DeliveryNoteCreate,
  type DeliveryNoteItemCreate,
} from "../../services/billing/deliveryNoteService";
import { mergeSourcesIntoDeliveryNote } from "../../services/billing/Mergedeliverynotesources";
import type { PurchaseOrderItemCreate } from "../../services/inventory/purchaseOrderService";
import {
  getPrintablePaymentMode,
  resolvePrintBankDetails,
  usePrintableBanks,
} from "../../utils/printBankDetails";
import { createBasePrintSnapshot, getTenantCurrency, usePrintCompanyProfile } from "../../utils/printCompanyProfile";
import { printBranchOf } from "../../utils/printBranch";
import { taxRegistrationLabel, taxRegistrationPlaceholder } from "../../utils/taxLabels";

const Field = BillingField;

// ─── Delivery Note Form ─────────────────────────────────────────────────────────

interface DeliveryNoteFormProps {
  formState: Record<string, any>;
  onFormChange: (key: string, value: any) => void;
  noteNo: string;
  noteDate: string;
  onDateChange: (d: string) => void;
  basicOpen: boolean;
  advancedOpen: boolean;
}

function DeliveryNoteForm({
  formState,
  onFormChange,
  noteNo,
  noteDate,
  onDateChange,
  basicOpen,
  advancedOpen,
}: DeliveryNoteFormProps) {
  const { customers, reloadCustomers } = useCustomers();
  // Live tenant company country (drives GSTIN/TRN/generic tax
  // terminology via utils/taxLabels.ts::getTaxProfile) -- this is a
  // data-entry form for a NEW/in-progress document, so the CURRENT
  // company profile is correct here (no historical-invariance concern
  // -- that only applies to reprinting an already-posted document,
  // see buildPrintSnapshot()).
  const companyTaxProfile = usePrintCompanyProfile();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const h = (key: string, val: any) => onFormChange(key, val);

  const handleCustomerChange = (id: string) => {
    const found = customers.find((c) => String(c.id) === id);
    h("customer_id", id);
    h("customer_name", found?.name || "");
    h("trn_no", found?.trn || "");
    h("phone", found?.phone || "");
    h("email", found?.email || "");
  };

  return (
    <>
      {(basicOpen || advancedOpen) && (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {basicOpen && (
          <>
        <Field label="Note No">
          <input
            readOnly
            value={noteNo || "—"}
            className={`${inputCls} bg-gray-50 text-gray-500 cursor-not-allowed`}
          />
        </Field>

        <Field label="Note Date">
          <input
            type="date"
            value={noteDate}
            onChange={(e) => onDateChange(e.target.value)}
            className={inputCls}
          />
        </Field>

        <Field label="Stock Location">
          <input readOnly value={formState.stock_location_name || formState.branch_name || "IN Store"} className={readOnlyCls} />
        </Field>

        <Field label="Employee">
          <input readOnly value={formState.employee_name || "Default"} className={readOnlyCls} />
        </Field>
          </>
        )}

        {advancedOpen && (
          <>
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
          <CustomerSelect
            allowCashSale={false}
            customers={customers}
            value={formState.customer_id || ""}
            displayValue={formState.customer_name || ""}
            onChange={(c) => handleCustomerChange(String(c.id))}
            onClear={() => { h("customer_id", ""); h("customer_name", ""); h("trn_no", ""); h("phone", ""); h("email", ""); }}
          />
        </div>

        <Field label="Phone">
          <input
            value={formState.phone || ""}
            onChange={(e) => h("phone", e.target.value)}
            placeholder="Phone Number"
            className={inputCls}
          />
        </Field>

        <Field label={taxRegistrationLabel(companyTaxProfile.country)}>
          <input
            value={formState.trn_no || ""}
            onChange={(e) => h("trn_no", e.target.value)}
            placeholder={taxRegistrationPlaceholder(companyTaxProfile.country)}
            className={inputCls}
          />
        </Field>

        <Field label="Source Ref">
          <input
            readOnly
            value={formState.source_nos || ""}
            placeholder="Auto-filled from Sales Order / Quotation"
            className={`${inputCls} bg-gray-50 text-gray-500 cursor-not-allowed`}
          />
        </Field>
          </>
        )}
      </div>
      )}

      <CustomerCreationDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onCreated={(c) => {
          reloadCustomers();
          h("customer_id", String(c.id));
          h("customer_name", c.name);
          h("trn_no", c.trn);
          h("phone", c.phone);
          h("email", c.email);
        }}
      />
    </>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function DeliveryNotePage() {
  const navigate = useNavigate();
  const { openPrintForm } = usePrintModal();
  const type = "delivery_note";
  const currentUserId = useAuthStore((s) => s.userId);
  const banks = usePrintableBanks();
  // Live tenant company country -- drives India (GST)/UAE (VAT)/
  // generic Tax terminology on the totals summary (see SummaryCard
  // `country` prop below). New-document form, so the CURRENT company
  // profile is correct here (no historical-invariance concern). The
  // DeliveryNoteForm sub-component below already has its own copy for the
  // TRN field label -- this is a separate call in the outer page
  // component's own scope, where ProductTable/SummaryCard render.
  const companyTaxProfile = usePrintCompanyProfile();

  const [noteNo, setNoteNo] = useState("");
  const [noteDate, setNoteDate] = useState(
    todayLocalDate(),
  );
  const [formState, setFormState] = useState<Record<string, any>>({});
  useSharedMoreInfoDefaults(setFormState);
  const listPriceResolver = usePriceListResolver(formState.customer_id, noteDate);

  // Tenant's own resolved currency, fetched once. Below, the fallback
  // chain ends in `|| undefined` (never a literal like "INR") -- if this
  // hasn't resolved yet when Save is pressed, `currency` is omitted from
  // the payload entirely rather than sending a fake explicit value, so the
  // backend's own resolver (utils.countryConfig.resolve_tenant_currency)
  // is the one that decides, instead of "explicit INR" winning by
  // accident over a real tenant/country-derived currency. Ref (not state)
  // since it's only read at load/submit time, not rendered.
  const tenantCurrencyRef = useRef<string>("");
  // Reactive mirror of tenantCurrencyRef, for UI-display usage only
  // (e.g. ActionFooter). The ref above stays the source of truth for
  // save-payload/data-load logic; this state exists purely so the
  // resolved tenant currency re-renders the footer the instant the
  // fetch below resolves, instead of waiting on an unrelated re-render.
  const [tenantCurrency, setTenantCurrency] = useState("");
  useEffect(() => {
    getTenantCurrency().then((currency) => {
      tenantCurrencyRef.current = currency;
      setTenantCurrency(currency);
    });
  }, []);
  const [saving, setSaving] = useState(false);
  const sendWithRetryKey = useRetryKey();
  const [showFromSource, setShowFromSource] = useState(false);
  const [loadingSource, setLoadingSource] = useState(false);
  const [moreInfoOpen, setMoreInfoOpen] = useState(false);

  // Items merged in from selected source doc(s), fed into ProductTable as a starting point
  const [prefillItems, setPrefillItems] = useState<InitialItem[] | null>(null);
  // Forces ProductTable to remount (clearing its internally-owned
  // `rows` state) after a save/reset -- ProductTable's initialItems
  // seed effect only ever SEEDS rows, it never clears them when
  // initialItems goes back to null/empty. Same pattern as the
  // working Sales Invoice page (billingPage.tsx tableResetKey).
  const [tableResetKey, setTableResetKey] = useState(0);

  // ── Totals ────────────────────────────────────────────────────────────────
  const [subTotal, setSubTotal] = useState(0);
  const [taxAmount, setTaxAmount] = useState(0);
  // Real single tax rate across active taxable rows (from
  // ProductTable.onTaxRateChange) -- "multiple" when 2+ distinct
  // rates apply, null when none/not-yet-known. Feeds SummaryCard's
  // optional "GST 18%"-style suffix; never fabricated.
  const [taxRate, setTaxRate] = useState<number | "multiple" | null>(null);
  const [itemsTotal, setItemsTotal] = useState(0); // subTotal + tax, pre discount/adjustment
  const [grandTotal, setGrandTotal] = useState(0); // final total, owned by SummaryCard

  const [discountAmount, setDiscountAmount] = useState(0);
  const [adjustmentAmount, setAdjustmentAmount] = useState(0);

  // ── Popups ────────────────────────────────────────────────────────────────
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [successOpen, setSuccessOpen] = useState(false);
  const [itemDrawerOpen, setItemDrawerOpen] = useState(false);
  const [draftsOpen, setDraftsOpen] = useState(false);
  const [savedNoteNo, setSavedNoteNo] = useState("");
  const [editingNoteId, setEditingNoteId] = useState<number | null>(null);
  const [basicOpen, setBasicOpen] = usePersistentBooleanState(
    "paynttax.deliveryNote.header.basicOpen",
    true,
  );
  const [advancedOpen, setAdvancedOpen] = usePersistentBooleanState(
    "paynttax.deliveryNote.header.advancedOpen",
    true,
  );

  const getItemsRef = useRef<(() => PurchaseOrderItemCreate[]) | null>(null);
  const printAfterSaveRef = useRef(false);
  const saveInFlightRef = useRef(false); // synchronous double-click guard
  const unsavedNavigationWarning = useDocumentUnsavedWarning({
    formState,
    pageName: "Delivery Note",
    prefillItems,
    totals: [subTotal, taxAmount, itemsTotal, grandTotal, discountAmount, adjustmentAmount],
  });

  // ── Load next note number ───────────────────────────────────────────────
  const loadNextNo = () => {
    getNextDeliveryNoteNo()
      .then((res) => setNoteNo(res.data?.data?.note_no ?? "DN-0001"))
      .catch(() => {});
  };

  useEffect(() => {
    loadNextNo();
  }, []);

  const handleFormChange = (key: string, value: any) =>
    updateFormStateWithSharedMoreInfo(setFormState, key, value);

  // Reusable loader — used by "Load Draft". Single code path so a loaded
  // draft is edited in place, never duplicated.
  const loadDeliveryNoteById = (noteId: number) => {
    setEditingNoteId(noteId);
    setLoadingSource(true);
    getDeliveryNoteById(noteId)
      .then((res) => {
        const loaded = res.data?.data ?? res.data;
        setNoteNo(loaded.note_no || "");
        setNoteDate(String(loaded.note_date || "").split("T")[0] || todayLocalDate());
        setFormState((prev) => ({
          ...prev,
          customer_id: loaded.customer_id || "",
          customer_name: loaded.customer_name || "",
          trn_no: loaded.trn_no || "",
          phone: loaded.phone || "",
          email: loaded.email || "",
          employee_id: loaded.employee_id || "",
          branch_id: loaded.branch_id || "",
          branch_name: loaded.branch_name || "",
          stock_location_id: loaded.stock_location_id || "",
          currency: loaded.currency || tenantCurrencyRef.current || undefined,
          tax_mode: loaded.tax_mode || "exclusive",
          narration: loaded.narration || "",
          series: loaded.series || "DN-Series",
          sales_ledger: loaded.sales_ledger || "",
          pricelist: loaded.pricelist || "Default",
          source_type: loaded.source_type || undefined,
          source_ids: loaded.source_ids || undefined,
          source_nos: loaded.source_nos || undefined,
        }));
        setPrefillItems(
          (loaded.items || []).map((item: any) => ({
            product_id: item.product_id,
            product_name: item.product_name,
            product_code: item.product_code,
            qty: Number(item.qty || 0),
            unit: item.unit || "Nos",
            rate: Number(item.rate || 0),
            discount_pct: Number(item.discount_pct || 0),
            tax_pct: Number(item.tax_pct || 0),
            tax_id: item.tax_id ?? null,
          })),
        );
        setDiscountAmount(Number(loaded.discount_amount || 0));
        setAdjustmentAmount(Number(loaded.adjustment_amount || 0));
        toast.success(`Loaded ${loaded.note_no || "delivery note"}`);
      })
      .catch(() => toast.error("Failed to load delivery note"))
      .finally(() => setLoadingSource(false));
  };

  const handleLoadDraft = (noteId: number) => {
    setDraftsOpen(false);
    loadDeliveryNoteById(noteId);
  };

  // ── Load from Sales Order(s) or Quotation(s) — supports merging ──────────
  const handleLoadFromSource = async (
    sourceType: "sales_order" | "quotation",
    _customerId: number,
    sourceIds: number[],
  ) => {
    setLoadingSource(true);
    try {
      const merged = await mergeSourcesIntoDeliveryNote(sourceType, sourceIds);
      if (!merged) {
        toast.error("Could not load selected document(s)");
        return;
      }
      setFormState((prev) => ({
        ...prev,
        customer_id: merged.customer_id,
        customer_name: merged.customer_name,
        trn_no: merged.trn_no,
        phone: merged.phone,
        email: merged.email,
        employee_id: merged.employee_id,
        branch_id: merged.branch_id,
        branch_name: merged.branch_name,
        currency: merged.currency,
        tax_mode: merged.tax_mode,
        source_type: merged.source_type,
        source_ids: merged.source_ids,
        source_nos: merged.source_nos.join(", "),
      }));
      setPrefillItems(merged.items as InitialItem[]);
      const label = sourceType === "sales_order" ? "Sales Order" : "Quotation";
      toast.success(`Loaded ${merged.source_nos.length} ${label}(s)`);
    } catch {
      toast.error("Failed to load source document(s)");
    } finally {
      setLoadingSource(false);
    }
  };

  // ── Save ──────────────────────────────────────────────────────────────────
  const handleSaveClick = () => {
    if (!formState.customer_id) {
      toast.error("Please select a Customer");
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

  const performSave = async (status: "draft" | "posted", shouldPrint: boolean) => {
    if (saveInFlightRef.current) return;
    saveInFlightRef.current = true;
    setSaving(true);

    const items = getItemsRef.current ? getItemsRef.current() : [];
    const validItems = items.filter((i) => i.product_id && i.product_id !== 0);

    try {
      const payload: DeliveryNoteCreate = {
        customer_id: Number(formState.customer_id),
        customer_name: formState.customer_name || undefined,
        trn_no: formState.trn_no || undefined,
        phone: formState.phone || undefined,
        email: formState.email || undefined,
        employee_id: formState.employee_id
          ? Number(formState.employee_id)
          : undefined,
        note_date: noteDate,
        branch_id: formState.branch_id
          ? Number(formState.branch_id)
          : undefined,
        branch_name: formState.branch_name || undefined,
        stock_location_id: formState.stock_location_id ? Number(formState.stock_location_id) : undefined,
        currency: formState.currency || tenantCurrencyRef.current || undefined,
        tax_mode: formState.tax_mode || "exclusive",
        discount_amount: discountAmount,
        adjustment_amount: adjustmentAmount,
        narration: formState.narration || undefined,
        series: formState.series || "DN-Series",
        user_id: currentUserId ?? undefined,
        sales_ledger: formState.sales_ledger || undefined,
        pricelist: formState.pricelist || "Default",
        source_type: formState.source_type || undefined,
        source_ids: formState.source_ids || undefined,
        source_nos: formState.source_nos
          ? String(formState.source_nos).split(", ")
          : undefined,
        status,
        items: validItems.map((i): DeliveryNoteItemCreate => ({
          product_id: i.product_id,
          product_name: i.product_name,
          product_code: i.product_code,
          qty: i.qty,
          unit: i.unit,
          rate: i.rate,
          discount_pct: i.discount_pct,
          tax_pct: i.tax_pct,
          tax_id: i.tax_id ?? null,
        })),
      };

      const printSnapshot = shouldPrint ? await buildPrintSnapshot() : null;

      const saveRes = editingNoteId
        ? await updateDeliveryNote(editingNoteId, payload)
        : await sendWithRetryKey(payload, createDeliveryNote);
      // Use the number the server actually allocated, not the preview.
      const savedNo: string = saveRes?.data?.data?.note_no || noteNo;
      const finalSnapshot = printSnapshot ? { ...printSnapshot, invoiceNo: savedNo } : printSnapshot;

      if (status === "draft") {
        toast.success(`Draft ${savedNo} saved`);
      } else {
        setSavedNoteNo(savedNo);
        setSuccessOpen(true);
      }

      if (shouldPrint) {
        printAfterSaveRef.current = false;
        openPrintForm("delivery_note", finalSnapshot);
      }

      setFormState({});
      setPrefillItems(null);
      setTableResetKey((k) => k + 1);
      setEditingNoteId(null);
      setNoteDate(todayLocalDate());
      setSubTotal(0);
      setTaxAmount(0);
      setItemsTotal(0);
      setGrandTotal(0);
      setDiscountAmount(0);
      setAdjustmentAmount(0);
      loadNextNo();
    } catch (err: any) {
      printAfterSaveRef.current = false;
      toast.error(
        err?.response?.data?.detail || "Failed to save Delivery Note",
      );
    } finally {
      saveInFlightRef.current = false;
      setSaving(false);
    }
  };

  const handleConfirmedSave = async () => {
    setConfirmOpen(false);
    await performSave("posted", printAfterSaveRef.current);
  };

  const handleSaveDraftClick = () => {
    if (!formState.customer_id) {
      toast.error("Please select a Customer");
      return;
    }
    const items = getItemsRef.current ? getItemsRef.current() : [];
    const validItems = items.filter((i) => i.product_id && i.product_id !== 0);
    if (validItems.length === 0) {
      toast.error("Please add at least one item");
      return;
    }
    performSave("draft", false);
  };

  const buildPrintSnapshotBase = async () => {
    const items = getItemsRef.current ? getItemsRef.current() : [];
    const paymentMode = getPrintablePaymentMode(formState, "CASH");
    const base = await createBasePrintSnapshot({
      documentTitle: "Delivery Note",
      invoiceNo: noteNo,
      invoiceDate: noteDate,
      dueDate: noteDate,
      branchId: printBranchOf(formState),
    });
    return {
      ...base,
      ...formPrintExtras("delivery_note", formState, base.currencySymbol),
      customerName: formState.customer_name || "",
      customerPhone: formState.phone || "",
      // See billingPage.tsx buildPrintSnapshot — no real customer-address
      // field exists in this document's payload, was previously the
      // customer's own TRN mislabeled as address.
      customerAddress: "",
      customerTaxId: formState.trn_no || "",
      paymentMode,
      bankDetails: resolvePrintBankDetails(banks, paymentMode),
      salesman: formState.employee_name || "",
      items: items
        .filter((i) => i.product_id && i.product_id !== 0)
        .map((i) => ({
          name: i.product_name,
          description: (i as any).specification || "",
          qty: i.qty,
          price: i.rate,
          tax: i.tax_pct,
          total: i.qty * i.rate,
        })),
      subtotal: subTotal,
      taxAmount,
      discount: discountAmount,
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
      "customer",
      Number(formState.customer_id) || null,
    );

  const handleReset = () => {
    setFormState({});
    setPrefillItems(null);
    setTableResetKey((k) => k + 1);
    setEditingNoteId(null);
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
        <Breadcrumb type={type} />
        <ModuleTabs type="billing" />

        <div className="bg-white rounded-xl shadow">
          <BillingHeaderCard
            type={type}
            basicOpen={basicOpen}
            advancedOpen={advancedOpen}
            onBasicOpenChange={setBasicOpen}
            onAdvancedOpenChange={setAdvancedOpen}
            // Was routing to Settings instead of printing — buildPrintSnapshot()
            // + openPrintForm() already existed (used by the mutating Save &
            // Print path below) but the header's dedicated Print icon never
            // called them. Same non-mutating call the Save & Print path makes,
            // just without saving first.
            onPrintClick={async () =>
              openPrintForm("delivery_note", await buildPrintSnapshot())
            }
            showDropdownControls
            basicInfo={
              <BillingBasicInfoFields
                docLabel="Note No"
                docNo={noteNo}
                dateLabel="Note Date"
                dateValue={noteDate}
                onDateChange={setNoteDate}
                formState={formState}
                onFormChange={handleFormChange}
              />
            }
            onAction={(action) => {
              if (action === "delivery_note_form") setShowFromSource(true);
              if (action === "more_info") setMoreInfoOpen(true);
              if (action === "settings") navigate("/settings");
              if (action === "drafts") setDraftsOpen(true);
            }}
          />

          <MoreSalesInfoDrawer
            open={moreInfoOpen}
            onClose={() => setMoreInfoOpen(false)}
            title="More Delivery Note Info"
            variant="delivery_note"
            date={noteDate}
            onDateChange={setNoteDate}
            formState={formState}
            onFormChange={handleFormChange}
          />

          {loadingSource && (
            <div className="mx-4 mt-2 px-3 py-2 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-700">
              Loading source document data...
            </div>
          )}

          <div className="space-y-4 p-3 pb-40 sm:p-4 sm:pb-20">
            <DeliveryNoteForm
              formState={formState}
              onFormChange={handleFormChange}
              noteNo={noteNo}
              noteDate={noteDate}
              onDateChange={setNoteDate}
              basicOpen={false}
              advancedOpen={advancedOpen}
            />

            <ProductTable
              key={tableResetKey}
              type="delivery_note"
              taxMode={formState.tax_mode || "exclusive"}
              initialItems={prefillItems ?? undefined}
              resolveListPrice={listPriceResolver}
              onCreateItemClick={() => setItemDrawerOpen(true)}
              toolbarRight={
                <TaxModeToggle
                  value={formState.tax_mode}
                  onChange={(mode) => handleFormChange("tax_mode", mode)}
                />
              }
              onGetItems={(fn) => {
                getItemsRef.current = fn;
              }}
              onTotalChange={setItemsTotal}
              onSubTotalChange={setSubTotal}
              onTaxChange={setTaxAmount}
              onTaxRateChange={setTaxRate}
            />

            {/* No payment method for delivery notes (paymentData.delivery_note
                should set showPaymentMethod: false) — only Narration + Attachment
                show. Still pass full prop set since PaymentSection requires it. */}
            <div className="grid grid-cols-12 gap-4 border border-gray-200 rounded-xl p-2 bg-[#ebf2fe]">
              <div className="col-span-7 space-y-3">
                <PaymentSection
                  type={type}
                  saleTotal={grandTotal}
                  paymentMethod={formState.payment_method || ""}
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
                  itemsTotal={itemsTotal}
                  taxMode={formState.tax_mode || "exclusive"}
                  country={companyTaxProfile.country}
                  taxRate={taxRate}
                  discountAmount={discountAmount}
                  onDiscountChange={(_pct, amt) => setDiscountAmount(amt)}
                  adjustmentAmount={adjustmentAmount}
                  onAdjustmentChange={setAdjustmentAmount}
                  onGrandTotalChange={setGrandTotal}
                />
              </div>
            </div>
          </div>

          <ActionFooter
            sticky
            grandTotal={grandTotal}
            taxAmount={taxAmount}
            currency={formState.currency || tenantCurrency || ""}
            onTertiary={handleReset}
            onSecondary={() => {
              printAfterSaveRef.current = true;
              handleSaveClick();
            }}
            onPrimary={() => {
              printAfterSaveRef.current = false;
              handleSaveClick();
            }}
            primaryLoading={saving}
            onSaveDraft={handleSaveDraftClick}
            saveDraftLoading={saving}
          />
        </div>
      </div>

      {/* Create Delivery Note From (source type → customer → documents, multi-select + merge) */}
      <CreateDeliveryNoteFromModal
        open={showFromSource}
        onClose={() => setShowFromSource(false)}
        onConfirm={handleLoadFromSource}
      />

      <CreateItemDrawer
        open={itemDrawerOpen}
        onClose={() => setItemDrawerOpen(false)}
      />

      <DraftsModal
        open={draftsOpen}
        onClose={() => setDraftsOpen(false)}
        title="Delivery Note Drafts"
        docNoLabel="Note No"
        partyLabel="Customer"
        fetchDrafts={() =>
          getDeliveryNoteDrafts().then((res) =>
            (res.data?.data ?? res.data ?? []).map(
              (dn: any): DraftRow => ({
                id: dn.id,
                docNo: dn.note_no,
                date: dn.note_date,
                partyName: dn.customer_name,
                netAmount: dn.grand_total,
                updatedAt: dn.updated_at,
              }),
            ),
          )
        }
        onLoad={handleLoadDraft}
        onDelete={(id) => deleteDraftDeliveryNote(id).then(() => {})}
      />

      <DeleteConfirmPopup
        open={confirmOpen}
        title="Save Delivery Note"
        message={`Are you sure you want to save Delivery Note ${noteNo || ""}?`}
        onClose={() => {
          printAfterSaveRef.current = false;
          setConfirmOpen(false);
        }}
        onConfirm={handleConfirmedSave}
        successOpen={successOpen}
        successMessage={`✓ Delivery Note ${savedNoteNo} created successfully!`}
        successDuration={3000}
        onSuccessClose={() => {
          setSuccessOpen(false);
          navigate("/billing/delivery");
        }}
      />
      {unsavedNavigationWarning}
    </Layout>
  );
}
