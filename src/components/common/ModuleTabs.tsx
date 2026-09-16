// components/common/ModuleTabs.tsx
import { useAuthStore } from "../../store/authStore";
import { hasPermission } from "../../utils/permissionAliases";
import { Link, useLocation } from "react-router-dom";

const billingTabs = [
  { name: "Billing", path: "/billing", permission: "BILLING" },
  {
    name: "Service Invoice",
    path: "/billing/service",
    permission: "SERVICE_INVOICE",
  },
  {
    name: "Transaction Report",
    path: "/billing/transaction-report",
    permission: "TRANSACTION_HISTORY",
  },
  { name: "Sales Return", path: "/billing/return", permission: "SALES_RETURN" },
  { name: "Quotation", path: "/billing/quotation", permission: "QUOTATION" },
  { name: "Sales Order", path: "/billing/order", permission: "SALES_ORDER" },
  {
    name: "Delivery Note",
    path: "/billing/delivery",
    permission: "DELIVERY_NOTE",
  },
  {
    name: "Proforma Invoice",
    path: "/billing/proforma",
    permission: "PROFORMA_INVOICE",
  },
  { name: "Ledger Fund", path: "/billing/ledger", permission: "LEDGER_FUND" },
];

const inventoryTabs = [
  { name: "Item", path: "/inventory/add-product", permission: "ITEM" },
  { name: "Stock", path: "/inventory/stock", permission: "STOCK" },
  { name: "Inventory Units", path: "/inventory/units", permission: "STOCK" },
  {
    name: "Stock Adjustment",
    path: "/inventory/stock-adjustment",
    permission: "STOCK_ADJUSTMENT",
  },
  { name: "Purchase", path: "/inventory/purchase", permission: "PURCHASE" },
  {
    name: "Purchase Return",
    path: "/inventory/purchase-return",
    permission: "PURCHASE_RETURN",
  },
  {
    name: "Purchase Order",
    path: "/inventory/purchase-order",
    permission: "PURCHASE_ORDER",
  },
  {
    name: "Purchase Report",
    path: "/inventory/purchase-report",
    permission: "PURCHASE_REPORT",
  },
];

const kotTabs = [
  { name: "Order Type", path: "/kot-masters/order-type", permission: "KOT_MASTERS" },
  { name: "Kitchen Master", path: "/kot-masters/kitchens", permission: "KOT_MASTERS" },
  { name: "Floor Master", path: "/kot-masters/floors", permission: "KOT_MASTERS" },
  { name: "Section Master", path: "/kot-masters/sections", permission: "KOT_MASTERS" },
  { name: "Table Master", path: "/kot-masters/tables", permission: "KOT_MASTERS" },
  { name: "Chair Master", path: "/kot-masters/chairs", permission: "KOT_MASTERS" },
  {
    name: "Preparation Message",
    path: "/kot-masters/preparation-message",
    permission: "KOT_MASTERS",
  },
];

export default function ModuleTabs({
  type = "billing",
}: {
  type?: "billing" | "inventory" | "creation" | "kot";
}) {
  const location = useLocation();
  const permissions = useAuthStore((state) => state.permissions);

  const tabs =
    type === "inventory" ? inventoryTabs : type === "kot" ? kotTabs : billingTabs;

  const filteredTabs = permissions?.includes("ALL")
    ? tabs
    : tabs.filter(
        (tab) => hasPermission(permissions, tab.permission),
      );

  return (
    <div className="flex gap-6 border-b border-gray-300 text-sm">
      {filteredTabs.map((tab, i) => {
        const isActive = location.pathname === tab.path;

        return (
          <Link
            key={i}
            to={tab.path}
            className={`pb-2 cursor-pointer ${
              isActive
                ? "border-b-2 border-[#0146AD] text-[#0146AD]"
                : "text-gray-500"
            }`}
          >
            {tab.name}
          </Link>
        );
      })}
    </div>
  );
}
