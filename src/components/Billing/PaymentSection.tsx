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

import { PaymentModeModal } from "../payment/MultiplePaymentModal";
import { PaymentModeSelect } from "../Accounting/VoucherControls";
import { getPaymentModeLedgers } from "../../services/creations/ledgerService";
import { getBanks, updateBank } from "../../services/creations/bankService";
import { getResponseList } from "../../utils/apiResponse";

import { NarrationModal } from "../POS/NarrationModal";

interface Props {
  type?: PageType;
  saleTotal: number;
  paymentMethod: string;
  onPaymentMethodChange: (m: string) => void;
  payments: { id: number; mode: string; amount: number }[];
  onPaymentsChange: (p: { id: number; mode: string; amount: number }[]) => void;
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
}

type BankOption = {
  id?: number;
  bank_id?: number;
  name?: string;
  account_number?: string;
  account_name?: string;
  branch_name?: string;
  is_primary?: boolean;
};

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
  narration,
  onNarrationChange,
  bankId = null,
  onBankIdChange,
}: Props) {
  const config = paymentData[type] ?? paymentData.billing!;
  const [paymentLedgerModes, setPaymentLedgerModes] = useState<string[]>([]);
  const [banks, setBanks] = useState<BankOption[]>([]);
  const [bankChooserOpen, setBankChooserOpen] = useState(false);
  const [switchingBankId, setSwitchingBankId] = useState<number | null>(null);
  const [bankSwitchError, setBankSwitchError] = useState("");

  // multiple mode on whenever split payments already exist
  const [multipleMode, setMultipleMode] = useState(payments.length > 1);
  const [paymentModeOpen, setPaymentModeOpen] = useState(false);
  const [showNarration, setShowNarration] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [attachedFiles, setAttachedFiles] = useState<File[]>([]);
  const [showAttachments, setShowAttachments] = useState(false);
  const paymentModes = useMemo(() => {
    const selectedBank = banks.find((bank) => bank.name === paymentMethod);
    return Array.from(
      new Set([
        ...config.methods,
        ...paymentLedgerModes,
        ...(selectedBank?.name ? [selectedBank.name] : []),
      ]),
    );
  }, [banks, config.methods, paymentLedgerModes, paymentMethod]);
  const hasBanks = banks.length > 0;
  const bankNames = useMemo(
    () => new Set(banks.map((bank) => bank.name).filter(Boolean)),
    [banks],
  );
  const isBankPaymentMode = (mode: string) =>
    bankPaymentModeKeys.has(normalizePaymentMode(mode)) || bankNames.has(mode);

  const loadPaymentLedgers = () =>
    getPaymentModeLedgers()
      .then(setPaymentLedgerModes)
      .catch(() => setPaymentLedgerModes([]));

  const loadBanks = () =>
    getBanks()
      .then((res) => setBanks(getResponseList<BankOption>(res)))
      .catch(() => setBanks([]));

  useEffect(() => {
    loadPaymentLedgers();
    loadBanks();
  }, []);

  const getBankId = (bank: BankOption) => bank.id ?? bank.bank_id;

  // Selecting a bank here does double duty: it's this document's chosen
  // settlement bank (bankId, threaded through to the backend so
  // settlement_ledger() posts to the right linked ledger instead of
  // guessing from a name string) AND it updates the admin's global Primary
  // Bank. paymentMethod is always set to the literal "BANK" — bankId is
  // what disambiguates which bank when 2+ exist, not the mode string.
  const handleUseBank = async (bank: BankOption) => {
    await handleSavePrimaryBank(bank);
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
  // chooser modal) still needs a bankId to post correctly once 2+ banks
  // exist — default it to whichever bank is currently Primary so this
  // works out of the box; "Change" remains how you pick a different one.
  useEffect(() => {
    if (!onBankIdChange) return;
    if (!isBankPaymentMode(paymentMethod)) {
      if (bankId != null) onBankIdChange(null);
      return;
    }
    if (bankId == null) {
      const primary = banks.find((bank) => bank.is_primary);
      if (primary) onBankIdChange(getBankId(primary) ?? null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paymentMethod, banks]);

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

      {config.showPaymentMethod && (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-gray-700">
            Payment Method
          </h3>

          {/* TOP ACTIONS */}

          <div className="flex ">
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
                  onClick={() => setPaymentModeOpen(true)}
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
                  getOptionAction={(mode, close) =>
                    hasBanks && isBankPaymentMode(mode) ? (
                      <button
                        type="button"
                        onMouseDown={(event) => {
                          event.preventDefault();
                          event.stopPropagation();
                        }}
                        onClick={(event) => {
                          event.stopPropagation();
                          close();
                          setBankSwitchError("");
                          setBankChooserOpen(true);
                        }}
                        className="ml-3 inline-flex h-7 shrink-0 items-center gap-1 rounded-md bg-blue-50 px-2 text-xs font-semibold text-[#0b74c4] transition hover:bg-blue-100"
                        title="Change primary bank"
                        aria-label="Change primary bank"
                      >
                        <Building2 size={12} />
                        Change
                      </button>
                    ) : null
                  }
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================== */}
      {/* ATTACHMENT */}
      {/* ===================================== */}

      {config.showAttachment && (
        <div className="space-y-2">
          <h3 className="text-xs text-[#1f2d5a]">Attach File(s) to Invoice</h3>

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
        onClose={() => setPaymentModeOpen(false)}
        onDone={(splits) => {
          onPaymentsChange(splits);
          setPaymentModeOpen(false);
        }}
        saleTotal={saleTotal}
        paymentModes={paymentModes}
        initialPayments={payments}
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
                  const bankId = getBankId(bank);
                  const isPrimary = Boolean(bank.is_primary);
                  const isSwitching = switchingBankId === bankId;
                  const isSelected = isPrimary;

                  return (
                    <div
                      key={bankId ?? bank.name}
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
                                onClick={() => handleUseBank(bank)}
                                className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-[#102c57] transition hover:bg-slate-100"
                              >
                                Use as Primary
                              </button>

                            {!isPrimary && (
                              <button
                                type="button"
                                disabled={!bankId || isSwitching}
                                onClick={() => handleSavePrimaryBank(bank)}
                                className="rounded-md bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
                              >
                                {isSwitching ? "Saving..." : "Make Primary"}
                              </button>
                            )}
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
