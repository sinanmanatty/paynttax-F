// components/billing/SummaryCard.tsx

export default function SummaryCard() {
  return (
    <div className="bg-gray-50 rounded-xl p-4 shadow-sm h-full flex flex-col justify-between">

      <div className="space-y-2 text-sm">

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

        <hr />

        <div className="flex justify-between text-lg font-bold">
          <span>Grand Total</span>
          <span className="text-blue-700">450.00 AED</span>
        </div>

      </div>

      {/* BUTTONS FIXED BOTTOM */}
      <div className="flex gap-2 mt-4">
        <button className="btn-orange w-full">Save to Draft</button>
        <button className="bg-[#0146Ae] text-white rounded-lg w-full">Submit</button>
      </div>

    </div>
  );
}