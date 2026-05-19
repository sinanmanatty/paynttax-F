// components/billing/PaymentSection.tsx

import { useState } from "react";

import { Plus } from "lucide-react";

import type { PageType } from "../../types/pageTypes";

import { paymentData } from "../../data/Billing/paymentData";

import { PaymentModeModal } from "../payment/MultiplePaymentModal";

import { NarrationModal } from "../POS/NarrationModal";

interface Props {
  type?: PageType;
}

export default function PaymentSection({
  type = "billing",
}: Props) {

  const config =
    paymentData[type] || paymentData.billing;

  const [multipleMode, setMultipleMode] =
    useState(false);

  const [paymentModeOpen, setPaymentModeOpen] =
    useState(false);

  const [showNarration, setShowNarration] =
    useState(false);

  const [narration, setNarration] =
    useState("");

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
                  onClick={() =>
                    setMultipleMode(!multipleMode)
                  }
                  className={`
                  flex items-center gap-1
                  px-4 py-1.5 rounded-lg
                  text-white font-semibold text-sm
                  transition-all

                  ${multipleMode
                      ? "bg-red-500 hover:bg-red-600 "
                      : "bg-green-500 hover:bg-green-600 mr-1"}
                `}
                >

                  <div className="w-4 h-4 bg-white rounded flex items-center justify-center">

                    <Plus
                      size={13}
                      className={
                        multipleMode
                          ? "text-red-600"
                          : "text-green-600"
                      }
                    />

                  </div>

                  Multiple Mode {multipleMode ? "OFF" : "ON"}

                </button>

              )}

              {/* ADD BUTTON */}

              {config.showMultipleMode && multipleMode && (
                <button
                  onClick={() =>
                    setPaymentModeOpen(true)
                  }
                  className="
                    flex items-center gap-2
                    px-5 h-9 rounded-lg
                    bg-blue-600 hover:bg-blue-700
                    text-white font-semibold text-sm
                    transition-all
                  "
                >

                  <div className="w-5 h-5 bg-white rounded flex items-center justify-center">

                    <Plus
                      size={14}
                      className="text-blue-600"
                    />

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

                    <option key={method}>
                      {method}
                    </option>

                  ))}

                </select>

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

          <h3 className="text-xs text-[#1f2d5a]">

            Attach File(s) to Invoice

          </h3>

          <div className="flex gap-1 w-[30%]">

            {/* UPLOAD */}

            <label
              htmlFor="invoice-file"
              className="
                flex-1 h-8  px-2
                border border-[#0b74c4]
                rounded-lg bg-white
                flex items-center justify-center gap-2
                text-[#0b74c4]
                font-semibold text-sm
                cursor-pointer
                hover:bg-blue-50
                transition-all
              "
            >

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

              0

            </button>

          </div>

        </div>

      )}

      {/* ===================================== */}
      {/* NARRATION */}
      {/* ===================================== */}

      {config.showNarration && (

        <div className="space-y-1">

          <button
            onClick={() =>
              setShowNarration(true)
            }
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
        onClose={() =>
          setPaymentModeOpen(false)
        }
        onDone={() =>
          setPaymentModeOpen(false)
        }
        saleTotal={110}
        paymentModes={config.methods}
      />

      {/* ===================================== */}
      {/* NARRATION MODAL */}
      {/* ===================================== */}

      <NarrationModal
        open={showNarration}
        onClose={() =>
          setShowNarration(false)
        }
        initialValue={narration}
        onSave={(value) =>
          setNarration(value)
        }
        onDone={(value) =>
          setNarration(value)
        }
      />

    </div>

  );
}