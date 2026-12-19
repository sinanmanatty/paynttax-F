// Print Settings > Thermal for restaurants and cafes: the customer bill, the kitchen ticket and the delivery slip, side by side as two
// views of the one thermal printer section (like the laundry receipt and bag copy). Each has its own layouts,
// picked in its Select page and built in its Studio.
import { useState } from "react";

import DeliverySlipSettings from "./DeliverySlipSettings";
import KotPrintSettings from "./KotPrintSettings";
import RestaurantBillSettings from "./RestaurantBillSettings";

type View = "bill" | "kot" | "delivery";

const VIEWS: { value: View; label: string }[] = [
  { value: "bill", label: "Customer Bill" },
  { value: "kot", label: "Kitchen Ticket" },
  { value: "delivery", label: "Delivery Slip" },
];

export default function RestaurantThermalSettings({ search = "" }: { search?: string }) {
  const [view, setView] = useState<View>("bill");
  return (
    <div>
      <div className="inline-flex rounded-lg border border-gray-200 bg-white p-1" role="tablist" aria-label="Thermal slip">
        {VIEWS.map((v) => (
          <button key={v.value} type="button" role="tab" aria-selected={view === v.value} onClick={() => setView(v.value)}
            className={`h-9 rounded-md px-4 text-[13px] font-semibold ${view === v.value ? "bg-[#0073c8] text-white" : "text-slate-600 hover:bg-slate-50"}`}>
            {v.label}
          </button>
        ))}
      </div>
      {view === "bill" ? <RestaurantBillSettings search={search} /> : view === "kot" ? <KotPrintSettings search={search} /> : <DeliverySlipSettings search={search} />}
    </div>
  );
}
