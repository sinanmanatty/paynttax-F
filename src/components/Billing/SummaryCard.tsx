// components/Billing/SummaryCard.tsx

import { useState } from "react";

import type { PageType } from "../../types/pageTypes";

import { summaryData } from "../../data/Billing/summaryData";

import SummaryButtons from "./SummaryButtons";

import { DiscountModal } from "../POS/DiscountModal";

import { AdditionalChargeModal } from "../POS/AdditionalChargeModal";

import { CirclePlus } from "lucide-react";

interface SummaryProps {
  type?: PageType;
}

export default function SummaryCard({
  type = "billing",
}: SummaryProps) {

  const data = summaryData[type];

  const [showDiscount, setShowDiscount] =
    useState(false);

  const [showAdjustment, setShowAdjustment] =
    useState(false);

  if (!data) return null;

  return (

    <div className="bg-white rounded-xl overflow-hidden border border-gray-300">

      {/* ================================= */}
      {/* ROWS */}
      {/* ================================= */}

      <div>

        {data.rows.map((row, index) => (

          <div
            key={index}
            className="
              grid grid-cols-2
              border-b border-gray-200
              min-h-[40px]
            "
          >

            {/* LEFT */}

            <div className="bg-[#eef3f8] px-5 flex items-center">

              {/* TAX */}

              {row.type === "tax" ? (

                <div className="flex items-center gap-4 w-full">

                  <button
                    className="
                      bg-[#0070c9]
                      text-white
                      px-2 py-0.5
                      rounded-lg
                      font-semibold
                    "
                  >
                    Tax Exc
                  </button>

                  <span className="text-[#1b2b52] text-[15px]">
                    Tax
                  </span>

                </div>

              ) : row.type === "adjustment" ? (

                /* ADJUSTMENT */

                <button
                  onClick={() =>
                    setShowAdjustment(true)
                  }
                  className="
                    flex items-center gap-3
                    text-[#1b2b52]
                    text-[15px]
                  "
                >

                  <CirclePlus
                    size={22}
                    strokeWidth={1.7}
                  />

                  Adjustment Entry

                </button>

              ) : row.type === "discount" ? (

                /* DISCOUNT */

                <button
                  onClick={() =>
                    setShowDiscount(true)
                  }
                  className="
                    flex items-center gap-4 w-full
                  "
                >

                  <div
                    className="
                      bg-[#0070c9]
                      text-white
                      rounded-lg
                      w-[36px]
                      h-7
                      flex items-center justify-center
                      text-lg
                    "
                  >
                    +
                  </div>

                  <span className="text-[#1b2b52] text-[15px]">

                    Discount: 0.00 %

                  </span>

                </button>

              ) : row.type === "grandTotal" ? (

                <span className="text-[17px] font-bold text-[#1b2b52]">

                  {row.label}

                </span>

              ) : (

                <span className="text-[#1b2b52] text-[16px]">

                  {row.label}

                </span>

              )}

            </div>

            {/* RIGHT */}

            <div className="px-5 flex items-center justify-end">

              {row.type === "tax" ? (

                <select
                  className="
                    w-full border-none
                    focus:outline-none
                    text-gray-400
                    bg-transparent
                  "
                >

                  <option> </option>

                </select>

              ) : row.type === "grandTotal" ? (

                <span className="text-[16px] font-bold text-[#1b2b52]">

                  {row.value}

                </span>

              ) : (

                <span
                  className={`
                    text-[15px]
                    ${row.className || "text-[#1b2b52]"}
                  `}
                >

                  {row.value}

                </span>

              )}

            </div>

          </div>

        ))}

      </div>

      {/* ================================= */}
      {/* BUTTONS */}
      {/* ================================= */}

      <div className="p-2">

        <SummaryButtons
          buttons={data.buttons}
        />

      </div>

      {/* ================================= */}
      {/* DISCOUNT MODAL */}
      {/* ================================= */}

      <DiscountModal
        open={showDiscount}
        onClose={() =>
          setShowDiscount(false)
        }
        onDone={() =>
          setShowDiscount(false)
        }
        subTotal={0}
      />

      {/* ================================= */}
      {/* ADDITIONAL CHARGE MODAL */}
      {/* ================================= */}

      <AdditionalChargeModal
        open={showAdjustment}
        onClose={() =>
          setShowAdjustment(false)
        }
        onDone={() =>
          setShowAdjustment(false)
        }
      />

    </div>

  );
}