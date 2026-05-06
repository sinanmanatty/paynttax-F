// components/common/ModuleTabs.tsx

import { useLocation, useNavigate } from "react-router-dom";

const billingTabs = [
  { name: "Billing", path: "/user/billing" },
  { name: "Transaction History", path: "/user/billing/history" },
  { name: "Sales Return", path: "/user/billing/return" },
  { name: "Quotation", path: "/user/billing/quotation" },
  { name: "Sales Order", path: "/user/billing/order" },
  { name: "Delivery Note", path: "/user/billing/delivery" },
  { name: "Proforma Invoice", path: "/user/billing/proforma" },
  { name: "Ledger Fund", path: "/user/billing/ledger" },
  { name: "Credit Note", path: "/user/billing/credit-note" },
];

const inventoryTabs = [
  { name: "Item", path: "/user/inventory/add-product" },
  { name: "Stock", path: "/user/inventory/stock" },
  { name: "Purchase", path: "/user/inventory/purchase" },
  { name: "Purchase Return", path: "/user/inventory/purchase-return" },
  { name: "Purchase Order", path: "/user/inventory/purchase-order" },
  { name: "Purchase History", path: "/user/inventory/purchase-history" },
  { name: "Debit Note", path: "/user/inventory/debit-note" },
];

export default function ModuleTabs({ type = "billing" }: { type?: "billing" | "inventory" | "creation" }) {
  const location = useLocation();
  const navigate = useNavigate();

  const tabs = type === "inventory" ? inventoryTabs : billingTabs;

  return (
    <div className="flex gap-6 border-b border-gray-300 text-sm">
      {tabs.map((tab, i) => {
        const isActive =
          tab.path === "/user/billing"
            ? location.pathname === "/user/billing"   // ✅ exact match only
            : location.pathname.startsWith(tab.path); // ✅ nested match
        return (
          <div
            key={i}
            onClick={() => navigate(tab.path)}
            className={`pb-2 cursor-pointer ${isActive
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