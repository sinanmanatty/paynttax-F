import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Building2, CircleDollarSign, CreditCard, Download, Plus, Save, Wallet, X } from "lucide-react";
import type { ReactNode } from "react";

import {
  DiscountModal,
  AdditionalChargeModal,
  NarrationModal,
  PaymentModeModal,
} from "../POS/modals";
import type { PaymentEntry } from "./MultiplePaymentModal";
import { getPaymentModeLedgers } from "../../services/creations/ledgerService";
import { getBanks, updateBank } from "../../services/creations/bankService";
import { getResponseList } from "../../utils/apiResponse";
import {
  createInvoice,
  getNextInvoiceNo,
  type InvoiceCreate,
} from "../../services/billing/invoiceService";
import { getProductById } from "../../services/creations/productService";
import { getKotById } from "../../services/creations/kotMasterService";
import { todayLocalDate } from "../../utils/localDate";
import { calcTaxLine, calcTaxTotals } from "../../utils/taxCalculation";
import { isKotBillable } from "../../utils/kotBilling";

type Props = {
  total: number;
  customerName?: string;
  customer?: any;
  employee?: any;
  salesInfo?: {
    date?: string;
    series?: string;
    salesLedger?: string;
    pricelist?: string;
    stockLocation?: string;
    storeLocation?: string;
  };
  cart?: any[];
  // Active KOT Context — ids only (Phase 2, pos.tsx). Presence of this
  // array (non-empty) is what switches buildPayload() from plain walk-in
  // shape to the KOT-linked shape. Absent/empty -> behavior byte-identical
  // to before this change.
  kotIds?: number[];
  // Called when the pre-save KOT re-check clamps/drops a cart line because
  // another terminal billed some/all of it in the meantime. pos.tsx wires
  // this to its own setCart so the correction is visible on screen (and in
  // the recomputed grand total) before the cashier retries Save — never
  // silently bills a different amount than what was shown.
  onCartAdjusted?: (nextCart: any[]) => void;
  onBack: () => void;
  onSaved?: () => void;
};

// Single-mode payment is no longer just Cash/Credit — reuses the same
// dynamic mode list (payment-ledger modes + bank names) that
// components/Billing/PaymentSection.tsx already builds for every other
// document type, so any string that list produces is valid here.
type SinglePaymentMode = string;

type BankOption = {
  id?: number;
  bank_id?: number;
  name?: string;
  account_number?: string;
  account_name?: string;
  branch_name?: string;
  is_primary?: boolean;
};

// Mirrors components/Billing/PaymentSection.tsx's bankPaymentModeKeys —
// which mode strings should show the bank "Change" action / route through
// the bank chooser instead of being posted as a plain mode name.
const bankPaymentModeKeys = new Set([
  "bank",
  "bank transfer",
  "online",
  "upi",
  "card",
  "google pay",
  "neft",
  "rtgs",
  "imps",
]);

function normalizePaymentModeKey(value: unknown) {
  return String(value || "").trim().toLowerCase();
}

const calculateCartTotals = (cart: any[], discountAmount: number, adjustmentAmount: number) => {
  const rows = cart.map((item) =>
    calcTaxLine(
      {
        qty: item.qty,
        rate: item.price || item.rate,
        discount_pct: item.discount_pct,
        tax_pct: item.tax_pct,
      },
      "exclusive",
    ),
  );
  const totals = calcTaxTotals(rows, discountAmount, adjustmentAmount);
  return {
    subTotal: totals.sub_total,
    taxAmount: totals.tax_amount,
    grandTotal: totals.grand_total,
  };
};

export default function POSPaymentPage({
  total,
  customerName = "Cash Sale",
  customer,
  employee,
  salesInfo,
  cart = [],
  kotIds = [],
  onCartAdjusted,
  onBack,
  onSaved,
}: Props) {
  const [discount, setDiscount] = useState({
    percent: 0,
    amount: 0,
  });
  const [charges, setCharges] = useState<any[]>([]);
  const [narration, setNarration] = useState("");
  const [multiMode, setMultiMode] = useState(false);
  const [selectedPaymentMode, setSelectedPaymentMode] = useState<SinglePaymentMode>("Cash");
  const [payments, setPayments] = useState<PaymentEntry[]>([
    {
      id: 1,
      mode: "Cash",
      amount: 0,
    },
  ]);
  const [invoiceNo, setInvoiceNo] = useState("2");
  const [isSaving, setIsSaving] = useState(false);
  const savingRef = useRef(false);
  const [saveError, setSaveError] = useState("");

  const [showDiscount, setShowDiscount] = useState(false);
  const [showCharges, setShowCharges] = useState(false);
  const [showNarration, setShowNarration] = useState(false);
  const [showPaymentMode, setShowPaymentMode] = useState(false);

  // Same dynamic mode source PaymentSection.tsx already uses everywhere
  // else in the app — payment-ledger modes plus known banks — so POS
  // exposes whatever modes the rest of the project already has, not new
  // hardcoded ones.
  const [paymentLedgerModes, setPaymentLedgerModes] = useState<string[]>([]);
  const [banks, setBanks] = useState<BankOption[]>([]);
  const [bankId, setBankId] = useState<number | null>(null);
  const [bankChooserOpen, setBankChooserOpen] = useState(false);
  const [switchingBankId, setSwitchingBankId] = useState<number | null>(null);
  const [bankSwitchError, setBankSwitchError] = useState("");

  const adjustmentTotal = useMemo(() => {
    return charges.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  }, [charges]);

  const cartTotals = useMemo(
    () => calculateCartTotals(cart, Number(discount.amount || 0), adjustmentTotal),
    [adjustmentTotal, cart, discount.amount],
  );
  const taxableSubTotal = cart.length ? cartTotals.subTotal : total;
  const taxAmount = cart.length ? cartTotals.taxAmount : 0;
  const grandTotal = cart.length
    ? cartTotals.grandTotal
    : total - discount.amount + adjustmentTotal;
  const paidTotal = payments.reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
  const balance = Math.max(paidTotal - grandTotal, 0);
  const invoiceDate = salesInfo?.date || todayLocalDate();
  const displayDate = invoiceDate.split("-").reverse().join("-");

  const paymentModes = useMemo(() => {
    const selectedBank = banks.find((bank) => bank.name === selectedPaymentMode);
    return Array.from(
      new Set([
        "Cash",
        "Credit",
        ...paymentLedgerModes,
        ...(selectedBank?.name ? [selectedBank.name] : []),
      ]),
    );
  }, [banks, paymentLedgerModes, selectedPaymentMode]);
  // Credit is deliberately excluded from the single-mode tile row — Credit
  // sales only happen via Multiple Mode's split dropdown/Add flow, which
  // still gets the full paymentModes list (Credit included) below.
  const singleModePaymentModes = useMemo(
    () => paymentModes.filter((mode) => mode.trim().toLowerCase() !== "credit"),
    [paymentModes],
  );
  const hasBanks = banks.length > 0;
  const bankNames = useMemo(
    () => new Set(banks.map((bank) => bank.name).filter(Boolean)),
    [banks],
  );
  const isBankPaymentMode = (mode: string) =>
    bankPaymentModeKeys.has(normalizePaymentModeKey(mode)) || bankNames.has(mode);
  const getBankId = (bank: BankOption) => bank.id ?? bank.bank_id;

  const loadPaymentLedgers = () =>
    getPaymentModeLedgers()
      .then(setPaymentLedgerModes)
      .catch(() => setPaymentLedgerModes([]));

  const loadBanks = () =>
    getBanks()
      .then((res) => setBanks(getResponseList<BankOption>(res)))
      .catch(() => setBanks([]));

  useEffect(() => {
    getNextInvoiceNo()
      .then((response) => {
        const nextNo = response?.data?.data?.invoice_no;
        if (nextNo) setInvoiceNo(String(nextNo));
      })
      .catch(() => setInvoiceNo("2"));
    loadPaymentLedgers();
    loadBanks();
  }, []);

  // Picking a bank-type mode straight from the dropdown (no trip through
  // the chooser) still needs a bankId to post correctly once 2+ banks
  // exist — default it to whichever bank is currently Primary. Mirrors
  // PaymentSection.tsx's identical effect.
  useEffect(() => {
    if (!isBankPaymentMode(selectedPaymentMode)) {
      if (bankId != null) setBankId(null);
      return;
    }
    if (bankId == null) {
      const primary = banks.find((bank) => bank.is_primary);
      if (primary) setBankId(getBankId(primary) ?? null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedPaymentMode, banks]);

  // Pre-fill single-mode amount with the grand total on every mode switch
  // or total recalc (discount/adjustment added etc) — cashier just edits
  // it when the customer hands over a different note, instead of typing
  // the full tendered amount from 0.00 on every sale. Doesn't fire on the
  // Cash Tendered input's own onChange (not in deps), so mid-edit keeps
  // whatever the cashier typed.
  useEffect(() => {
    if (!multiMode) {
      setPayments([{ id: 1, mode: selectedPaymentMode, amount: Number(grandTotal.toFixed(2)) }]);
    }
  }, [grandTotal, multiMode, selectedPaymentMode]);

  const buildPaymentSplits = () => {
    const roundedGrandTotal = Number(grandTotal.toFixed(2));
    const validPayments = payments
      .filter((payment) => Number(payment.amount || 0) > 0)
      .map((payment) => ({
        mode: payment.mode,
        amount: Number(Number(payment.amount || 0).toFixed(2)),
      }));

    if (multiMode) {
      const splitTotal = validPayments.reduce((sum, payment) => sum + payment.amount, 0);
      if (Math.abs(splitTotal - roundedGrandTotal) > 0.01) {
        throw new Error("Multiple payment total must match the grand total.");
      }
      return validPayments;
    }

    const isCash = selectedPaymentMode.trim().toLowerCase() === "cash";

    if (isCash && paidTotal <= 0 && roundedGrandTotal > 0) {
      throw new Error("Enter the cash tendered amount before saving.");
    }

    if (isCash && paidTotal + 0.01 < roundedGrandTotal) {
      throw new Error("Cash tendered is less than the grand total.");
    }

    return roundedGrandTotal > 0
      ? [{
          mode: selectedPaymentMode,
          amount: isCash
            ? Number(Math.min(paidTotal, roundedGrandTotal).toFixed(2))
            : roundedGrandTotal,
        }]
      : [];
  };

  const selectSinglePaymentMode = (mode: SinglePaymentMode) => {
    setMultiMode(false);
    setSelectedPaymentMode(mode);
    setPayments([{ id: 1, mode, amount: Number(grandTotal.toFixed(2)) }]);
  };

  const handleMultiplePaymentsDone = (nextPayments: PaymentEntry[]) => {
    const validPayments = nextPayments.filter((payment) => Number(payment.amount || 0) > 0);

    if (validPayments.length <= 1) {
      selectSinglePaymentMode(validPayments[0]?.mode || selectedPaymentMode);
      return;
    }

    setMultiMode(true);
    setPayments(validPayments);
  };

  // When kotIds is non-empty (Active KOT Context set by pos.tsx, Phase 2),
  // this payload MUST carry the same source_type/source_id/source_ids/
  // kot_items shape billingPage.tsx's performSave() sends — reusing the
  // existing, already-guarded invoiceRepository.create_invoice() /
  // mark_kots_billed() path exactly, not a new one. When kotIds is empty
  // (walk-in), every one of these fields stays undefined — identical to
  // pre-Phase-3 behavior.
  const hasKotContext = kotIds.length > 0;

  // Selecting a bank here does double duty, same as PaymentSection.tsx:
  // it's this invoice's chosen settlement bank (bankId, so
  // settlement_ledger() posts to the right linked ledger instead of
  // guessing from a name string) AND it updates the admin's global Primary
  // Bank.
  const handleSavePrimaryBank = async (bank: BankOption) => {
    const selectedBankId = getBankId(bank);
    if (!selectedBankId || !bank.name) return;

    setSwitchingBankId(selectedBankId);
    setBankSwitchError("");

    try {
      await updateBank(selectedBankId, { is_primary: true });
      await Promise.all([loadBanks(), loadPaymentLedgers()]);
      setBankId(selectedBankId);
      selectSinglePaymentMode("BANK");
      setBankChooserOpen(false);
    } catch {
      setBankSwitchError("Could not save primary bank. Please try again.");
    } finally {
      setSwitchingBankId(null);
    }
  };

  const buildPayload = (): InvoiceCreate => ({
    customer_id: customer?.id && Number(customer.id) > 0 ? Number(customer.id) : undefined,
    customer_name:
      customer?.name ??
      customer?.customer_name ??
      customer?.ledger_name ??
      customerName,
    trn_no: customer?.trn_no ?? customer?.trn ?? undefined,
    phone: customer?.phone ?? customer?.mobile ?? customer?.phone_number ?? undefined,
    email: customer?.email ?? undefined,
    employee_id: employee?.id ? Number(employee.id) : undefined,
    invoice_date: invoiceDate,
    series: salesInfo?.series || "BL-SALE",
    sales_ledger: salesInfo?.salesLedger || "SALE",
    pricelist: salesInfo?.pricelist || "Default",
    stock_location: salesInfo?.stockLocation,
    store_location: salesInfo?.storeLocation,
    currency: "INR",
    tax_mode: "exclusive",
    payment_method: multiMode ? "MULTIPLE" : selectedPaymentMode,
    bank_id: bankId ?? undefined,
    payments: buildPaymentSplits(),
    discount_amount: Number(discount.amount || 0),
    adjustment_amount: Number(adjustmentTotal || 0),
    narration,
    source_type: hasKotContext ? "kot" : undefined,
    source_id: hasKotContext ? kotIds[0] : undefined,
    source_ids: hasKotContext ? kotIds : undefined,
    // kot_items shape matches billingPage.tsx performSave() exactly:
    // {id: kot_item_id, billed_qty: qty}. Backend's create_invoice()
    // requires this whenever source_type==="kot" (raises 400 otherwise) —
    // that existing guard is what protects against an incomplete payload,
    // not any new frontend validation.
    kot_items: hasKotContext
      ? cart
          .filter((item) => Number(item.kot_item_id || 0) > 0)
          .map((item) => ({
            id: Number(item.kot_item_id),
            billed_qty: Number(item.qty || 0),
          }))
      : undefined,
    items: cart.map((item) => ({
      product_id: item.id ? Number(item.id) : undefined,
      product_name: item.product_name || item.name || "Item",
      product_code: item.product_code || item.code || "",
      qty: Number(item.qty || 0),
      unit: item.unit || "Nos",
      rate: Number(item.price || item.rate || 0),
      discount_pct: Number(item.discount_pct || 0),
      tax_pct: Number(item.tax_pct || 0),
      batch_id: item.batch_id ? Number(item.batch_id) : undefined,
    })),
  });

  const handleSave = async (printAfterSave = false) => {
    // Synchronous re-entrancy guard — disabled={isSaving} on the button
    // only takes effect after React re-renders, leaving a brief window
    // where a double-click or key-repeat could fire handleSave twice
    // before either sees isSaving=true. savingRef is set synchronously,
    // closing that window regardless of render timing.
    if (savingRef.current) return;
    savingRef.current = true;

    setSaveError("");

    if (cart.length === 0) {
      savingRef.current = false;
      setSaveError("Add at least one item before saving.");
      return;
    }

    try {
      setIsSaving(true);
      const missingProduct = await findMissingCartProduct(cart);
      if (missingProduct) {
        throw new Error(
          `${missingProduct.product_name || missingProduct.name || "Selected item"} no longer exists. Remove it and add the item again.`,
        );
      }

      // Re-validate the linked KOT(s) immediately before saving — the
      // cashier may have sat on this payment screen for a while, and
      // another terminal could have billed/cancelled the KOT(s) in the
      // meantime. This is a UX-only early check: the backend's own guard
      // (create_invoice's kot_items requirement + mark_kots_billed's
      // atomic oversell-safe UPDATE) is the actual source of truth and is
      // never bypassed — this just gives a clearer message before the
      // round-trip instead of a raw 400 after.
      if (hasKotContext) {
        const kotItemLines = cart.filter((item) => Number(item.kot_item_id || 0) > 0);
        if (kotItemLines.length === 0) {
          throw new Error(
            "This cart lost its KOT item linkage. Go back and reload it from the KOT list.",
          );
        }

        const freshKots = await Promise.all(
          kotIds.map((id) =>
            getKotById(id).then(
              (res) => res?.data?.data ?? null,
              () => null,
            ),
          ),
        );

        const missingKots = freshKots.filter((kot) => !kot);
        if (missingKots.length > 0) {
          throw new Error("One or more linked KOTs could not be found. Go back and reload from the KOT list.");
        }

        const nonBillable = freshKots.filter((kot: any) => !isKotBillable(kot));
        if (nonBillable.length > 0) {
          const nos = nonBillable.map((kot: any) => kot.kot_no || `#${kot.id}`).join(", ");
          throw new Error(
            `KOT ${nos} is no longer billable (already fully billed, cancelled, or merged into another KOT). Go back and reload from the KOT list.`,
          );
        }

        // Quantity sync — not just an overall billable/not-billable check.
        // Example: KOT has Burger x5, another terminal bills 2 while this
        // cart still shows 5 (loaded before that happened, or just sitting
        // idle on this screen) — remaining is 3, not 0, so the status-only
        // check above would pass right through and let this terminal try
        // to bill 5 against 3 remaining. Compare each line's requested qty
        // against the FRESH remaining, not the cart's own stale qty.
        const freshItemById = new Map<number, any>(
          freshKots.flatMap((kot: any) =>
            (kot.items ?? []).map((item: any): [number, any] => [item.id, item]),
          ),
        );

        let anyDropped = false;
        let anyClamped = false;
        const droppedNames: string[] = [];
        const clampedNames: string[] = [];

        const reconciledKotLines = kotItemLines
          .map((line) => {
            const freshItem = freshItemById.get(Number(line.kot_item_id));
            const remaining = freshItem
              ? Number(freshItem.qty || 0) - Number(freshItem.billed_qty || 0)
              : 0;
            const requested = Number(line.qty || 0);
            const name = line.product_name || line.name || "item";

            if (!freshItem || remaining <= 0) {
              anyDropped = true;
              droppedNames.push(name);
              return null;
            }
            if (requested > remaining) {
              anyClamped = true;
              clampedNames.push(`${name} (${requested} → ${remaining})`);
              return { ...line, qty: remaining };
            }
            return line;
          })
          .filter(Boolean) as any[];

        if (anyDropped || anyClamped) {
          // Rebuild the full cart: reconciled KOT lines + any non-KOT
          // lines untouched, in original order.
          const reconciledByLineKey = new Map(
            reconciledKotLines.map((line) => [line.line_key, line]),
          );
          const kotLineKeys = new Set(kotItemLines.map((line) => line.line_key));
          const nextCart = cart
            .filter((item) => !kotLineKeys.has(item.line_key) || reconciledByLineKey.has(item.line_key))
            .map((item) => reconciledByLineKey.get(item.line_key) ?? item);

          onCartAdjusted?.(nextCart);

          const parts: string[] = [];
          if (droppedNames.length) parts.push(`fully billed and removed: ${droppedNames.join(", ")}`);
          if (clampedNames.length) parts.push(`reduced to remaining quantity: ${clampedNames.join(", ")}`);

          throw new Error(
            `Another terminal already billed part of this order. Cart updated (${parts.join("; ")}). Review the new total and click Save again.`,
          );
        }
      }

      await createInvoice(buildPayload());
      if (printAfterSave) window.print();
      onSaved?.();
    } catch (error: any) {
      const message =
        error?.response?.data?.detail ||
        error?.message ||
        "Could not save the POS invoice.";
      setSaveError(String(message));
    } finally {
      setIsSaving(false);
      savingRef.current = false;
    }
  };

  return (
    <div className="h-screen overflow-hidden bg-[#eef2f6] p-5">
      <div className="h-[calc(100vh-40px)] w-full">
        <section className="flex min-h-[calc(100vh-40px)] flex-col rounded-md bg-white p-4 shadow-[0_2px_14px_rgba(15,23,42,0.2)]">
          <button
            type="button"
            onClick={onBack}
            disabled={isSaving}
            // Prevented while saving: navigating away mid-save would unmount
            // this component while createInvoice() is still in flight — the
            // request completes anyway (backend doesn't know the cashier
            // "left"), silently creating the invoice after an apparent
            // cancel. Disabling Back keeps the cashier on-screen until the
            // in-flight save actually resolves.
            className="mb-4 flex h-7 w-9 items-center justify-center rounded-lg bg-[#0146AD] text-white transition hover:bg-[#003f98] disabled:cursor-not-allowed disabled:opacity-50"
            aria-label="Back to POS"
          >
            <ArrowLeft size={20} strokeWidth={3} />
          </button>

          <InfoPanel
            date={displayDate}
            customerName={customerName}
            invoiceNo={invoiceNo}
            billSeries={salesInfo?.series || "BL-SALE"}
            employee={employee?.name || employee?.employee_name || "Default"}
          />

          <SummaryPanel
            total={taxableSubTotal}
            discount={discount}
            adjustmentTotal={adjustmentTotal}
            taxAmount={taxAmount}
            grandTotal={grandTotal}
            onDiscountClick={() => setShowDiscount(true)}
            onAdjustmentClick={() => setShowCharges(true)}
          />

          <div className="mt-4">
            <button
              type="button"
              onClick={() => setShowNarration(true)}
              className="inline-flex h-9 w-[110px] items-center justify-center gap-2 rounded-md bg-[#0146AD] text-[13px] font-bold text-white transition hover:bg-[#003f98]"
            >
              <Plus size={16} strokeWidth={3} />
              Narration
            </button>
          </div>

          <div className="mt-6 flex flex-1 flex-col">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#263955]">Payment Mode:</h2>

              <button
                type="button"
                onClick={() => setShowPaymentMode(true)}
                className="inline-flex h-9 w-[160px] items-center justify-center gap-2 rounded-md bg-[#0146AD] text-[13px] font-bold text-white transition hover:bg-[#003f98]"
              >
                <Plus size={16} strokeWidth={3} />
                {multiMode ? "Edit Multiple" : "Multiple Mode ON"}
              </button>
            </div>

            <div className="mt-6 flex flex-1 items-end justify-between gap-6">
              <div className="min-w-[565px]">
                <div className="mb-2.5 flex flex-wrap gap-3">
                  {singleModePaymentModes.map((mode) => (
                    <PaymentModeTile
                      key={mode}
                      label={mode.toUpperCase()}
                      active={!multiMode && selectedPaymentMode === mode}
                      disabled={multiMode}
                      icon={paymentModeIcon(mode, isBankPaymentMode)}
                      onClick={() => selectSinglePaymentMode(mode)}
                    />
                  ))}
                </div>

                {!multiMode && hasBanks && isBankPaymentMode(selectedPaymentMode) && (
                  <button
                    type="button"
                    onClick={() => {
                      setBankSwitchError("");
                      setBankChooserOpen(true);
                    }}
                    className="mb-2.5 inline-flex items-center gap-1 text-xs font-semibold text-[#0b74c4] hover:text-[#075f9f]"
                  >
                    <Building2 size={12} />
                    Change Bank
                  </button>
                )}

                {multiMode ? (
                  <div className="grid grid-cols-2 gap-3.5">
                    <label>
                      <span className="mb-2 block text-[13px] font-bold text-[#263955]">
                        Paid Amount
                      </span>
                      <input
                        readOnly
                        value={paidTotal.toFixed(2)}
                        className="h-[53px] w-full rounded-md border border-slate-300 px-3.5 text-base font-bold text-slate-900 outline-none"
                      />
                    </label>

                    <label>
                      <span className="mb-2 block text-[13px] font-bold text-[#263955]">
                        Balance
                      </span>
                      <input
                        readOnly
                        value={(grandTotal - paidTotal).toFixed(2)}
                        className="h-[53px] w-full rounded-md border border-slate-400 px-3.5 text-base font-bold text-slate-400 outline-none"
                      />
                    </label>
                  </div>
                ) : selectedPaymentMode.trim().toLowerCase() === "cash" ? (
                  <div className="grid grid-cols-2 gap-3.5">
                    <label>
                      <span className="mb-2 block text-[13px] font-bold text-[#263955]">
                        Cash Tendered
                      </span>
                      <input
                        type="number"
                        value={paidTotal.toFixed(2)}
                        onChange={(event) =>
                          setPayments([
                            {
                              id: 1,
                              mode: "Cash",
                              amount: Number(event.target.value) || 0,
                            },
                          ])
                        }
                        className="h-[53px] w-full rounded-md border border-slate-300 px-3.5 text-base font-bold text-slate-900 outline-none focus:border-[#0146AD]"
                      />
                    </label>

                    <label>
                      <span className="mb-2 block text-[13px] font-bold text-[#263955]">
                        Change Due
                      </span>
                      <input
                        readOnly
                        value={balance.toFixed(2)}
                        className="h-[53px] w-full rounded-md border border-slate-400 px-3.5 text-base font-bold text-slate-400 outline-none"
                      />
                    </label>
                  </div>
                ) : null}
              </div>

              <div className="flex items-center gap-2.5 pb-1">
                <button
                  type="button"
                  onClick={() => handleSave(false)}
                  disabled={isSaving}
                  className="inline-flex h-[45px] w-[90px] items-center justify-center gap-2 rounded-md bg-[#0146AD] text-[13px] font-bold text-white transition hover:bg-[#003f98]"
                >
                  <Save size={18} />
                  {isSaving ? "Saving" : "Save"}
                </button>
                <button
                  type="button"
                  onClick={() => handleSave(true)}
                  disabled={isSaving}
                  className="inline-flex h-[45px] w-[132px] items-center justify-center gap-2 rounded-md bg-[#0146AD] text-[13px] font-bold text-white transition hover:bg-[#003f98]"
                >
                  <Download size={19} />
                  Save & Print
                </button>
              </div>
            </div>

            {saveError && (
              <div className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-600">
                {saveError}
              </div>
            )}
          </div>
        </section>
      </div>

      <DiscountModal
        open={showDiscount}
        onClose={() => setShowDiscount(false)}
        onDone={(pct, amt) =>
          setDiscount({
            percent: pct,
            amount: amt,
          })
        }
        subTotal={taxableSubTotal}
      />

      <AdditionalChargeModal
        open={showCharges}
        onClose={() => setShowCharges(false)}
        onDone={setCharges}
      />

      <NarrationModal
        open={showNarration}
        onClose={() => setShowNarration(false)}
        onDone={setNarration}
        initialValue={narration}
      />

      <PaymentModeModal
        open={showPaymentMode}
        onClose={() => setShowPaymentMode(false)}
        onDone={handleMultiplePaymentsDone}
        saleTotal={grandTotal}
        paymentModes={paymentModes}
        initialPayments={multiMode ? payments : []}
      />

      {bankChooserOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-md rounded-xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b px-4 py-3">
              <div>
                <h3 className="text-sm font-semibold text-[#102c57]">
                  Choose Bank
                </h3>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Choose which bank account should be used for BANK payments.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setBankChooserOpen(false)}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X size={16} />
              </button>
            </div>

            <div className="max-h-[280px] overflow-y-auto p-3">
              {bankSwitchError && (
                <div className="mb-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-600">
                  {bankSwitchError}
                </div>
              )}

              <div className="space-y-2">
                {banks.map((bank) => {
                  const thisBankId = getBankId(bank);
                  const isPrimary = Boolean(bank.is_primary);
                  const isSwitching = switchingBankId === thisBankId;
                  const isSelected = isPrimary;

                  return (
                    <div
                      key={thisBankId ?? bank.name}
                      className={`group flex w-full items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-left ${
                        isSelected
                          ? "border-[#0b74c4] bg-blue-50"
                          : "border-slate-200 bg-white"
                      }`}
                    >
                      <span className="min-w-0">
                        <span className="flex items-center gap-2">
                          <span className="block text-sm font-semibold text-[#102c57]">
                            {bank.name || "Unnamed Bank"}
                          </span>
                          {isPrimary && (
                            <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                              Primary
                            </span>
                          )}
                        </span>
                      </span>

                      <span className="flex shrink-0 items-center gap-2">
                        {isSelected ? (
                          <span className="rounded-md bg-[#0146AD] px-2.5 py-1 text-xs font-semibold text-white">
                            Selected
                          </span>
                        ) : (
                          <span className="flex items-center gap-2 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                            <button
                              type="button"
                              disabled={!thisBankId || isSwitching}
                              onClick={() => handleSavePrimaryBank(bank)}
                              className="rounded-md bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                              {isSwitching ? "Saving..." : "Make Primary"}
                            </button>
                          </span>
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function paymentModeIcon(mode: string, isBankPaymentMode: (mode: string) => boolean): ReactNode {
  const key = mode.trim().toLowerCase();
  if (key === "cash") return <CircleDollarSign size={20} />;
  if (key === "credit") return <CreditCard size={20} />;
  if (isBankPaymentMode(mode)) return <Building2 size={20} />;
  return <Wallet size={20} />;
}

function PaymentModeTile({
  label,
  icon,
  active,
  disabled,
  onClick,
}: {
  label: string;
  icon: ReactNode;
  active: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`flex h-[66px] w-[78px] flex-col items-center justify-center rounded-lg border shadow-sm transition disabled:cursor-not-allowed disabled:opacity-50 ${
        active
          ? "border-slate-900 bg-[#0146AD] text-white"
          : "border-[#0146AD] bg-white text-[#0146AD] hover:bg-blue-50"
      }`}
    >
      {icon}
      <span className="mt-1 text-[10px] font-bold">{label}</span>
    </button>
  );
}

async function findMissingCartProduct(cart: any[]) {
  for (const item of cart) {
    const productId = item.id ?? item.product_id;
    if (!productId) continue;

    try {
      await getProductById(Number(productId));
    } catch {
      return item;
    }
  }

  return null;
}

function InfoPanel({
  date,
  customerName,
  invoiceNo,
  billSeries,
  employee,
}: {
  date: string;
  customerName: string;
  invoiceNo: string;
  billSeries: string;
  employee: string;
}) {
  return (
    <div className="rounded-lg border border-[#0146AD] px-4 py-2 text-[15px] text-[#263955]">
      <div className="grid grid-cols-2 gap-16">
        <div className="space-y-0.5">
          <InfoRow label="Date" value={date} />
          <InfoRow label="Customer Name" value={customerName} />
          <InfoRow label="Currency" value="INR" />
        </div>
        <div className="space-y-0.5">
          <InfoRow label="Invoice No" value={invoiceNo} />
          <InfoRow label="Bill Series" value={billSeries} />
          <InfoRow label="Employee" value={employee} />
        </div>
      </div>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[176px_1fr]">
      <span>{label}</span>
      <span>: {value}</span>
    </div>
  );
}

function SummaryPanel({
  total,
  discount,
  adjustmentTotal,
  taxAmount,
  grandTotal,
  onDiscountClick,
  onAdjustmentClick,
}: {
  total: number;
  discount: { percent: number; amount: number };
  adjustmentTotal: number;
  taxAmount: number;
  grandTotal: number;
  onDiscountClick: () => void;
  onAdjustmentClick: () => void;
}) {
  return (
    <div className="mt-6 rounded-lg border border-[#0146AD] px-4 py-3 text-sm text-[#263955]">
      <SummaryRow label="Sub Total:" value={total} bold />
      <SummaryActionRow
        label={`Discount: ${discount.percent.toFixed(2)} %`}
        value={discount.amount}
        onClick={onDiscountClick}
      />
      <SummaryActionRow
        label="Adjustments:"
        value={adjustmentTotal}
        onClick={onAdjustmentClick}
      />
      <SummaryRow label="Sub Total before TAX:" value={total - discount.amount + adjustmentTotal} />
      <SummaryRow label="Total TAX:" value={taxAmount} />
      <SummaryRow label="Grand Total:" value={grandTotal} bold />
    </div>
  );
}

function SummaryRow({
  label,
  value,
  bold = false,
}: {
  label: string;
  value: number;
  bold?: boolean;
}) {
  return (
    <div className={`flex items-center justify-between py-[3px] ${bold ? "font-bold" : "font-semibold"}`}>
      <span>{label}</span>
      <span>INR {value.toFixed(2)}</span>
    </div>
  );
}

function SummaryActionRow({
  label,
  value,
  onClick,
}: {
  label: string;
  value: number;
  onClick: () => void;
}) {
  return (
    <div className="flex items-center justify-between py-[3px] font-semibold">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onClick}
          className="flex h-6 w-[68px] items-center justify-center rounded-md bg-[#0146AD] text-white"
        >
          <Plus size={16} strokeWidth={3} />
        </button>
        <span>{label}</span>
      </div>
      <span>INR {value.toFixed(2)}</span>
    </div>
  );
}
