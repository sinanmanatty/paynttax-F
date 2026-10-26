// components/common/ModuleTabs.tsx
import { useAuthStore } from "../../store/authStore";
import { hasPermission } from "../../utils/permissionAliases";
import { Link, useLocation } from "react-router-dom";

type ModuleTab = {
  name: string;
  path: string;
  permission: string;
  requiresCategory?: string[];
};

// Visible label/order only — every `path`/`permission` below is untouched,
// so no route or access-control behavior changes. "Billing" here (path
// "/billing") is the Sales Invoice creation page; the sidebar module it
// lives under stays named "Billing" (Sidebar.tsx / config/sidebar.ts are
// not touched by this rename), only this in-page tab now reads "Sales".
const billingTabs: ModuleTab[] = [
  { name: "Sales", path: "/billing", permission: "BILLING" },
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
  {
    name: "Service Invoice",
    path: "/billing/service",
    permission: "SERVICE_INVOICE",
  },
  { name: "Sales Return", path: "/billing/return", permission: "SALES_RETURN" },
  {
    name: "Transaction Report",
    path: "/billing/transaction-report",
    permission: "TRANSACTION_HISTORY",
  },
  { name: "Ledger Fund", path: "/billing/ledger", permission: "LEDGER_FUND" },
];

const inventoryTabs: ModuleTab[] = [
  { name: "Item", path: "/inventory/add-product", permission: "ITEM" },
  { name: "Stock", path: "/inventory/stock", permission: "STOCK" },
  { name: "Inventory Units", path: "/inventory/units", permission: "STOCK", requiresCategory: ["HYPERMARKET"] },
  {
    name: "Serialized Transfers",
    path: "/inventory/unit-transfers",
    permission: "STOCK",
    requiresCategory: ["HYPERMARKET"],
  },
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

const creationTabs: ModuleTab[] = [
  { name: "Customer", path: "/creation/customer", permission: "CUSTOMER" },
  { name: "Supplier", path: "/creation/supplier", permission: "SUPPLIER" },
  {
    name: "Units & Categories",
    path: "/creation/units-categories",
    permission: "UNITS_CATEGORIES",
  },
  {
    name: "Barcode Series",
    path: "/creation/barcode-series",
    permission: "BARCODE_SERIES",
  },
  {
    name: "Offers & Combos",
    path: "/creation/offers-combos",
    permission: "OFFERS_COMBOS",
  },
  { name: "Ledger", path: "/creation/ledger", permission: "LEDGER" },
  {
    name: "Tax & Tax Models",
    path: "/creation/tax-tax-models",
    permission: "TAX_MASTER",
  },
  { name: "Bank", path: "/creation/bank", permission: "BANK" },
  { name: "Branch", path: "/creation/branch", permission: "BRANCH" },
  { name: "Users", path: "/creation/users", permission: "USERS" },
  { name: "Employee", path: "/creation/employee", permission: "EMPLOYEE" },
  { name: "Vehicle", path: "/creation/vehicle", permission: "VEHICLE" },
  {
    name: "Stock Location",
    path: "/creation/stock-location",
    permission: "STOCK_LOCATION",
  },
  {
    name: "Stock Adjustment Type",
    path: "/creation/stock-adjustment-type",
    permission: "STOCK_ADJUSTMENT_TYPE",
  },
  { name: "Counter", path: "/creation/counter", permission: "COUNTRIES" },
  {
    name: "Departments",
    path: "/creation/departments",
    permission: "DEPARTMENTS",
  },
  {
    name: "Account Groups",
    path: "/creation/account-groups",
    permission: "ACCOUNT_GROUPS",
  },
];

const kotTabs: ModuleTab[] = [
  { name: "Order Type", path: "/kot-masters/order-type", permission: "KOT_MASTERS" },
  { name: "Kitchen Master", path: "/kot-masters/kitchens", permission: "KOT_MASTERS" },
  { name: "Floor Master", path: "/kot-masters/floors", permission: "KOT_MASTERS" },
  { name: "Section Master", path: "/kot-masters/sections", permission: "KOT_MASTERS" },
  { name: "Table Master", path: "/kot-masters/tables", permission: "KOT_MASTERS" },
  {
    name: "Preparation Message",
    path: "/kot-masters/preparation-message",
    permission: "KOT_MASTERS",
  },
  {
    name: "Restaurant Menu",
    path: "/kot-masters/menu",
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
  const businessCategory = useAuthStore((state) => state.businessCategory);

  const tabs =
    type === "inventory"
      ? inventoryTabs
      : type === "kot"
        ? kotTabs
        : type === "creation"
          ? creationTabs
          : billingTabs;

  const filteredTabs = tabs.filter((tab) => {
    if (
      tab.requiresCategory &&
      !tab.requiresCategory.includes(businessCategory || "")
    ) {
      return false;
    }
    return permissions?.includes("ALL") || hasPermission(permissions, tab.permission);
  });

  const isTabActive = (tabPath: string): boolean => {
    if (location.pathname === tabPath) return true;
    if (tabPath === "/creation/tax-tax-models" && location.pathname.startsWith("/creation/tax")) return true;
    if (tabPath === "/creation/offers-combos" && (location.pathname.startsWith("/creation/offers") || location.pathname.startsWith("/creation/combo"))) return true;
    return false;
  };

  return (
    <div className="overflow-x-auto border-b border-gray-300">
      <div className="flex w-max min-w-full gap-6 whitespace-nowrap text-sm">
        {filteredTabs.map((tab, i) => {
          const isActive = isTabActive(tab.path);

          return (
            <Link
              key={i}
              to={tab.path}
              className={`pb-2 cursor-pointer transition-colors ${
                isActive
                  ? "border-b-2 border-[#0146AD] text-[#0146AD] font-semibold"
                  : "text-gray-500 hover:text-gray-700"
              }`}
            >
              {tab.name}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
