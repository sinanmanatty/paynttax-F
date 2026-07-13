// components/Billing/PaymentSection.tsx
//
// ✅ v2 — the single-payment <select> now keeps a LOCAL fallback state, so it
// is selectable even on pages that haven't passed the props yet.
// ⚠️ BUT: to actually SAVE the choice to the DB, the page MUST pass
// paymentMethod / onPaymentMethodChange (see wiring snippet in the guide).

import { useEffect, useState } from "react";
import { Plus, X } from "lucide-react";

import type { PageType } from "../../types/pageTypes";
import { paymentData } from "../../data/Billing/paymentData";
import { PaymentModeModal } from "../payment/MultiplePaymentModal";
import { NarrationModal } from "../POS/NarrationModal";

// One split payment row — e.g. { mode: "CREDIT", amount: 100 }
export interface PaymentEntry {
  id: number;
  mode: string;
  amount: number;
}

interface Props {
  type?: PageType;

  /** Grand total of the document — used to show balance in multiple mode */
  saleTotal?: number;

  /** Single payment method (used when NOT in multiple mode) */
  paymentMethod?: string;
  onPaymentMethodChange?: (method: string) => void;

  /** Multiple payment splits (CASH 100 + CREDIT 100 ...) */
  payments?: PaymentEntry[];
  onPaymentsChange?: (payments: PaymentEntry[]) => void;

  /** Narration text */
  narration?: string;
  onNarrationChange?: (narration: string) => void;


}

<<<<<<< HEAD
export default function PaymentSection({
  type = "billing",
  saleTotal = 0,
  paymentMethod = "",
  onPaymentMethodChange,
  payments = [],
  onPaymentsChange,
  narration = "",
  onNarrationChange,
}: Props) {

  const config = paymentData[type] || paymentData.billing;

  // ── Single method: local fallback state ─────────────────────────────
  // If the parent passes paymentMethod, that wins. If not, the local
  // state keeps the dropdown usable (no more snapping back to CASH).
  const [localMethod, setLocalMethod] = useState(
    paymentMethod || config.methods[0] || ""
  );

  // stay in sync when the parent's value changes (e.g. reset after save)
  useEffect(() => {
    if (paymentMethod) setLocalMethod(paymentMethod);
  }, [paymentMethod]);

  const selectedMethod = paymentMethod || localMethod;

  const handleMethodChange = (m: string) => {
    setLocalMethod(m);              // keeps UI working even unwired
    onPaymentMethodChange?.(m);     // pushes to the page's formState
  };

  // ── Multiple mode ────────────────────────────────────────────────────
  const [multipleModeManual, setMultipleModeManual] = useState(false);
  const multipleMode = multipleModeManual || payments.length > 0;

  const [paymentModeOpen, setPaymentModeOpen] = useState(false);
  const [showNarration, setShowNarration] = useState(false);

  const paidTotal = payments.reduce((s, p) => s + p.amount, 0);
  const balance = saleTotal - paidTotal;

  const toggleMultiple = () => {
    if (multipleMode) {
      setMultipleModeManual(false);
      onPaymentsChange?.([]);
    } else {
      setMultipleModeManual(true);
    }
  };

  const removePayment = (id: number) =>
    onPaymentsChange?.(payments.filter((p) => p.id !== id));

  return (
    <div className="space-y-4">

      {/* ── PAYMENT METHOD ─────────────────────────────────────────── */}
      {config.showPaymentMethod && (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-gray-700">Payment Method</h3>

          <div className="flex flex-wrap items-center gap-2">

            {/* MULTIPLE MODE TOGGLE */}
            {config.showMultipleMode && (
              <button
                onClick={toggleMultiple}
                className={`flex items-center gap-1 px-4 py-1.5 rounded-lg text-white font-semibold text-sm transition-all
                  ${multipleMode
                    ? "bg-red-500 hover:bg-red-600"
                    : "bg-green-500 hover:bg-green-600"}`}
              >
                <div className="w-4 h-4 bg-white rounded flex items-center justify-center">
                  <Plus size={13} className={multipleMode ? "text-red-600" : "text-green-600"} />
                </div>
                Multiple Mode {multipleMode ? "OFF" : "ON"}
              </button>
            )}

            {/* ADD SPLIT PAYMENT */}
            {config.showMultipleMode && multipleMode && (
              <button
                onClick={() => setPaymentModeOpen(true)}
                className="flex items-center gap-2 px-5 h-9 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm transition-all"
              >
                <div className="w-5 h-5 bg-white rounded flex items-center justify-center">
                  <Plus size={14} className="text-blue-600" />
                </div>
                Add
              </button>
            )}

            {/* SINGLE PAYMENT SELECT */}
            {!multipleMode && (
              <select
                value={selectedMethod}
                onChange={(e) => handleMethodChange(e.target.value)}
                className="input bg-white h-9 px-3 border border-gray-300 rounded-lg text-sm text-gray-700 focus:outline-none focus:border-blue-500"
              >
                {config.methods.map((method) => (
                  <option key={method} value={method}>{method}</option>
                ))}
              </select>
            )}
          </div>

          {/* SPLIT PAYMENTS LIST */}
          {multipleMode && payments.length > 0 && (
            <div className="border border-gray-200 rounded-lg bg-white p-2 space-y-1 max-w-md">
              {payments.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between text-sm py-1 px-1 border-b border-gray-100 last:border-b-0"
                >
                  <span className="text-gray-700">{p.mode}</span>
                  <span className="flex items-center gap-2 font-medium">
                    {p.amount.toFixed(2)}
                    <button
                      onClick={() => removePayment(p.id)}
                      className="text-red-500 hover:text-red-700"
                      title="Remove"
                    >
                      <X size={14} />
                    </button>
                  </span>
                </div>
              ))}

              <div className="flex justify-between pt-1 text-xs font-semibold">
                <span className="text-teal-600">Paid : {paidTotal.toFixed(2)}</span>
                <span className={balance === 0 ? "text-green-600" : "text-red-500"}>
                  Balance : {balance.toFixed(2)}
                </span>
              </div>
            </div>
          )}
=======
export default function PaymentSection({ type = "billing" }: Props) {
  const config = paymentData[type] || paymentData.billing;

  const [multipleMode, setMultipleMode] = useState(false);

  const [paymentModeOpen, setPaymentModeOpen] = useState(false);

  const [showNarration, setShowNarration] = useState(false);

  const [narration, setNarration] = useState("");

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
              <div className="grid grid-cols-3 gap-3">
                <select className="input bg-white h-8  text-sm col-span-2">
                  {config.methods.map((method) => (
                    <option key={method}>{method}</option>
                  ))}
                </select>
              </div>
            )}
          </div>
>>>>>>> 2a71e50f9d92efb976bf30c9004f757807867ca2
        </div>
      )}

      {/* ── ATTACHMENT (unchanged, UI only) ────────────────────────── */}
      {config.showAttachment && (
        <div className="space-y-2">
          <h3 className="text-xs text-[#1f2d5a]">Attach File(s) to Invoice</h3>
<<<<<<< HEAD
          <div className="flex gap-1 w-[30%]">
=======

          <div className="flex gap-1 w-[30%]">
            {/* UPLOAD */}

>>>>>>> 2a71e50f9d92efb976bf30c9004f757807867ca2
            <label
              htmlFor="invoice-file"
              className="flex-1 h-8 px-2 border border-[#0b74c4] rounded-lg bg-white flex items-center justify-center gap-2 text-[#0b74c4] font-semibold text-sm cursor-pointer hover:bg-blue-50 transition-all"
            >
<<<<<<< HEAD
              <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M7 16a4 4 0 01-.88-7.903A5 5 0 0115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
              </svg>
              Upload Files
              <input id="invoice-file" type="file" multiple className="hidden" />
            </label>
            <button className="px-3 h-8 rounded-lg bg-[#0b74c4] text-white flex items-center justify-center gap-2 font-semibold text-sm">
=======
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="w-5 h-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M7 16a4 4 0 01-.88-7.903A5 5 0 0115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                />
              </svg>
              Upload Files
              <input
                id="invoice-file"
                type="file"
                multiple
                className="hidden"
              />
            </label>

            {/* FILE COUNT */}

            <button
              className="
                px-3 h-8 rounded-lg
                bg-[#0b74c4]
                text-white
                flex items-center justify-center gap-2
                font-semibold text-sm
              "
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="w-4 h-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M16.5 6.5l-7.778 7.778a3 3 0 104.243 4.243l8.485-8.485a5 5 0 00-7.071-7.071L5.893 11.45a7 7 0 109.9 9.9L19 18"
                />
              </svg>
>>>>>>> 2a71e50f9d92efb976bf30c9004f757807867ca2
              0
            </button>
          </div>
        </div>
      )}

      {/* ── NARRATION ──────────────────────────────────────────────── */}
      {config.showNarration && (
        <div className="space-y-1">
          <button
            onClick={() => setShowNarration(true)}
<<<<<<< HEAD
            className="bg-[#0146AD] text-white text-sm px-3 py-1.5 rounded-lg"
          >
            + Narration {narration ? "✓" : ""}
          </button>
          {narration && (
            <p className="text-xs text-gray-500 max-w-md truncate" title={narration}>
              {narration}
            </p>
          )}
=======
            className="
              bg-[#0146AD]
              text-white text-sm
              px-3 py-1.5
              rounded-lg
            "
          >
            + Narration
          </button>
>>>>>>> 2a71e50f9d92efb976bf30c9004f757807867ca2
        </div>
      )}

      {/* ── MODALS ─────────────────────────────────────────────────── */}
      <PaymentModeModal
        open={paymentModeOpen}
        onClose={() => setPaymentModeOpen(false)}
<<<<<<< HEAD
        onDone={(entries) => {
          onPaymentsChange?.(entries);
          setPaymentModeOpen(false);
        }}
        saleTotal={saleTotal}
        initialPayments={payments}
=======
        onDone={() => setPaymentModeOpen(false)}
        saleTotal={110}
>>>>>>> 2a71e50f9d92efb976bf30c9004f757807867ca2
        paymentModes={config.methods}
      />

      <NarrationModal
        open={showNarration}
        onClose={() => setShowNarration(false)}
        initialValue={narration}
<<<<<<< HEAD
        onSave={(value) => onNarrationChange?.(value)}
        onDone={(value) => onNarrationChange?.(value)}
=======
        onSave={(value) => setNarration(value)}
        onDone={(value) => setNarration(value)}
>>>>>>> 2a71e50f9d92efb976bf30c9004f757807867ca2
      />
    </div>
  );
}
