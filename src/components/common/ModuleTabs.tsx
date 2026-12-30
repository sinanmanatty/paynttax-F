// components/common/ModuleTabs.tsx
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { useAuthStore } from "../../store/authStore";
import { hasPermission } from "../../utils/permissionAliases";
import { inventorySubmenuItems, purchaseSubmenuItems } from "../../config/sidebar";
import { LAUNDRY_ORDER_VIEW, laundrySidebarConfig } from "../../config/laundrySidebar";
import CountBadge from "./CountBadge";
import { usePriceApprovalStore } from "../../store/priceApprovalStore";

type ModuleTab = {
  name: string;
  path: string;
  permission: string;
  anyPermission?: string[];
  requiresCategory?: string[];
  allowedRoles?: string[];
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
  { name: "Returned Goods", path: "/billing/returned-goods", permission: "SALES_RETURN" },
  {
    name: "Transaction Report",
    path: "/billing/transaction-report",
    permission: "TRANSACTION_HISTORY",
  },
  { name: "Ledger Fund", path: "/billing/ledger", permission: "LEDGER_FUND" },
];

const inventoryTabs: ModuleTab[] = purchaseSubmenuItems.map((item) => ({
  name: item.name,
  path: item.path,
  permission: item.permission ?? "INVENTORY",
  anyPermission: item.anyPermission,
  requiresCategory: item.requiresCategory,
}));

// Shared single source of ordering for Creation pages (Customer/Supplier first per AG-UX-02)
const creationTabs: ModuleTab[] = inventorySubmenuItems.map((item) => ({
  name: item.name,
  path: item.path,
  permission: item.permission ?? "CREATION",
  requiresCategory: item.requiresCategory,
}));

// Accounting module header tabs per AG-UX-02 preferred order
const laundryTabs: ModuleTab[] = [
  { name: "New Order", path: "/laundry/new", permission: "LAUNDRY_ORDER", requiresCategory: ["LAUNDRY"] },
  { name: "Orders", path: "/laundry/new?view=orders", permission: "LAUNDRY_ORDER", anyPermission: LAUNDRY_ORDER_VIEW, requiresCategory: ["LAUNDRY"] },
];

const laundryMastersTabs: ModuleTab[] = [
  { name: "Garments", path: "/laundry/masters/garments", permission: "LAUNDRY_MASTERS", requiresCategory: ["LAUNDRY"] },
  { name: "Services", path: "/laundry/masters/services", permission: "LAUNDRY_MASTERS", requiresCategory: ["LAUNDRY"] },
  { name: "Price List", path: "/laundry/masters/price-list", permission: "LAUNDRY_MASTERS", requiresCategory: ["LAUNDRY"] },
  { name: "Add-ons", path: "/laundry/masters/addons", permission: "LAUNDRY_MASTERS", requiresCategory: ["LAUNDRY"] },
  { name: "Offers", path: "/laundry/offers", permission: "LAUNDRY_MASTERS", requiresCategory: ["LAUNDRY"] },
];

const accountingTabs: ModuleTab[] = [
  { name: "Payment", path: "/accounting/payment", permission: "PAYMENT" },
  { name: "Receipt", path: "/accounting/receipt", permission: "RECEIPT" },
  { name: "Journal", path: "/accounting/journal", permission: "JOURNAL" },
  { name: "Contra", path: "/accounting/contra", permission: "JOURNAL" },
  { name: "Credit Note", path: "/billing/credit-note", permission: "CREDIT_NOTE" },
  { name: "Debit Note", path: "/inventory/debit-note", permission: "DEBIT_NOTE" },
  { name: "Petty Cash", path: "/accounting/petty-cash", permission: "PETTY_CASH" },
  {
    name: "Bank Reconciliation",
    path: "/accounting/bank-reconciliation",
    permission: "BANK_RECONCILIATION",
    allowedRoles: ["admin"],
  },
];

const kotTabs: ModuleTab[] = [
  { name: "Order Type", path: "/kot-masters/order-type", permission: "KOT_MASTERS" },
  { name: "Charge Types", path: "/kot-masters/charges", permission: "KOT_MASTERS" },
  { name: "Kitchen Master", path: "/kot-masters/kitchens", permission: "KOT_MASTERS" },
  { name: "Kitchen Printers", path: "/kot-masters/printers", permission: "KOT_MASTERS" },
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
  { name: "Branch Items", path: "/kot-masters/branch-items", permission: "ITEM" },
];

// Last horizontal scroll offset per tab set; survives page (re)mounts.
const savedTabScroll: Partial<Record<string, number>> = {};

export default function ModuleTabs({
  type = "billing",
}: {
  type?: "billing" | "inventory" | "creation" | "kot" | "accounting" | "laundry" | "laundryMasters";
}) {
  const location = useLocation();
  const permissions = useAuthStore((state) => state.permissions);
  const businessCategory = useAuthStore((state) => state.businessCategory);
  const role = useAuthStore((state) => state.role);
  const pendingPrices = usePriceApprovalStore((state) => state.pending);

  const containerRef = useRef<HTMLDivElement>(null);
  const activeTabRef = useRef<HTMLAnchorElement>(null);
  // Scroll arrows: only shown when the strip overflows, each disabled at its edge.
  const [overflow, setOverflow] = useState({ left: false, right: false, scrollable: false });
  const updateOverflow = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    const next = { scrollable: max > 1, left: el.scrollLeft > 1, right: el.scrollLeft < max - 1 };
    setOverflow((prev) =>
      prev.scrollable === next.scrollable && prev.left === next.left && prev.right === next.right ? prev : next,
    );
  }, []);
  const scrollByPage = (direction: -1 | 1) => {
    const el = containerRef.current;
    if (!el) return;
    const left = direction * Math.max(160, Math.round(el.clientWidth * 0.6));
    if (typeof el.scrollBy === "function") el.scrollBy({ left, behavior: "smooth" });
    else el.scrollLeft += left;
  };

  const tabs =
    type === "inventory"
      ? inventoryTabs
      : type === "kot"
        ? kotTabs
        : type === "creation"
          ? creationTabs
          : type === "accounting"
            ? accountingTabs
            : type === "laundry"
              ? laundryTabs
              : type === "laundryMasters"
                ? laundryMastersTabs
                : billingTabs;

  // LAUNDRY companies: the Creation / Accounting tab row lists only the pages of the laundry sidebar's
  // own Creation / Accounting group (not the modules Laundry does not have). Other categories unchanged.
  const laundryGroup = businessCategory === "LAUNDRY" && (type === "creation" || type === "accounting")
    ? (laundrySidebarConfig[role || "admin"] ?? laundrySidebarConfig.admin)
      .find((item) => item.name === (type === "creation" ? "Creation" : "Accounting"))
    : undefined;
  const sourceTabs: ModuleTab[] = businessCategory === "LAUNDRY" && (type === "creation" || type === "accounting")
    ? (laundryGroup?.children ?? []).map((child) => ({ name: child.name, path: child.path, permission: child.permission ?? "" }))
    : tabs;

  const filteredTabs = sourceTabs.filter((tab) => {
    if (
      tab.requiresCategory &&
      !tab.requiresCategory.includes(businessCategory || "")
    ) {
      return false;
    }
    if (tab.allowedRoles && (!role || !tab.allowedRoles.includes(role))) {
      return false;
    }
    return permissions?.includes("ALL") || hasPermission(permissions, tab.permission) ||
      !!tab.anyPermission?.some((p) => hasPermission(permissions, p));
  });

  const isTabActive = (tabPath: string): boolean => {
    if (location.pathname === tabPath) return true;
    if (tabPath === "/creation/tax-tax-models" && location.pathname.startsWith("/creation/tax")) return true;
    if (tabPath === "/creation/offers-combos" && (location.pathname.startsWith("/creation/offers") || location.pathname.startsWith("/creation/combo"))) return true;
    if (tabPath === "/creation/warehouse" && location.pathname === "/creation/warehouse") return true;
    if (tabPath === "/creation/units-categories" && (location.pathname === "/creation/unit" || location.pathname === "/creation/category")) return true;
    if (tabPath === "/inventory/add-product" && location.pathname.startsWith("/inventory/add-product")) return true;
    return false;
  };

  // Each page mounts its own ModuleTabs, so the strip would restart at
  // scrollLeft 0 and then re-centre the active tab, making the visible
  // starting tab differ per page. Restore the last scroll position for this
  // tab set first, and only nudge the minimum distance if the active tab is
  // still outside the viewport.
  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const setScroll = (left: number) => {
      if (typeof container.scrollTo === "function") {
        container.scrollTo({ left, behavior: "instant" as ScrollBehavior });
      } else {
        container.scrollLeft = left;
      }
    };

    const saved = savedTabScroll[type];
    if (saved !== undefined) setScroll(saved);

    const activeTab = activeTabRef.current;
    if (activeTab) {
      const tabLeft = activeTab.offsetLeft;
      const tabRight = tabLeft + activeTab.clientWidth;
      const viewLeft = container.scrollLeft;
      const viewRight = viewLeft + container.clientWidth;
      if (tabLeft < viewLeft) {
        setScroll(Math.max(0, tabLeft - 16));
      } else if (tabRight > viewRight) {
        setScroll(tabRight - container.clientWidth + 16);
      }
    }
    savedTabScroll[type] = container.scrollLeft;
    updateOverflow();
  }, [location.pathname, type, updateOverflow]);

  useEffect(() => {
    updateOverflow();
    window.addEventListener("resize", updateOverflow);
    return () => window.removeEventListener("resize", updateOverflow);
  }, [updateOverflow, filteredTabs.length]);

  if (!filteredTabs.length) return null;

  const arrowClass =
    "flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-gray-300 bg-white text-[#0146AD] hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <div className="flex items-center gap-2 border-b border-gray-300">
      {overflow.scrollable && (
        <button
          type="button"
          aria-label="Scroll tabs left"
          onClick={() => scrollByPage(-1)}
          disabled={!overflow.left}
          className={`${arrowClass} mb-1`}
        >
          <ChevronLeft size={16} />
        </button>
      )}
      <div
        ref={containerRef}
        className="min-w-0 flex-1 overflow-x-auto"
        role="tablist"
        onScroll={(e) => {
          savedTabScroll[type] = e.currentTarget.scrollLeft;
          updateOverflow();
        }}
      >
        <div className="flex w-max min-w-full gap-6 whitespace-nowrap text-sm">
          {filteredTabs.map((tab, i) => {
            const isActive = isTabActive(tab.path);

            return (
              <Link
                key={i}
                ref={isActive ? activeTabRef : undefined}
                to={tab.path}
                className={`pb-2 cursor-pointer transition-colors ${
                  isActive
                    ? "border-b-2 border-[#0146AD] text-[#0146AD] font-semibold"
                    : "text-gray-500 hover:text-gray-700"
                }`}
              >
                {tab.name}
                {tab.path === "/inventory/units-pricing" && (
                  <CountBadge count={pendingPrices} className="ms-1 inline-flex align-middle" />
                )}
              </Link>
            );
          })}
        </div>
      </div>
      {overflow.scrollable && (
        <button
          type="button"
          aria-label="Scroll tabs right"
          onClick={() => scrollByPage(1)}
          disabled={!overflow.right}
          className={`${arrowClass} mb-1`}
        >
          <ChevronRight size={16} />
        </button>
      )}
    </div>
  );
}
