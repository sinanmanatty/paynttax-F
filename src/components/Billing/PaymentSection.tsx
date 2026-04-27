// components/billing/PaymentSection.tsx

import type { PageType } from "../../types/pageTypes";

export default function PaymentSection({ type = "billing" }: { type?: PageType }) {

  // ================= PURCHASE =================
  if (type === "purchase") {
    return (
      <div className="space-y-4">

        {/* PAYMENT TYPE */}
        <div className="grid grid-cols-3 gap-3">
          <select className="input bg-white h-9 text-sm">
            <option>CASH</option>
            <option>BANK</option>
            <option>CARD</option>
          </select>

          <input
            className="input bg-white h-9 text-sm"
            placeholder="Amount / %"
          />

          <select className="input bg-white h-9 text-sm">
            <option>AED</option>
          </select>
        </div>

        {/* INTERNAL NOTES */}
        <textarea
          className="input w-full h-20 bg-white text-sm"
          placeholder="Add any internal remarks here..."
        />

        {/* ATTACH DOCUMENT */}
        <div className="border border-gray-300 rounded-lg p-3 flex items-center justify-between bg-white">
          <div className="text-xs text-gray-500">
            Attach Document <br />
            <span className="text-[10px]">Upload invoice or receipt (PDF, JPG)</span>
          </div>

          <button className="text-xs px-3 py-1 border rounded bg-gray-100">
            Browse
          </button>
        </div>

      </div>
    );
  }

  // ================= DEFAULT (billing etc) =================
  return (
    <div className="space-y-3">

      <div className="grid grid-cols-3 rounded-xl pt-2 gap-3">
        <select className="input bg-white h-9 text-sm">
          <option>CASH</option>
        </select>

        <input
          className="input bg-white h-9 text-sm"
          placeholder="Amount / %"
        />

        <select className="input h-9 bg-white text-sm">
          <option>AED</option>
        </select>
      </div>

      <textarea
        className="input w-full h-20 bg-white text-sm"
        placeholder="Add any internal remarks here..."
      />
    </div>
  );
}