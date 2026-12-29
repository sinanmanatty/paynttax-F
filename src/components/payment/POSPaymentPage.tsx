import { taxDocumentOf } from "../../utils/gccTaxInvoice";
import { useEffect, useMemo, useRef, useState } from "react";
import PriceApprovalPanel from "../Billing/PriceApprovalPanel";
import { posPaymentApprovalItems } from "../Billing/minimumPriceLines";
import { isUncertainOutcome, posCheckoutStore } from "./checkoutIdempotency";
import { posLineTaxId } from "../../pages/billing/posCheckoutGuards";
import { Building2, Download, Plus, Save, User, X } from "lucide-react";

import { CustomerModal, PaymentModeModal } from "../POS/modals";
import { getTenantCurrency } from "../../utils/printCompanyProfile";
import type { PaymentEntry } from "./MultiplePaymentModal";
import { activePaymentModes, hasRetiredPayment } from "../../services/billing/paymentModes";
import { updateBank } from "../../services/creations/bankService";
import { loadBanks as loadKeptBanks, loadPaymentModeLedgers } from "../../offline/paymentCopies";
import { getResponseList } from "../../utils/apiResponse";
import {
  createInvoice,
  type InvoiceCreate,
} from "../../services/billing/invoiceService";
import { getProductById } from "../../services/creations/productService";
import toast from "react-hot-toast";
import { getOfflineDb } from "../../offline/offlineDb";
import {
  getTenantId,
  getTerminalId,
  isBrowserOffline,
  isNetworkFailure,
  offlineBlockReason,
  queueOfflineBill,
} from "../../offline/offlineBilling";
import { buildOfflineReceiptHtml, OFFLINE_RECEIPT_CSS, receiptTotals } from "../../offline/offlineReceipt";
import { offlineSaleLines } from "../../offline/offlineSaleLines";
import { checkServer, serverReachable } from "../../offline/serverReach";
import { printHtmlDocument } from "../../utils/printHtml";
import { getKotById } from "../../services/creations/kotMasterService";
import { todayLocalDate } from "../../utils/localDate";
import { currencyDecimals, paymentSlack, roundMoney } from "../../utils/money";
import { roundOffFor, useSalesRounding } from "../../hooks/useTotalRoundingStep";
import { calcPreviewSalesInvoice, calcPreviewSalesLine } from "../../utils/marginPreview";
import { isKotBillable } from "../../utils/kotBilling";
import { usePrintModal } from "../../context/PrintModalContext";
import { createBasePrintSnapshot } from "../../utils/printCompanyProfile";
import { printBranchOf } from "../../utils/printBranch";
import { printableTime } from "../../utils/savedInvoicePrint";
import { unitPrintLines } from "../../utils/unitPrintLines";
import { getPrintablePaymentMode, resolvePrintBankDetails } from "../../utils/printBankDetails";
import { backdropDismiss } from "../../utils/backdropDismiss";
import PrinterTypeDialog from "../print/PrinterTypeDialog";
import type { PrintMode } from "../../context/PrintSettingsContext";
import { formatMoney } from "../../utils/currency";

type Props = {
  // The cashier's open counter shift (components/POS/till): every bill of the counter carries it. Null without counters.
  shiftId?: number | null;
  total: number;
  customerName?: string;
  customer?: any;
  employee?: any;
  salesInfo?: {
    date?: string;
    stockLocation?: string;
    stockLocationId?: number | null;
  };
  cart?: any[];
  pricingCart?: Props["cart"];
  // An item or a list price of this sale is still on its way from the server: no saving until it is in the total.
  saleChanging?: boolean;
  selectedBundleIds?: number[];
  declinedOfferCampaignIds?: number[];
  // Customer list for the in-popup credit-customer picker -- pos.tsx
  // already loads/maintains this (with a "Cash Sale" placeholder row), no
  // reason to fetch it a second time here.
  customers?: any[];
  // Credit sales need a real customer on the invoice -- lets the cashier
  // pick one straight from the Credit tile instead of having to back out
  // to the POS sidebar's Customer button first. Wired to pos.tsx's own
  // setSelectedCustomer, so the choice also sticks for the receipt/print.
  onCustomerChange?: (customer: any) => void;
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
  // Minimum selling price: the sale is in the Hold list with a request (show its state on opening), a request was
  // just sent (pos.tsx holds the sale), and the cashier gives up on a refused price.
  priceHeld?: boolean;
  onPriceRequested?: (linesLeft: number) => void;
  onCancelBill?: () => void;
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
  // From bankRepository.get_all_banks() -- true only when this bank's
  // linked ledger has "List in Payment Mode" ON and sits in BANK ACCOUNTS.
  // Needed so the Multiple-Mode split (PaymentModeModal) gets the same
  // eligibleBanks/defaultBankId PaymentSection.tsx already computes --
  // without it, adding a BANK split here always failed with "No eligible
  // bank to use" (eligibleBanks defaulted to [] on that modal).
  payment_eligible?: boolean;
};

// Mirrors components/Billing/PaymentSection.tsx's bankPaymentModeKeys —
// which mode strings should show the bank "Change" action / route through
// the bank chooser instead of being posted as a plain mode name.
// Only the real BANK mode selects a Bank record (bank_id). UPI / CARD /
// GOOGLE PAY / NEFT / ... are "List in Payment Mode" ledgers of their own:
// the backend settles them through exactly that ledger (services/
// accounting/rules/_shared.py::settlement_ledger), so they never show a
// bank picker or carry a bank_id.
const bankPaymentModeKeys = new Set(["bank"]);

function normalizePaymentModeKey(value: unknown) {
  return String(value || "").trim().toLowerCase();
}

/** How long Save waits for the server. Without an answer by then the sale is billed offline under the same key
 *  (when it may be), so a sale the server did receive is never saved twice. */
const SAVE_LIMIT_MS = 30_000;

/** The server cannot be reached now: it stopped answering, or this computer has no network and the server does not
 *  answer either. "No network" alone is not enough: the server can run on this same computer, and then the sale is
 *  saved as usual (credit and bank payments too). */
const offlineNow = async () => !serverReachable() || (isBrowserOffline() && !(await checkServer()));

const calculateCartTotals = (cart: any[], discountAmount: number, adjustmentAmount: number) => {
  // Tax-on-Margin aware preview (same rule the backend applies on save).
  // Invoice discount before tax + currency-precision payable, the same
  // shared rule the backend applies on save.
  const { totals } = calcPreviewSalesInvoice(
    cart.map((item) => ({ ...item, rate: item.price || item.rate })),
    "exclusive",
    discountAmount,
    adjustmentAmount,
  );
  return {
    subTotal: totals.sub_total,
    taxAmount: totals.tax_amount,
    grandTotal: totals.grand_total,
  };
};

/** Name of the person at the till, for the receipt's Staff line. */
function loggedInName(): string {
  try {
    const user = JSON.parse(localStorage.getItem("user") || "null");
    return String(user?.full_name || user?.username || user?.admin_name || "");
  } catch {
    return "";
  }
}

export default function POSPaymentPage({
  shiftId = null,
  total,
  customerName = "Cash Sale",
  customer,
  employee,
  salesInfo,
  cart = [],
  pricingCart,
  saleChanging = false,
  selectedBundleIds = [],
  declinedOfferCampaignIds = [],
  customers = [],
  onCustomerChange,
  kotIds = [],
  onCartAdjusted,
  onBack,
  onSaved,
  priceHeld,
  onPriceRequested,
  onCancelBill,
}: Props) {
  const discount = { percent: 0, amount: 0 };
  const charges: any[] = [];
  const narration = "";
  const [multiMode, setMultiMode] = useState(false);
  const { openPrintForm } = usePrintModal();
  const [savedInvoiceToPrint, setSavedInvoiceToPrint] = useState<any | null>(null);

  const [selectedPaymentMode, setSelectedPaymentMode] = useState<SinglePaymentMode>("Cash");
  const [payments, setPayments] = useState<PaymentEntry[]>([
    {
      id: 1,
      mode: "Cash",
      amount: 0,
    },
  ]);
  const [isSaving, setIsSaving] = useState(false);
  const savingRef = useRef(false);
  // Frozen key + request for an unconfirmed save (see checkoutIdempotency.ts).
  const checkoutStore = posCheckoutStore;
  const [saveError, setSaveError] = useState("");
  // Each save refused for a below-minimum price raises this, which opens the approval box.
  const [priceRefusals, setPriceRefusals] = useState(0);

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
  const [showCreditCustomer, setShowCreditCustomer] = useState(false);

  // Tenant's own resolved currency, fetched once. Below, the fallback
  // ends in `|| undefined` (never a literal like "INR") -- if this hasn't
  // resolved yet when Save is pressed, `currency` is omitted from the
  // payload entirely rather than sending a fake explicit value, so the
  // backend's own resolver (utils.countryConfig.resolve_tenant_currency)
  // is the one that decides.
  const tenantCurrencyRef = useRef<string>("");
  const [tenantCurrencyLabel, setTenantCurrencyLabel] = useState("");
  useEffect(() => {
    getTenantCurrency().then((currency) => {
      tenantCurrencyRef.current = currency;
      setTenantCurrencyLabel(currency);
    });
  }, []);

  const adjustmentTotal = useMemo(() => {
    return charges.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  }, [charges]);

  const cartTotals = useMemo(
    () => calculateCartTotals(pricingCart ?? cart, Number(discount.amount || 0), adjustmentTotal),
    [adjustmentTotal, cart, pricingCart, discount.amount],
  );
  const taxableSubTotal = cart.length ? cartTotals.subTotal : total;
  const taxAmount = cart.length ? cartTotals.taxAmount : 0;
  const grandTotalBeforeRoundOff = cart.length
    ? cartTotals.grandTotal
    : roundMoney(total - discount.amount + adjustmentTotal);
  // Company Round Off (Settings > Accounting). The server adds the same step on top of the adjustment when it
  // sees auto_round_off, so what is collected here equals the invoice's final grand total. An already
  // rounded total rounds to itself, so sending it in adjustment_amount too (needed for offline bills) is safe.
  const { step: roundingStep, mode: roundingMode } = useSalesRounding();
  const roundOffAmount = roundOffFor(roundMoney(grandTotalBeforeRoundOff), roundingStep, roundingMode);
  const grandTotal = roundMoney(grandTotalBeforeRoundOff + roundOffAmount);
  const effectiveAdjustment = roundMoney(Number(adjustmentTotal || 0) + roundOffAmount);
  const paidTotal = payments.reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
  // A Credit part of a split is still owed, so it is not shown as paid.
  const creditTotal = payments.reduce(
    (sum, payment) => sum + (payment.mode.trim().toLowerCase() === "credit" ? Number(payment.amount || 0) : 0), 0);
  const invoiceDate = salesInfo?.date || todayLocalDate();

  const paymentModes = useMemo(() => {
    const selectedBank = banks.find((bank) => bank.name === selectedPaymentMode);
    return activePaymentModes(Array.from(
      new Set([
        "Cash",
        "Credit",
        ...paymentLedgerModes,
        ...(selectedBank?.name ? [selectedBank.name] : []),
      ]),
    ));
  }, [banks, paymentLedgerModes, selectedPaymentMode]);
  const hasBanks = banks.length > 0;
  const eligibleBanks = useMemo(
    () => banks.filter((bank) => bank.payment_eligible),
    [banks],
  );
  // Same resolution PaymentSection.tsx uses: this admin's Primary among
  // ELIGIBLE banks, or the sole eligible bank if there's exactly one.
  const defaultEligibleBank = useMemo(() => {
    const primary = eligibleBanks.find((bank) => bank.is_primary);
    if (primary) return primary;
    return eligibleBanks.length === 1 ? eligibleBanks[0] : undefined;
  }, [eligibleBanks]);
  const bankNames = useMemo(
    () => new Set(banks.map((bank) => bank.name).filter(Boolean)),
    [banks],
  );
  const isBankPaymentMode = (mode: string) =>
    bankPaymentModeKeys.has(normalizePaymentModeKey(mode)) || bankNames.has(mode);
  const getBankId = (bank: BankOption) => bank.id ?? bank.bank_id;

  // Kept for offline work: without the server a sale can still be paid by UPI, card or bank (offline/paymentCopies).
  const loadPaymentLedgers = () =>
    loadPaymentModeLedgers()
      .then(setPaymentLedgerModes)
      .catch(() => setPaymentLedgerModes([]));

  const loadBanks = () =>
    loadKeptBanks()
      .then((res) => setBanks(getResponseList<BankOption>(res)))
      .catch(() => setBanks([]));

  useEffect(() => {
    loadPaymentLedgers();
    loadBanks();
  }, []);

  // This component is only ever mounted while the payment popup is meant
  // to be showing (pos.tsx conditionally renders it) -- lock page scroll
  // for that whole lifetime, same pattern as DraftsModal.
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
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

  // Single-mode payment amount always equals the grand total (no manual
  // tendered-amount override in this popup any more) — keep it in sync on
  // every mode switch or total recalc (discount/adjustment added etc).
  useEffect(() => {
    if (!multiMode) {
      setPayments([{ id: 1, mode: selectedPaymentMode, amount: Number(grandTotal.toFixed(currencyDecimals())) }]);
    }
  }, [grandTotal, multiMode, selectedPaymentMode]);

  const buildPaymentSplits = () => {
    const roundedGrandTotal = Number(grandTotal.toFixed(currencyDecimals()));
    const validPayments = payments
      .filter((payment) => Number(payment.amount || 0) > 0)
      .map((payment) => ({
        mode: payment.mode,
        amount: Number(Number(payment.amount || 0).toFixed(currencyDecimals())),
        // Split-specific bank routing: each BANK split keeps the bank chosen
        // for it in the split modal; other modes send null.
        bank_id: payment.mode.trim().toUpperCase() === "BANK" ? payment.bank_id ?? null : null,
      }));

    if (multiMode) {
      const splitTotal = validPayments.reduce((sum, payment) => sum + payment.amount, 0);
      if (Math.abs(splitTotal - roundedGrandTotal) > paymentSlack()) {
        throw new Error("Multiple payment total must match the grand total.");
      }
      return validPayments;
    }

    const isCash = selectedPaymentMode.trim().toLowerCase() === "cash";

    if (isCash && paidTotal <= 0 && roundedGrandTotal > 0) {
      throw new Error("Enter the cash tendered amount before saving.");
    }

    if (isCash && paidTotal + paymentSlack() < roundedGrandTotal) {
      throw new Error("Cash tendered is less than the grand total.");
    }

    return roundedGrandTotal > 0
      ? [{
          mode: selectedPaymentMode,
          amount: isCash
            ? Number(Math.min(paidTotal, roundedGrandTotal).toFixed(currencyDecimals()))
            : roundedGrandTotal,
        }]
      : [];
  };

  const selectSinglePaymentMode = (mode: SinglePaymentMode) => {
    setMultiMode(false);
    setSelectedPaymentMode(mode);
    setPayments([{ id: 1, mode, amount: Number(grandTotal.toFixed(currencyDecimals())) }]);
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
    shift_id: shiftId ?? undefined,
    declined_offer_campaign_ids: hasKotContext ? [] : declinedOfferCampaignIds,
    selected_bundle_ids: hasKotContext ? [] : selectedBundleIds,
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
    // series/invoice_no are assigned by the backend when the invoice is posted
    stock_location: salesInfo?.stockLocation || undefined,
    stock_location_id: salesInfo?.stockLocationId ? Number(salesInfo.stockLocationId) : undefined,
    currency: tenantCurrencyRef.current || undefined,
    tax_mode: "exclusive",
    payment_method: multiMode ? "MULTIPLE" : selectedPaymentMode,
    // Invoice-level bank only for single-mode BANK (a legacy Bank-name mode
    // is resolved by its name server-side); never a stale bank on CASH /
    // UPI / CARD / any payment-mode ledger.
    bank_id: !multiMode && normalizePaymentModeKey(selectedPaymentMode) === "bank" ? bankId ?? undefined : undefined,
    payments: buildPaymentSplits(),
    discount_amount: Number(discount.amount || 0),
    adjustment_amount: effectiveAdjustment,
    auto_round_off: true,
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
    items: cart.map(payloadLine),
  });

  // One sale line as Save sends it.
  const payloadLine = (item: any) => ({
      product_id: item.id ? Number(item.id) : undefined,
      product_name: item.product_name || item.name || "Item",
      product_code: item.product_code || item.code || "",
      qty: Number(item.qty || 0),
      unit: item.unit || "Nos",
      rate: Number(item.price || item.rate || 0),
      discount_pct: Number(item.discount_pct || 0),
      tax_pct: Number(item.tax_pct || 0),
      tax_id: posLineTaxId(item, hasKotContext),
      batch_id: item.batch_id ? Number(item.batch_id) : undefined,
      bundle_id: item.bundle_id ? Number(item.bundle_id) : undefined,
      bundle_instance_id: item.bundle_instance_id || undefined,
      bundle_name: item.bundle_name || undefined,
      bundle_price: item.bundle_price == null ? undefined : Number(item.bundle_price),
      // Phase 3D — exact InventoryUnit ids selected for a serial/IMEI
      // tracked line, forwarded straight through from whatever the cart
      // item already carries. NOTE (known gap, not silently assumed
      // done): the pos.tsx tile-grid cart this component is fed from
      // does not yet populate `unit_ids` on add-to-cart — it has its own
      // resolveBatchForSale-style auto/prompt/block flow for batches
      // (see pos.tsx::addToCart) that a unit picker would need to mirror,
      // which was not implemented in this pass. Posting a serial/IMEI
      // line added through pos.tsx today fails cleanly at the backend
      // (services/billing/invoicePostingService.py::sell_tracked_units_
      // for_invoice_items — "Expected N inventory unit(s)… got 0", HTTP
      // 400) rather than silently mis-selling — this line exists so that
      // gap is the ONLY thing standing between pos.tsx and full Phase 3D
      // support, not this payload builder too.
      unit_ids: Array.isArray(item.unit_ids) && item.unit_ids.length > 0
        ? item.unit_ids.map(Number)
        : undefined,
  });

  // A bill saved offline is posted later at the prices it carries (offlineSyncService), so it carries the lines the
  // receipt prints: offer prices as shown, a row an offer splits as its parts with their offers, the free items of
  // selected offers (offline/offlineSaleLines.ts).
  const buildOfflinePayload = (): InvoiceCreate => ({
    ...buildPayload(),
    items: offlineSaleLines(pricingCart ?? cart, declinedOfferCampaignIds).map((line) => ({
      ...payloadLine(line),
      promotion_snapshot: line.promotion_snapshot ?? undefined,
    })),
  });

  // Mirrors billingPage.tsx's buildPrintSnapshot() exactly (same shared
  // helpers: createBasePrintSnapshot for company letterhead + document
  // identity, getPrintablePaymentMode/resolvePrintBankDetails for the
  // payment-mode-dependent bits) so the POS receipt renders through the
  // same PrintPopupForm/invoice-template pipeline as every other invoice
  // in the app, instead of a raw window.print() of the payment screen
  // (which used to print the tile/keypad UI itself, not a real receipt).
  const buildPosPrintSnapshot = async (savedInvoice?: any, mode?: PrintMode) => {
    const rawPayments =
      savedInvoice?.payments && savedInvoice.payments.length
        ? savedInvoice.payments
        : multiMode
          ? payments
          : [{ mode: selectedPaymentMode, amount: grandTotal }];
    const paymentMode = getPrintablePaymentMode(
      {
        payments: rawPayments,
        payment_method:
          savedInvoice?.payment_method ||
          (multiMode ? "MULTIPLE" : selectedPaymentMode),
      },
      "CASH",
    );
    const base = await createBasePrintSnapshot({
      documentTitle: "Invoice",
      invoiceNo: savedInvoice?.invoice_no || "",
      invoiceDate: savedInvoice?.invoice_date || invoiceDate,
      branchId: printBranchOf(savedInvoice),
    });
    return {
      ...base,
      country: savedInvoice?.tax_profile_key || savedInvoice?.tax_country || base.country,
      customerTaxId: savedInvoice?.trn_no || "",
      taxDocument: savedInvoice?.id ? taxDocumentOf(savedInvoice, base.country) : undefined,
      currency: savedInvoice?.currency || base.currencySymbol,
      currencySymbol: savedInvoice?.currency || base.currencySymbol,
      customerName:
        customer?.name ?? customer?.customer_name ?? customer?.ledger_name ?? customerName,
      customerPhone: customer?.phone ?? customer?.mobile ?? customer?.phone_number ?? "",
      customerAddress: "",
      paymentMode,
      payments: rawPayments,
      bankDetails: resolvePrintBankDetails(banks, paymentMode, savedInvoice?.bank_id ?? bankId),
      salesman: employee?.name ?? employee?.employee_name ?? "",
      items: (savedInvoice?.items?.length ? savedInvoice.items : cart).map((item: any) => {
        const hasSaved = item.taxable_base !== undefined || item.tax_amt !== undefined;
        const preview = hasSaved
          ? null
          : calcPreviewSalesLine({ ...item, rate: item.price || item.rate }, "exclusive");
        const taxableAmount = hasSaved ? Number(item.taxable_base ?? 0) : Number(preview?.taxable_base ?? 0);
        const taxAmount = hasSaved ? Number(item.tax_amt ?? 0) : Number(preview?.tax_amt ?? 0);
        return {
          name: item.product_name || item.name || "Item",
          unitLines: unitPrintLines(item.inventory_units),
          code: item.product_code || item.code || "",
          mrp: Number(item.mrp ?? 0),
          description: item.specification || "",
          qty: Number(item.qty || 0),
          price: Number(item.price ?? item.rate ?? 0),
          tax: Number(item.tax_pct || 0),
          total: Number(item.total ?? Number(item.qty || 0) * Number(item.price ?? item.rate ?? 0)),
          discountAmount: Number(item.discount_amt ?? preview?.discount_amt ?? 0),
          discountPercent: Number(item.discount_pct ?? 0),
          components: item.components || [],
          taxableAmount,
          taxAmount,
        };
      }),
      subtotal: savedInvoice?.sub_total ?? taxableSubTotal,
      taxAmount: savedInvoice?.tax_amount ?? taxAmount,
      discount: savedInvoice?.discount_amount ?? Number(discount.amount || 0),
      adjustment: savedInvoice?.adjustment_amount ?? effectiveAdjustment,
      total: savedInvoice?.grand_total ?? grandTotal,
      amountInWords: "",
      terms: "",
      narration: savedInvoice?.narration || "",
      documentStatus: savedInvoice?.status,
      invoiceTime: printableTime(savedInvoice?.created_at),
      counterName: getTerminalId(),
      cashierName: loggedInName(),
      ...(mode ? { _printMode: mode } : {}),
    };
  };

  const handlePrintSelected = async (mode: PrintMode) => {
    const inv = savedInvoiceToPrint;
    setSavedInvoiceToPrint(null);
    if (inv) {
      openPrintForm("invoice", await buildPosPrintSnapshot(inv, mode));
    }
    onSaved?.();
  };

  // The sale's tenders: every part of a split, else the one mode chosen.
  const tenderModes = () => (multiMode
    ? payments.filter((payment) => Number(payment.amount || 0) > 0).map((payment) => payment.mode)
    : [selectedPaymentMode]);

  // What an offline receipt prints as paid: "Cash 50.00 + UPI 46.00" for a split.
  const paidBy = (payload: any): string => (payload?.payment_method === "MULTIPLE" && Array.isArray(payload.payments)
    ? payload.payments.map((part: any) => `${part.mode} ${Number(part.amount || 0).toFixed(currencyDecimals())}`).join(" + ")
    : String(payload?.payment_method ?? ""));

  // Offline retail billing (Route B): queue the bill with a leased invoice number instead of
  // posting it. Throws the reason when this sale is not allowed offline (caller shows it).
  const saveOffline = async (request: { key: string; payload: any }, printAfterSave: boolean): Promise<void> => {
    const blocked = offlineBlockReason({ hasKotContext, modes: tenderModes() });
    if (blocked) throw new Error(`You are offline. ${blocked}`);
    const tenant = getTenantId();
    if (!tenant) throw new Error("You are offline and this terminal has no offline data yet. Reconnect once to enable offline billing.");
    const queued = await queueOfflineBill(getOfflineDb(tenant), {
      terminalId: getTerminalId(),
      clientMutationId: request.key,
      payload: request.payload,
    });
    checkoutStore.settle("success");
    toast.success(`Saved offline as ${queued.invoiceNo}`);
    if (printAfterSave) {
      let company: string | undefined;
      try { company = JSON.parse(localStorage.getItem("user") || "null")?.company_name || undefined; } catch { /* ignore */ }
      const items = request.payload.items ?? [];
      const discountAmount = request.payload.discount_amount;
      // The receipt's TOTAL is what was collected. What its lines leave over (the paise of an offer that splits a
      // row) shows as round off, as the server saves it (offlineSyncService.absorb_offline_rounding).
      const fromLines = receiptTotals({ items, discountAmount }).total;
      void printHtmlDocument(
        buildOfflineReceiptHtml({
          companyName: company,
          invoiceNo: queued.invoiceNo,
          invoiceDate,
          items,
          discountAmount,
          adjustmentAmount: roundMoney(grandTotal - fromLines),
          paymentMethod: paidBy(request.payload),
        }),
        72,
        OFFLINE_RECEIPT_CSS,
      );
    }
    onSaved?.();
  };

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

    let uncertain = false;
    try {
      setIsSaving(true);
      // The sale itself (not tender/date): decides whether this is a retry of an
      // unconfirmed save or a different sale.
      const saleContent = {
        kotIds,
        customer: customer?.id ?? null,
        discount: Number(discount.amount || 0),
        adjustment: Number(adjustmentTotal || 0),
        items: cart.map((item) => [
          item.id, item.qty, item.price ?? item.rate, item.discount_pct, item.tax_pct,
          item.batch_id, item.kot_item_id, item.bundle_instance_id, item.unit_ids,
        ]),
      };
      const resumed = checkoutStore.resume(saleContent);
      if (resumed.kind === "conflict") {
        throw new Error(
          "The previous save of a different sale was not confirmed and may already exist. " +
            "Check Invoice History, then press Save again to bill this sale.",
        );
      }
      const offlineReason = () => offlineBlockReason({ hasKotContext, modes: tenderModes() });
      // Billed without the server. The reason a sale cannot be (credit, split) is told before anything is kept, so
      // a refused attempt never carries its tender into the next one. A retry keeps its key; its lines and tender
      // are the sale on screen now (the same sale: resume() compared it).
      const billOffline = async (key?: string) => {
        const blocked = offlineReason();
        if (blocked) throw new Error(`You are offline. ${blocked}`);
        const payload = buildOfflinePayload();
        const offlineRequest = key ? { key, payload } : checkoutStore.start(saleContent, payload);
        try {
          await saveOffline(offlineRequest, printAfterSave);
        } catch (error) {
          if (!key) checkoutStore.settle("rejected");
          throw error;
        }
      };
      if (await offlineNow()) {
        // Certain the server is unreachable: skip every network pre-check and queue the bill.
        await billOffline(resumed.kind === "resume" ? resumed.key : undefined);
        return;
      }
      let request: { key: string; payload: any };
      if (resumed.kind === "resume") {
        // Retry of an unconfirmed save: resend the original request byte-for-byte. The
        // UX pre-checks below are skipped on purpose -- they could now fail because the
        // first attempt succeeded (e.g. its KOT is already billed).
        request = { key: resumed.key, payload: resumed.payload };
      } else {
      let missingProduct: any = null;
      try {
        missingProduct = await findMissingCartProduct(cart);
      } catch (checkError) {
        // The server stopped answering just now: the sale is billed offline, as if it had been out already.
        if (!isNetworkFailure(checkError)) throw checkError;
        await billOffline();
        return;
      }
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

      // Credit sales must land on a real ledger, not the "Cash Sale"
      // walk-in placeholder (id 0 / no customer) -- same real-customer test
      // buildPayload() itself uses for customer_id.
      const usesCredit = multiMode
        ? payments.some(
            (payment) =>
              Number(payment.amount || 0) > 0 &&
              payment.mode.trim().toLowerCase() === "credit",
          )
        : selectedPaymentMode.trim().toLowerCase() === "credit";
      const hasRealCustomer = Boolean(customer?.id && Number(customer.id) > 0);
      if (usesCredit && !hasRealCustomer) {
        throw new Error("Select a customer before billing on credit.");
      }

      if (hasRetiredPayment(selectedPaymentMode, multiMode ? payments : [])) {
        throw new Error("Select a current payment method. The historical tender is no longer available.");
      }
      request = checkoutStore.start(saleContent, buildPayload());
      }
      let response: any;
      try {
        response = await createInvoice({ ...request.payload, idempotency_key: request.key }, { timeout: SAVE_LIMIT_MS });
      } catch (sendError) {
        if (isNetworkFailure(sendError) && !offlineReason()) {
          // Connection dropped mid-sale, or no answer in time. Same idempotency key, so if the server did get the
          // request the later sync will not create a second invoice.
          try {
            await saveOffline({ key: request.key, payload: buildOfflinePayload() }, printAfterSave);
            return;
          } catch {
            /* fall through to the normal uncertain-save handling below */
          }
        }
        uncertain = isUncertainOutcome(sendError);
        checkoutStore.settle(uncertain ? "uncertain" : "rejected");
        throw sendError;
      }
      checkoutStore.settle("success");
      const savedInvoice = response?.data?.data;
      // The sale is saved; an expired batch sold under the "warn" policy is told to the cashier, as on the billing page.
      [...new Set<string>(savedInvoice?.expiryWarnings || [])].forEach((message) => toast.error(message, { duration: 6000 }));
      if (printAfterSave) {
        setSavedInvoiceToPrint(savedInvoice);
      } else {
        onSaved?.();
      }
    } catch (error: any) {
      const message =
        error?.response?.data?.detail ||
        error?.message ||
        "Could not save the POS invoice.";
      if (String(message).includes("below the minimum")) setPriceRefusals((count) => count + 1);
      setSaveError(
        uncertain
          ? `${message} The save could not be confirmed. Press Save again to retry safely -- the same sale will not be duplicated.`
          : String(message),
      );
    } finally {
      setIsSaving(false);
      savingRef.current = false;
    }
  };

  return (
    <div {...backdropDismiss(() => { if (!isSaving) onBack(); })} className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm px-4">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
          <h3 className="text-base font-semibold text-gray-800">Payment</h3>
          <button
            type="button"
            onClick={onBack}
            disabled={isSaving}
            // Prevented while saving: closing mid-save would unmount this
            // component while createInvoice() is still in flight — the
            // request completes anyway (backend doesn't know the cashier
            // "left"), silently creating the invoice after an apparent
            // cancel. Disabling Close keeps the cashier on-screen until the
            // in-flight save actually resolves.
            className="flex h-7 w-7 items-center justify-center rounded-full bg-red-500 text-white transition-colors hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-50"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        <section className="flex-1 overflow-y-auto p-5">
          <div className="flex flex-1 flex-col">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#263955]">Payment Mode:</h2>

              <button
                type="button"
                onClick={() => setShowPaymentMode(true)}
                className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-md px-3.5 text-[13px] font-bold text-white transition ${
                  multiMode ? "bg-red-600 hover:bg-red-700" : "bg-red-500 hover:bg-red-600"
                }`}
              >
                <Plus size={16} strokeWidth={3} />
                Multiple Payment
              </button>
            </div>

            <div className="mt-6 flex flex-1 flex-col sm:flex-row sm:items-end justify-between gap-4 sm:gap-6">
              <div className="w-full sm:min-w-0 sm:flex-1 lg:max-w-2xl">
                <div className="mb-2.5 flex flex-wrap gap-2 sm:gap-3">
                  {paymentModes.map((mode) => (
                    <PaymentModeTile
                      key={mode}
                      label={mode.toUpperCase()}
                      active={!multiMode && selectedPaymentMode === mode}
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

                {!multiMode && selectedPaymentMode.trim().toLowerCase() === "credit" && (
                  <button
                    type="button"
                    onClick={() => setShowCreditCustomer(true)}
                    className="mb-2.5 inline-flex items-center gap-1 text-xs font-semibold text-[#0b74c4] hover:text-[#075f9f]"
                  >
                    <User size={12} />
                    {customer?.id && Number(customer.id) > 0
                      ? `Customer: ${customer?.name ?? customer?.customer_name ?? customer?.ledger_name ?? customerName}`
                      : "Select Customer"}
                  </button>
                )}

                {multiMode ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <label>
                      <span className="mb-2 block text-[13px] font-bold text-[#263955]">
                        Paid Amount
                      </span>
                      <input
                        readOnly
                        value={formatMoney(roundMoney(paidTotal - creditTotal))}
                        className="h-[53px] w-full rounded-md border border-slate-300 px-3.5 text-base font-bold text-slate-900 outline-none"
                      />
                    </label>

                    <label>
                      <span className="mb-2 block text-[13px] font-bold text-[#263955]">
                        Balance
                      </span>
                      <input
                        readOnly
                        value={formatMoney(roundMoney(grandTotal - paidTotal + creditTotal))}
                        className="h-[53px] w-full rounded-md border border-slate-400 px-3.5 text-base font-bold text-slate-400 outline-none"
                      />
                    </label>
                  </div>
                ) : (
                  <div className="flex items-center justify-between rounded-lg border border-[#0146AD] px-4 py-3 text-[#263955]">
                    <span className="text-base font-bold">Grand Total:</span>
                    <span className="text-lg font-bold">
                      {roundOffAmount !== 0 && (
                        <span className="mr-2 text-xs font-semibold text-slate-500">
                          (Round off {roundOffAmount > 0 ? "+" : ""}{formatMoney(roundOffAmount)})
                        </span>
                      )}
                      {tenantCurrencyLabel} {formatMoney(grandTotal)}
                    </span>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 pb-1 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => handleSave(false)}
                  disabled={isSaving || saleChanging}
                  className="inline-flex h-[45px] w-full sm:w-[90px] flex-1 sm:flex-none items-center justify-center gap-2 rounded-md bg-[#0146AD] text-[13px] font-bold text-white transition hover:bg-[#003f98] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Save size={18} />
                  {isSaving ? "Saving" : saleChanging ? "Loading" : "Save"}
                </button>
                <button
                  type="button"
                  onClick={() => handleSave(true)}
                  disabled={isSaving || saleChanging}
                  className="inline-flex h-[45px] w-full sm:w-[132px] flex-1 sm:flex-none items-center justify-center gap-2 rounded-md bg-[#0146AD] text-[13px] font-bold text-white transition hover:bg-[#003f98] disabled:cursor-not-allowed disabled:opacity-60"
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

            {/* UOM v3 S6: below-minimum approvals for this sale. Renders nothing while enforcement is off; the
                approval binds to the checkout key that Save will send, and posting re-checks everything. */}
            <div className="mt-3">
              <PriceApprovalPanel
                // Every line Save sends (same order, same rate/qty/discount), so the invoice discount is spread
                // exactly as posting does; bundle and fee lines take their share but are not checked (audit F2).
                getItems={() => posPaymentApprovalItems(pricingCart ?? cart)}
                getHeaderDiscount={() => Number(discount.amount || 0)}
                customerId={customer?.id && Number(customer.id) > 0 ? Number(customer.id) : null}
                getDocumentKey={() => checkoutStore.reserveKey()}
                openSignal={priceRefusals}
                loadedItems={cart}
                held={priceHeld}
                onRequested={onPriceRequested}
                onCancelBill={onCancelBill}
              />
            </div>
          </div>
        </section>
      </div>

      <PaymentModeModal
        open={showPaymentMode}
        onClose={() => setShowPaymentMode(false)}
        onDone={handleMultiplePaymentsDone}
        saleTotal={grandTotal}
        paymentModes={paymentModes}
        initialPayments={multiMode ? payments : []}
        partyName={customer?.id && Number(customer.id) > 0
          ? `Credit to ${customer?.name ?? customer?.customer_name ?? customer?.ledger_name ?? customerName}`
          : "Choose a customer on the bill first"}
        eligibleBanks={eligibleBanks}
        defaultBankId={defaultEligibleBank ? getBankId(defaultEligibleBank) ?? null : null}
      />

      <CustomerModal
        open={showCreditCustomer}
        onClose={() => setShowCreditCustomer(false)}
        onSelect={(selected) => {
          onCustomerChange?.(selected);
          setShowCreditCustomer(false);
        }}
        customers={customers}
      />

      {bankChooserOpen && (
        <div {...backdropDismiss(() => setBankChooserOpen(false))} className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 px-4">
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

      <PrinterTypeDialog
        open={Boolean(savedInvoiceToPrint)}
        onClose={() => {
          setSavedInvoiceToPrint(null);
          onSaved?.();
        }}
        onSelect={handlePrintSelected}
        forceMode="thermal"
      />
    </div>
  );
}

function PaymentModeTile({
  label,
  active,
  disabled,
  onClick,
}: {
  label: string;
  active: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`flex h-11 min-w-[90px] sm:min-w-[110px] flex-1 sm:flex-none items-center justify-center rounded-lg border px-3 sm:px-4 text-[13px] font-bold shadow-sm transition disabled:cursor-not-allowed disabled:opacity-50 ${
        active
          ? "border-slate-900 bg-[#0146AD] text-white"
          : "border-[#0146AD] bg-white text-[#0146AD] hover:bg-blue-50"
      }`}
    >
      {label}
    </button>
  );
}

async function findMissingCartProduct(cart: any[]) {
  for (const item of cart) {
    const productId = item.id ?? item.product_id;
    if (!productId) continue;

    try {
      await getProductById(Number(productId));
    } catch (error) {
      // No answer at all says nothing about the item: the caller bills the sale offline.
      if (isNetworkFailure(error)) throw error;
      return item;
    }
  }

  return null;
}
