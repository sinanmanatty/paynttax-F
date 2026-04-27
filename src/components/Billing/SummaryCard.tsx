import type { PageType } from "../../types/pageTypes";

interface SummaryProps {
  type?: PageType;
}

export default function SummaryCard({
  type = "billing",
}: SummaryProps) {

  const isDebitNote = type === "debit_note";

  return (
    <div className="bg-white rounded-xl p-4 shadow-sm h-full flex flex-col justify-between">

      {/* ================= TOP SECTION ================= */}
      {!isDebitNote && (
        <div className="space-y-2 text-sm">
          <div className="space-y-2 text-sm">

            {/* BILLING */}
            {type === "billing" && (
              <>
                <div className="flex justify-between">
                  <span>Grand Total w/o Disc</span>
                  <span>450.00 AED</span>
                </div>

                <div className="flex justify-between">
                  <span>VAT Total (5%)</span>
                  <span>2.14 AED</span>
                </div>

                <div className="flex justify-between text-red-500">
                  <span>Total Discount</span>
                  <span>-0.00 AED</span>
                </div>
              </>
            )}

            {/* SALES RETURN */}
            {type === "sales_return" && (
              <>
                <div className="flex justify-between">
                  <span>Return Amount</span>
                  <span>14,000.00 AED</span>
                </div>

                <div className="flex justify-between">
                  <span>VAT Adjustment</span>
                  <span>700.00 AED</span>
                </div>

                <div className="flex justify-between text-red-500">
                  <span>Deduction</span>
                  <span>-0.00 AED</span>
                </div>
              </>
            )}

            {/* QUOTATION */}
            {type === "quotation" && (
              <>
                <div className="flex justify-between">
                  <span>Grand Total w/o Disc</span>
                  <span>6,412.50 AED</span>
                </div>

                <div className="flex justify-between">
                  <span>VAT Total (5%)</span>
                  <span>2.14 AED</span>
                </div>

                <div className="flex justify-between text-red-500">
                  <span>Total Discount</span>
                  <span>-0.00 AED</span>
                </div>
              </>
            )}

            {/* SALES ORDER ✅ */}
            {type === "sales_order" && (
              <>
                <div className="flex justify-between">
                  <span>Grand Total w/o Disc</span>
                  <span>2,362.50 AED</span>
                </div>

                <div className="flex justify-between">
                  <span>VAT Total (5%)</span>
                  <span>112.50 AED</span>
                </div>

                <div className="flex justify-between text-red-500">
                  <span>Total Discount</span>
                  <span>-0.00 AED</span>
                </div>
              </>
            )}

            {type === "delivery_note" && (
              <>
                <div className="flex justify-between">
                  <span>Grand Total w/o Disc</span>
                  <span>2362.50 AED</span>
                </div>

                <div className="flex justify-between">
                  <span>VAT Total (5%)</span>
                  <span>2.14 AED</span>
                </div>

                <div className="flex justify-between text-red-500">
                  <span>Total Discount</span>
                  <span>-0.00 AED</span>
                </div>
              </>
            )}

            {type === "proforma_invoice" && (
              <>
                <div className="flex justify-between">
                  <span>Grand Total w/o Disc</span>
                  <span>2,362.50 AED</span>
                </div>

                <div className="flex justify-between">
                  <span>VAT Total (5%)</span>
                  <span>112.50 AED</span>
                </div>

                <div className="flex justify-between text-red-500">
                  <span>Total Discount</span>
                  <span>-0.00 AED</span>
                </div>
              </>
            )}

            {type === "credit_note" && (
              <>
                <div className="flex justify-between">
                  <span>Total Discount (%)</span>
                  <span>2%</span>
                </div>

                <div className="flex justify-between">
                  <span>Grand Total</span>
                  <span className="text-blue-600">$2,480.00</span>
                </div>

                <div className="flex justify-between">
                  <span>Grand Total without Discount</span>
                  <span>$2,530.00</span>
                </div>
              </>
            )}

            {type === "purchase" && (
              <>
                <div className="flex justify-between">
                  <span>VAT Total (3%)</span>
                  <span>3,960.00 AED</span>
                </div>
              </>
            )}

            {type === "purchase_return" && (
              <>
                <div className="flex justify-between">
                  <span>Total VAT (15%)</span>
                  <span>25,357.50</span>
                </div>
              </>
            )}

            {type === "purchase_order" && (
              <>
                <div className="flex justify-between">
                  <span>VAT Total (3%)</span>
                  <span>3,960.00 AED</span>
                </div>
              </>
            )}

            <hr className="border-gray-300" />

            {/* ================= GRAND TOTAL ================= */}
            {!isDebitNote && (
              <div className="flex justify-between text-lg font-bold">
                <span>
                  {type === "sales_return" ? "Total Refund" : "Grand Total"}
                </span>

                <span className="text-blue-700">
                  {type === "billing" && "450.00 AED"}
                  {type === "sales_return" && "14,700.00 AED"}
                  {type === "quotation" && "6,412.50 AED"}
                  {type === "sales_order" && "2,362.50 AED"}
                  {type === "purchase" && "135,960 AED"}
                  {type === "purchase_return" && "171,120.00 AED"}
                  {type === "purchase_order" && "135,960 AED"}
                </span>
              </div>
            )}

          </div>
        </div>
      )}


      {/* ================= BUTTONS ================= */}
      <div className="flex gap-2 mt-4">

        {/* BILLING */}
        {type === "billing" && (
          <>
            <button className="btn-orange w-full">Save to Draft</button>
            <button className="bg-[#0146AD] text-white rounded-lg w-full">
              Submit
            </button>
          </>
        )}

        {/* SALES RETURN */}
        {type === "sales_return" && (
          <button className="bg-[#0146AD] text-white rounded-lg w-full">
            Submit
          </button>
        )}

        {/* QUOTATION */}
        {type === "quotation" && (
          <>
            <button className="btn-orange w-full">Save to Draft</button>
            <button className="bg-[#0146AD] text-white rounded-lg w-full">
              Submit
            </button>
          </>
        )}

        {/* SALES ORDER ✅ */}
        {type === "sales_order" && (
          <>
            <button className="btn-orange w-full">Save to Draft</button>
            <button className="bg-[#0146AD] text-white rounded-lg w-full">
              Submit
            </button>
          </>
        )}
        {/* DELIVERY NOTE ✅ */}
        {type === "delivery_note" && (
          <>
            <button className="btn-orange w-full">Save to Draft</button>
            <button className="bg-[#0146AD] text-white rounded-lg w-full">
              Submit
            </button>
          </>
        )}
        {/* PROFORMA INVOICE ✅ */}
        {type === "proforma_invoice" && (
          <>
            <button className="btn-orange w-full">Save to Draft</button>
            <button className="bg-[#0146AD] text-white rounded-lg w-full">
              Submit
            </button>
          </>
        )}

        {/* CREDIT NOTE */}
        {type === "credit_note" && (
          <button className="bg-[#0146AD] text-white rounded-lg w-full">
            Submit
          </button>
        )}

        {type === "purchase" && (
          <>
            <button className="btn-orange w-full">Save to Draft</button>
            <button className="bg-[#0146AD] text-white rounded-lg w-full">
              Submit
            </button>
          </>
        )}

        {type === "purchase_return" && (
          <button className="bg-[#0146AD] text-white rounded-lg py-1 w-full">
            Submit
          </button>
        )}
        {type === "purchase_order" && (
          <button className="bg-[#0146AD] text-white rounded-lg py-1 w-full">
            Submit
          </button>
        )}

        {type === "debit_note" && (
          <button className="bg-[#0146AD] text-white rounded-lg py-1 w-full">
            Submit
          </button>
        )}


      </div>
    </div>
  );
}