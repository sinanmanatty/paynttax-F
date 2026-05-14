// components/common/ModuleTabs.tsx

import { useLocation, useNavigate } from "react-router-dom";

const billingTabs = [
  { name: "Billing", path: "/billing" },
  { name: "Transaction History", path: "/billing/history" },
  { name: "Sales Return", path: "/billing/return" },
  { name: "Quotation", path: "/billing/quotation" },
  { name: "Sales Order", path: "/billing/order" },
  { name: "Delivery Note", path: "/billing/delivery" },
  { name: "Proforma Invoice", path: "/billing/proforma" },
  { name: "Ledger Fund", path: "/billing/ledger" },
  { name: "Credit Note", path: "/billing/credit-note" },
];

const inventoryTabs = [
  { name: "Item", path: "/inventory/add-product" },
  { name: "Stock", path: "/inventory/stock" },
  { name: "Purchase", path: "/inventory/purchase" },
  { name: "Purchase Return", path: "/inventory/purchase-return" },
  { name: "Purchase Order", path: "/inventory/purchase-order" },
  { name: "Purchase History", path: "/inventory/purchase-history" },
  { name: "Debit Note", path: "/inventory/debit-note" },
];

export default function ModuleTabs({ type = "billing" }: { type?: "billing" | "inventory" | "creation" }) {
  const location = useLocation();
  const navigate = useNavigate();

  const tabs = type === "inventory" ? inventoryTabs : billingTabs;

  return (
  <div className="flex gap-6 border-b border-gray-300 text-sm">
  {tabs.map((tab, i) => {
    const isActive = location.pathname === tab.path;

    return (
      <div
        key={i}
        onClick={() => navigate(tab.path)}
        className={`pb-2 cursor-pointer ${
          isActive
            ? "border-b-2 border-[#0146AD] text-[#0146AD]"
            : "text-gray-500"
        }`}
      >
        {tab.name}
      </div>
    );
  })}
</div>
  );
}