// components/billing/PaymentSection.tsx

import { useEffect, useMemo, useRef, useState } from "react";

import {
  Building2,
  ImageIcon,
  Paperclip,
  Plus,
  Trash2,
  Upload,
  X,
} from "lucide-react";

import type { PageType } from "../../types/pageTypes";

import { paymentData } from "../../data/Billing/paymentData";

import { PaymentModeModal, type PaymentEntry } from "../payment/MultiplePaymentModal";
import { PaymentModeSelect } from "../Accounting/VoucherControls";
import { getPaymentModeLedgers } from "../../services/creations/ledgerService";
import { getBanks, updateBank } from "../../services/creations/bankService";
import { getResponseList } from "../../utils/apiResponse";

import { NarrationModal } from "../POS/NarrationModal";
import { backdropDismiss } from "../../utils/backdropDismiss";
import { activePaymentModes } from "../../services/billing/paymentModes";
import { customerLedgerBalanceTone, formatCustomerLedgerBalance, type CustomerLedgerBalance } from "./useCustomers";
import { formatMoney } from "../../utils/currency";

const ATTACHMENT_HEADINGS: Partial<Record<PageType, string>> = {
  quotation: "Attach File(s) to Quotation",
  sales_order: "Attach File(s) to Sales Order",
  delivery_note: "Attach File(s) to Delivery Note",
  proforma_invoice: "Attach File(s) to Proforma Invoice",
  sales_return: "Attach File(s) to Sales Return",
  purchase: "Attach File(s) to Purchase",
  purchase_order: "Attach File(s) to Purchase Order",
  purchase_return: "Attach File(s) to Purchase Return",
  stock_adjustment_create: "Attach File(s) to Stock Adjustment",
};

interface Props {
  type?: PageType;
  saleTotal: number;
  paymentMethod: string;
  onPaymentMethodChange: (m: string) => void;
  payments: { id: number; mode: string; amount: number; bank_id?: number | null; uses_existing_ledger_credit?: boolean }[];
  onPaymentsChange: (p: { id: number; mode: string; amount: number; bank_id?: number | null; uses_existing_ledger_credit?: boolean }[]) => void;
  customerBalance?: CustomerLedgerBalance;
  supplierBalance?: CustomerLedgerBalance;
  currency?: string;
  billingPaymentUi?: boolean;
  narration: string;
  onNarrationChange: (n: string) => void;
  // Which specific Bank (by id) this document should settle through when
  // paymentMethod is BANK-mode. Optional — pages that don't pass this yet
  // just keep the old name-only behavior for paymentMethod. When the
  // caller DOES wire this up, an admin with 2+ banks no longer needs the
  // backend to guess which one from a display-name string: the exact
  // bank_id rides along with the document (Purchase.bank_id etc.) straight
  // to settlement_ledger()/bank_ledger().
  bankId?: number | null;
  onBankIdChange?: (id: number | null) => void;
  // Changes whenever the page loads another document (draft / edit) or
  // clears the form. Multiple Mode is then re-derived from THAT document's
  // payments; the user's own toggles and split edits never trigger it.
  loadKey?: number | string;
}

type BankOption = {
  id?: number;
  bank_id?: number;
  name?: string;
  account_number?: string;
  account_name?: string;
  branch_name?: string;
  is_primary?: boolean;
  // From bankRepository.get_all_banks(): true only when this bank's linked
  // ledger has "List in Payment Mode" ON and sits in BANK ACCOUNTS. Banks
  // that fail this are never offered as a payment choice.
  payment_eligible?: boolean;
};

// Only the real BANK mode selects a Bank record (bank_id). UPI / CARD /
// GOOGLE PAY / NEFT / ... are "List in Payment Mode" ledgers of their own:
// the backend settles them through exactly that ledger (services/
// accounting/rules/_shared.py::settlement_ledger), so they never show a
// bank picker or carry a bank_id.
const bankPaymentModeKeys = new Set(["bank"]);

function normalizePaymentMode(value: unknown) {
  return String(value || "").trim().toLowerCase();
}

export default function PaymentSection({
  type = "billing",
  saleTotal,
  paymentMethod,
  onPaymentMethodChange,
  payments,
  onPaymentsChange,
  customerBalance,
  supplierBalance,
  currency = "",
  billingPaymentUi = false,
  narration,
  onNarrationChange,
  bankId = null,
  onBankIdChange,
  loadKey,
}: Props) {
  const config = paymentData[type] ?? paymentData.billing!;
  const [paymentLedgerModes, setPaymentLedgerModes] = useState<string[]>([]);
  const [banks, setBanks] = useState<BankOption[]>([]);
  const [banksLoaded, setBanksLoaded] = useState(false);
  const [bankChooserOpen, setBankChooserOpen] = useState(false);
  const [switchingBankId, setSwitchingBankId] = useState<number | null>(null);
  const [bankSwitchError, setBankSwitchError] = useState("");

  // multiple mode on whenever split payments already exist
  const [multipleMode, setMultipleMode] = useState(payments.length > 1);
  // A loaded document's payments arrive after mount (async fetch), so the
  // initial value above can be stale: re-derive once per load.
  useEffect(() => {
    if (loadKey === undefined) return;
    setMultipleMode(payments.length > 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadKey]);
  useEffect(() => { if (payments.length > 1) setMultipleMode(true); }, [payments.length]);
  const [paymentModeOpen, setPaymentModeOpen] = useState(false);
  const [previewPayments, setPreviewPayments] = useState<PaymentEntry[] | null>(null);
  const [showNarration, setShowNarration] = useState(false);
  const displayedPayments = billingPaymentUi && paymentModeOpen && previewPayments !== null
    ? previewPayments : payments;

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [attachedFiles, setAttachedFiles] = useState<File[]>([]);
  const [showAttachments, setShowAttachments] = useState(false);
  // Payment Mode is CASH / CREDIT / BANK — fixed, from paymentData.ts.
  // paymentLedgerModes adds any OTHER ledger an admin flagged "List in
  // Payment Mode" (e.g. a UPI or Card ledger) — those are legitimately
  // distinct modes. Bank display names ("HDFC Bank", "State Bank of
  // India") are deliberately NOT mixed in here: a Bank is an account BANK
  // resolves to, not a mode of its own. See resolvedBank/eligibleBanks
  // below for how BANK picks which account.
  const eligibleBanks = useMemo(
    () => banks.filter((bank) => bank.payment_eligible),
    [banks],
  );
  const hasBanks = eligibleBanks.length > 0;
  const paymentModes = useMemo(() => {
    if (type === "sales_return") return ["CREDIT_NOTE"];
    const baseMethods =
      banksLoaded && !hasBanks
        ? config.methods.filter((m) => !bankPaymentModeKeys.has(normalizePaymentMode(m)))
        : config.methods;
    return activePaymentModes(Array.from(new Set([...baseMethods, ...paymentLedgerModes])));
  }, [config.methods, paymentLedgerModes, type, banksLoaded, hasBanks]);
  // Deterministic default when no bank has been explicitly chosen for
  // this document/split: this admin's Primary Bank among ELIGIBLE banks,
  // or the sole eligible bank if there's exactly one. Mirrors
  // services/accounting/rules/_shared.py::bank_ledger()'s own no-bank_id
  // resolution so the UI default and the backend default never disagree.
  const defaultEligibleBank = useMemo(() => {
    const primary = eligibleBanks.find((bank) => bank.is_primary);
    if (primary) return primary;
    return eligibleBanks.length === 1 ? eligibleBanks[0] : undefined;
  }, [eligibleBanks]);
  const isBankPaymentMode = (mode: string) =>
    bankPaymentModeKeys.has(normalizePaymentMode(mode));

  const loadPaymentLedgers = () =>
    getPaymentModeLedgers()
      .then(setPaymentLedgerModes)
      .catch(() => setPaymentLedgerModes([]));

  const loadBanks = () =>
    getBanks()
      .then((res) => setBanks(getResponseList<BankOption>(res)))
      .catch(() => setBanks([]))
      .finally(() => setBanksLoaded(true));

  useEffect(() => {
    loadPaymentLedgers();
    loadBanks();
  }, []);

  const getBankId = (bank: BankOption) => bank.id ?? bank.bank_id;

  // The bank actually in effect for THIS document right now: whatever was
  // explicitly chosen (bankId), else the deterministic default above.
  const resolvedBank = useMemo(
    () => banks.find((bank) => getBankId(bank) === bankId) ?? defaultEligibleBank,
    [banks, bankId, defaultEligibleBank],
  );

  // "Use" a bank for THIS purchase only — no backend call, does not touch
  // the company's permanent Primary Bank. Distinct from "Make Primary"
  // below, which is a real (permanent, backend) change. Conflating the two
  // used to mean picking any bank for one purchase silently reassigned
  // the company's Primary Bank everywhere else.
  const handleUseForThisDocument = (bank: BankOption) => {
    const selectedBankId = getBankId(bank);
    if (!selectedBankId) return;
    onPaymentMethodChange("BANK");
    onBankIdChange?.(selectedBankId);
    setBankChooserOpen(false);
  };

  const handleSavePrimaryBank = async (bank: BankOption) => {
    const selectedBankId = getBankId(bank);
    if (!selectedBankId || !bank.name) return;

    setSwitchingBankId(selectedBankId);
    setBankSwitchError("");

    try {
      await updateBank(selectedBankId, { is_primary: true });
      await Promise.all([loadBanks(), loadPaymentLedgers()]);
      onPaymentMethodChange("BANK");
      onBankIdChange?.(selectedBankId);
      setBankChooserOpen(false);
    } catch {
      setBankSwitchError("Could not save primary bank. Please try again.");
    } finally {
      setSwitchingBankId(null);
    }
  };

  // Picking "BANK" straight from the dropdown (no trip through the
  // chooser modal) still needs a bankId to post correctly — default it to
  // defaultEligibleBank (this admin's Primary among ELIGIBLE banks, or the
  // sole eligible bank) so it works out of the box; "Change" remains how
  // you pick a different one for this document only.
  useEffect(() => {
    if (banksLoaded && !hasBanks && isBankPaymentMode(paymentMethod) && paymentModes.length > 0) {
      onPaymentMethodChange(paymentModes[0]);
    }
    if (!onBankIdChange) return;
    if (!isBankPaymentMode(paymentMethod)) {
      if (bankId != null) onBankIdChange(null);
      return;
    }
    if (bankId == null && defaultEligibleBank) {
      onBankIdChange(getBankId(defaultEligibleBank) ?? null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paymentMethod, defaultEligibleBank, banksLoaded, hasBanks]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files ?? []);
    const totalSize = selected.reduce((sum, f) => sum + f.size, 0);
    if (totalSize > 2 * 1024 * 1024) {
      alert("Total upload size should be 2MB or less");
      e.target.value = "";
      return;
    }
    setAttachedFiles(selected);
    e.target.value = "";
  };

  const removeFile = (index: number) => {
    setAttachedFiles((prev) => {
      const next = prev.filter((_, i) => i !== index);
      if (!next.length) setShowAttachments(false);
      return next;
    });
  };

  const formatFileSize = (size: number) => {
    if (size < 1024 * 1024) return `${(size / 1024).toFixed(2)}kb`;
    return `${(size / (1024 * 1024)).toFixed(2)}mb`;
  };

  const toggleMultipleMode = () => {
    const next = !multipleMode;
    setMultipleMode(next);
    // leaving multiple mode clears split payments, back to single method total
    if (!next) onPaymentsChange([]);
  };

  return (
    <div className="space-y-4">
      {/* ===================================== */}
      {/* PAYMENT METHOD */}
      {/* ===================================== */}

      {config.showPaymentMethod && type !== "sales_return" && (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-gray-700">
            Payment Method
          </h3>

          {/* TOP ACTIONS */}

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1">
              {/* MULTIPLE MODE */}

              {config.showMultipleMode && (
                <button
                  onClick={toggleMultipleMode}
                  className={`
                  flex items-center gap-1
                  px-4 py-1.5 rounded-lg
                  text-white font-semibold text-sm
                  transition-all

                  ${multipleMode
                      ? "bg-red-500 hover:bg-red-600 "
                      : "bg-green-500 hover:bg-green-600 mr-1"
                    }
                `}
                >
                  <div className="w-4 h-4 bg-white rounded flex items-center justify-center">
                    <Plus
                      size={13}
                      className={
                        multipleMode ? "text-red-600" : "text-green-600"
                      }
                    />
                  </div>
                  Multiple Mode {multipleMode ? "OFF" : "ON"}
                </button>
              )}

              {/* ADD BUTTON */}

              {config.showMultipleMode && multipleMode && (
                <button
                  onClick={() => {
                    if (billingPaymentUi) setPreviewPayments(payments);
                    setPaymentModeOpen(true);
                  }}
                  className="
                    flex items-center gap-2
                    px-5 h-9 rounded-lg
                    bg-blue-600 hover:bg-blue-700
                    text-white font-semibold text-sm
                    transition-all
                  "
                >
                  <div className="w-5 h-5 bg-white rounded flex items-center justify-center">
                    <Plus size={14} className="text-blue-600" />
                  </div>
                  Add
                </button>
              )}
            </div>

            {/* SINGLE PAYMENT */}

            {!multipleMode && (
              <div className="w-56">
                <PaymentModeSelect
                  value={paymentMethod}
                  onChange={onPaymentMethodChange}
                  modes={paymentModes}
                  className="w-full"
                />
              </div>
            )}

            {/* SELECTED BANK — sits beside the dropdown, not underneath it;
                compact width based on content, not stretched. */}

            {!multipleMode && isBankPaymentMode(paymentMethod) && (
              <div className="flex w-fit items-center gap-1.5 rounded-md bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-[#1f2d5a]">
                <span className="truncate">
                  {resolvedBank?.name ?? "No eligible bank"}
                </span>
                {hasBanks && (
                  <button
                    type="button"
                    onClick={() => {
                      setBankSwitchError("");
                      setBankChooserOpen(true);
                    }}
                    className="inline-flex h-6 shrink-0 items-center gap-1 rounded-md bg-blue-50 px-2 text-[11px] font-semibold text-[#0b74c4] transition hover:bg-blue-100"
                    title="Use a different bank for this document"
                    aria-label="Change bank"
                  >
                    <Building2 size={11} />
                    Change
                  </button>
                )}
              </div>
            )}

            {!multipleMode && paymentMethod.trim().toUpperCase() === "CREDIT" && (
              <div className="w-fit rounded-md bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-[#1f2d5a]" role="status">
                <span className={type === "purchase" && supplierBalance
                  ? customerLedgerBalanceTone(supplierBalance)
                  : customerBalance ? customerLedgerBalanceTone(customerBalance) : "text-slate-600"}>
                  {type === "purchase"
                    ? supplierBalance && supplierBalance.customerId
                      ? formatCustomerLedgerBalance(supplierBalance, currency)
                      : "Select supplier"
                    : customerBalance ? formatCustomerLedgerBalance(customerBalance, currency)
                      : type === "purchase_return" ? "" : "Select customer"}
                </span>
                {!billingPaymentUi && type !== "purchase" && type !== "purchase_return" && <span className="ml-2 text-slate-500">New unpaid CREDIT</span>}
              </div>
            )}
          </div>
        </div>
      )}

      {multipleMode && displayedPayments.length > 0 && (
        <div className={billingPaymentUi
          ? "flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-slate-900"
          : "flex flex-wrap items-center gap-2 text-xs text-[#1f2d5a]"} aria-label="Payment breakdown">
          {displayedPayments.map((payment) => (
            <span key={payment.id} className={billingPaymentUi ? undefined : "rounded-md bg-white px-2 py-1 shadow-sm"}>
              {billingPaymentUi
                ? payment.mode.toUpperCase()
                : type === "purchase" ? payment.mode.toUpperCase()
                : payment.mode.toUpperCase() === "CREDIT"
                  ? payment.uses_existing_ledger_credit ? "Existing ledger Cr" : "Unpaid CREDIT"
                  : payment.mode.toUpperCase()} {currency ? `${currency} ` : ""}{formatMoney(Number(payment.amount))}
            </span>
          ))}
        </div>
      )}

      {/* ===================================== */}
      {/* ATTACHMENT */}
      {/* ===================================== */}

      {config.showAttachment && (
        <div className="space-y-2">
          <h3 className="text-xs text-[#1f2d5a]">
            {ATTACHMENT_HEADINGS[type] ?? "Attach File(s) to Invoice"}
          </h3>

          <div className="flex items-center gap-3">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              className="hidden"
              onChange={handleFileChange}
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex h-9 min-w-40 items-center justify-center gap-2 rounded-lg border border-[#0b74c4] bg-white px-4 text-sm font-semibold text-[#0b74c4] hover:bg-blue-50 transition-colors"
            >
              <Upload size={15} />
              Upload Files
            </button>

            <button
              type="button"
              onClick={() => setShowAttachments((o) => attachedFiles.length ? !o : false)}
              className="flex h-9 items-center gap-2 rounded-lg bg-[#0146AD] px-4 text-sm font-semibold text-white"
            >
              <Paperclip size={15} />
              {attachedFiles.length}
            </button>
          </div>

          <p className="text-[11px] text-slate-400">
            You can upload multiple files with a total size limit of 2MB.
          </p>

          {showAttachments && attachedFiles.length > 0 && (
            <div className="mt-1 w-full max-w-sm rounded-lg border border-slate-200 bg-white shadow-md">
              {attachedFiles.map((file, i) => (
                <div key={`${file.name}-${i}`} className="flex items-center gap-3 px-4 py-3">
                  <ImageIcon size={20} className="shrink-0 text-[#102c57]" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-[#102c57]">{file.name}</p>
                    <p className="text-xs text-slate-400">File size: {formatFileSize(file.size)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeFile(i)}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-red-600 hover:bg-red-50"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ===================================== */}
      {/* NARRATION */}
      {/* ===================================== */}

      {config.showNarration && (
        <div className="space-y-1">
          <button
            onClick={() => setShowNarration(true)}
            className="
              bg-[#0146AD]
              text-white text-sm
              px-3 py-1.5
              rounded-lg
            "
          >
            {narration ? "Edit Narration" : "+ Narration"}
          </button>
        </div>
      )}

      {/* ===================================== */}
      {/* PAYMENT MODAL */}
      {/* ===================================== */}

      <PaymentModeModal
        open={paymentModeOpen}
        onClose={() => { setPreviewPayments(null); setPaymentModeOpen(false); }}
        onDone={(splits) => {
          onPaymentsChange(splits);
          setPreviewPayments(null);
          setPaymentModeOpen(false);
        }}
        onPaymentsPreview={billingPaymentUi ? setPreviewPayments : undefined}
        saleTotal={saleTotal}
        paymentModes={paymentModes}
        initialPayments={payments}
        eligibleBanks={eligibleBanks}
        defaultBankId={defaultEligibleBank ? getBankId(defaultEligibleBank) : null}
        customerBalance={type === "purchase" ? supplierBalance : customerBalance}
        partyLabel={type === "purchase" ? "supplier" : "customer"}
        currency={currency}
        billingPaymentUi={billingPaymentUi}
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
                  "Use" applies to this document only. "Make Primary"
                  permanently changes the company's default bank.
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

              {eligibleBanks.length === 0 && (
                <div className="mb-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700">
                  No bank is enabled for payment mode yet. Enable "List in
                  Payment Mode" on a bank's ledger to use it here.
                </div>
              )}
              <div className="space-y-2">
                {eligibleBanks.map((bank) => {
                  const bankId = getBankId(bank);
                  const isPrimary = Boolean(bank.is_primary);
                  const isSwitching = switchingBankId === bankId;
                  const isSelectedForDoc = getBankId(bank) === (resolvedBank ? getBankId(resolvedBank) : undefined);

                  return (
                    <div
                      key={bankId ?? bank.name}
                      className={`group flex w-full items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-left ${
                        isSelectedForDoc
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
                        {isSelectedForDoc ? (
                          <span className="rounded-md bg-[#0146AD] px-2.5 py-1 text-xs font-semibold text-white">
                            Selected
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleUseForThisDocument(bank)}
                            className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-[#102c57] transition hover:bg-slate-100"
                            title="Use this bank for this document only"
                          >
                            Use
                          </button>
                        )}
                        {!isPrimary && (
                          <button
                            type="button"
                            disabled={!bankId || isSwitching}
                            onClick={() => handleSavePrimaryBank(bank)}
                            className="rounded-md bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"
                            title="Make this bank the company's permanent Primary Bank"
                          >
                            {isSwitching ? "Saving..." : "Make Primary"}
                          </button>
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

      {/* ===================================== */}
      {/* NARRATION MODAL */}
      {/* ===================================== */}

      <NarrationModal
        open={showNarration}
        onClose={() => setShowNarration(false)}
        initialValue={narration}
        onSave={onNarrationChange}
        onDone={onNarrationChange}
      />
    </div>
  );
}
