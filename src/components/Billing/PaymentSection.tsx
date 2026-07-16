// components/billing/PaymentSection.tsx

import { useRef, useState } from "react";

import { ImageIcon, Paperclip, Plus, Trash2, Upload } from "lucide-react";

import type { PageType } from "../../types/pageTypes";

import { paymentData } from "../../data/Billing/paymentData";

import { PaymentModeModal, type PaymentEntry } from "../payment/MultiplePaymentModal";
import { PaymentModeSelect } from "../Accounting/VoucherControls";

import { NarrationModal } from "../POS/NarrationModal";

interface Props {
  type?: PageType;
  saleTotal?: number;
  paymentMethod?: string;
  onPaymentMethodChange?: (method: string) => void;
  payments?: PaymentEntry[];
  onPaymentsChange?: (payments: PaymentEntry[]) => void;
  narration?: string;
  onNarrationChange?: (value: string) => void;
}

export default function PaymentSection({
  type = "billing",
  saleTotal = 0,
  paymentMethod: paymentMethodProp,
  onPaymentMethodChange,
  payments: paymentsProp,
  onPaymentsChange,
  narration: narrationProp,
  onNarrationChange,
}: Props) {
  const config = paymentData[type] || paymentData.billing;

  const [multipleMode, setMultipleMode] = useState(false);
  const [paymentModeOpen, setPaymentModeOpen] = useState(false);

  // Controlled or internal payment method
  const [internalMethod, setInternalMethod] = useState(() => config.methods[0] ?? "CASH");
  const selectedMethod = paymentMethodProp !== undefined ? paymentMethodProp : internalMethod;
  const setSelectedMethod = (m: string) => {
    setInternalMethod(m);
    onPaymentMethodChange?.(m);
  };

  // Controlled or internal payments list
  const [internalPayments, setInternalPayments] = useState<PaymentEntry[]>([]);
  const payments = paymentsProp !== undefined ? paymentsProp : internalPayments;
  const setPayments = (p: PaymentEntry[]) => {
    setInternalPayments(p);
    onPaymentsChange?.(p);
  };

  const [showNarration, setShowNarration] = useState(false);

  // Controlled or internal narration
  const [internalNarration, setInternalNarration] = useState("");
  const narration = narrationProp !== undefined ? narrationProp : internalNarration;
  const setNarration = (v: string) => {
    setInternalNarration(v);
    onNarrationChange?.(v);
  };

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [attachedFiles, setAttachedFiles] = useState<File[]>([]);
  const [showAttachments, setShowAttachments] = useState(false);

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
                  onClick={() => setMultipleMode(!multipleMode)}
                  className={`
                  flex items-center gap-1
                  px-4 py-1.5 rounded-lg
                  text-white font-semibold text-sm
                  transition-all

                  ${
                    multipleMode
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
              <div className="w-40">
                <PaymentModeSelect
                  value={selectedMethod}
                  onChange={setSelectedMethod}
                  modes={config.methods}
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
              className="flex h-9 items-center gap-2 rounded-lg bg-[#0b74c4] px-4 text-sm font-semibold text-white"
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
            + Narration
          </button>
        </div>
      )}

      {/* ===================================== */}
      {/* PAYMENT MODAL */}
      {/* ===================================== */}

      <PaymentModeModal
        open={paymentModeOpen}
        onClose={() => setPaymentModeOpen(false)}
        onDone={(p) => { setPayments(p); setPaymentModeOpen(false); }}
        saleTotal={saleTotal}
        paymentModes={config.methods}
        initialPayments={payments}
      />

      {/* ===================================== */}
      {/* NARRATION MODAL */}
      {/* ===================================== */}

      <NarrationModal
        open={showNarration}
        onClose={() => setShowNarration(false)}
        initialValue={narration}
        onSave={(value) => setNarration(value)}
        onDone={(value) => setNarration(value)}
      />
    </div>
  );
}
