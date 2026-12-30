import { useLocation, useNavigate } from "react-router-dom";
import { useLanguage } from "../../i18n";
import type { PageType } from "../../types/pageTypes";

const pageNames: Partial<Record<PageType, string>> = {
  // Page-name label only — getModuleName() below still returns "Billing"
  // for every /billing/* route, so the breadcrumb reads
  // "Back / Billing > Sales" for this page: the parent module stays
  // Billing, only the current-page segment is renamed.
  billing: "Sales",
  service_invoice: "Service Invoice",
  transaction_history: "Transaction History",
  transaction_report: "Transaction Report",
  sales_return: "Sales Return",
  quotation: "Quotation",
  sales_order: "Sales Order",
  delivery_note: "Delivery Note",
  proforma_invoice: "Proforma Invoice",
  ledger_fund: "Ledger Fund",
  credit_note: "Credit Note",
  purchase: "Purchase",
  purchase_return: "Purchase Return",
  purchase_order: "Purchase Order",
  debit_note: "Debit Note",
  add_product: "Item",
  stock: "Stock",
  purchase_report: "Purchase Report",
  payment: "Payment",
  receipt: "Receipt",
  journal: "Journal",
  contra: "Contra",
  bank_reconciliation: "Bank Reconciliation",
  petty_cash: "Petty Cash",
  laundry: "Laundry",
  laundry_masters: "Laundry Masters",
  laundry_settings: "Laundry Settings",
  laundry_reports: "Laundry Reports",
  voucher_register: "Voucher Register",
  combo_builder: "Combo Builder",
  customer: "Customer",
  supplier: "Supplier",
  employee: "Employee",
  bank: "Bank",
  payment_mode: "Payment Modes",
  unit: "Unit",
  barcode_series: "Barcode Series",
  category: "Category",
  ledger: "Ledger",
  tax_model: "Tax Model",
  tax: "Tax",
  tax_component: "Tax Components",
  offer_campaign: "Offer Campaigns",
  offer_campaign_product: "Offer Campaign Products",
  account_group: "Account Group",
  branch: "Branch",
  warehouse: "Warehouse",
  vehicle: "Vehicle",
  stockLocation: "Stock Location",
  counter: "Counter",
  department: "Department",
  purchase_return_report: "Purchase Return Report",
  sales_report: "Sales Report",
  offers_report: "Offers Report",
  service_report: "Service Report",
  sales_return_report: "Sales Return Report",
  stock_report: "Stock Report",
  opening_stock_report: "Opening Stock Report",
  stock_adjustment_report: "Stock Adjustments",
  stock_adjustment_create: "Stock Adjustment",
  stock_adjustment_type: "Stock Adjustment Type",
  item_expiry_report: "Item Expiry Report",
  tax_report: "Tax Report",
  tax_summary_report: "Tax Summary",
  output_tax_report: "Output Tax Report",
  input_tax_report: "Input Tax Report",
  ledger_report: "Ledger Report",
  day_book: "Day Book",
  cash_book: "Cash Book",
  bank_book: "Bank Book",
  user: "User",
  floor: "Floor",
  section: "Section",
  table: "Table",
  "order-type": "Order Type",
  "charge-type": "Charge Types",
  kitchen: "Kitchen",
  "preparation-message": "Preparation Message",
  user_activity_report: "User Activity Report",
  user_wise_report: "User-wise Report",
  counter_shift_report: "Counter & Shift Report",
  audit_report: "Audit Report",
  branch_report: "Branch Report",
  cheque_register_report: "Cheque Register",
  pdc_report: "PDC Report",
  payment_report: "Payment Report",
  receipt_report: "Receipt Report",
  journal_report: "Journal Report",
  contra_report: "Contra Report",
  credit_note_report: "Credit Note Report",
  debit_note_report: "Debit Note Report",
  admin: "Admins",
  SA_company: "Admins",
  SA_report: "Admins Reports",
  Super_Admin: "Super Admin",
  A_report: "Administrator Reports",
  A_plan: "Plans",
  settings: "Settings",
  Admin_Requests: "Admins Requests",
  kot: "KOT",
};

const getModuleName = (pathname: string) => {
  if (pathname === "/billing/credit-note" || pathname === "/inventory/debit-note") return "Accounting";
  if (pathname.startsWith("/inventory/add-product")) return "Inventory";
  if (pathname.startsWith("/inventory")) return "Purchase";
  if (pathname.startsWith("/accounting")) return "Accounting";
  if (pathname.startsWith("/creation")) return "Inventory";
  if (pathname.startsWith("/billing")) return "Sales";
  if (pathname.startsWith("/report/")) return "Reports";
  if (pathname.startsWith("/settings")) return "Settings";

  // Super Admin / Administrator dashboards are root-level pages -- no
  // middle module segment, just "Back / <Page>". Matched against the
  // ACTUAL routes registered in AppRoutes.tsx (the previous checks here
  // -- "/admins", "/SA_report", "/Super_Admin", "/A_plans", "/SettingsPage"
  // -- were leftovers from a Billing-module template and never matched
  // the real paths, so every one of these pages fell through to the
  // "Billing" default below).
  if (pathname.startsWith("/companies")) return "";
  if (pathname.startsWith("/platform-audit")) return "";
  if (pathname.startsWith("/reports")) return "";
  if (pathname.startsWith("/A_reports")) return "";
  if (pathname.startsWith("/A_plans")) return "";
  if (pathname.startsWith("/superAdmin")) return "";
  if (pathname.startsWith("/adminRequests")) return "";
  if (pathname.startsWith("/SA_SettingsPage")) return "";
  if (pathname.startsWith("/A_SettingsPage")) return "";

  // Unknown route: no parent module instead of silently mislabeling it
  // "Billing" -- that blind default was the actual source of the bug.
  return "";
};

export default function Breadcrumb({
  type,
  label,
  parent,
  modulePath,
}: {
  type: PageType;
  label?: string;
  parent?: { label: string; path?: string };
  modulePath?: string;
}) {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();

  const module = getModuleName(location.pathname);
  const pageName = pageNames[type] ?? "Billing";

  return (
    <div className="flex items-center gap-2 text-sm text-gray-500">
      <span
        onClick={() => navigate(-1)}
        className="flex cursor-pointer items-center gap-1"
      >
        {t("Back")}
      </span>

      {module && (
        <>
          <span>/</span>
          <span
            className={modulePath ? "cursor-pointer text-gray-600" : ""}
            onClick={() => modulePath && navigate(modulePath)}
          >
            {t(module)}
          </span>
        </>
      )}

      {parent && (
        <>
          <span>&gt;</span>
          <span
            className={`${parent.path ? "cursor-pointer text-gray-600" : ""}`}
            onClick={() => parent.path && navigate(parent.path)}
          >
            {t(parent.label)}
          </span>
        </>
      )}

      <span>&gt;</span>

      <span className="font-medium text-[#0146AD]">
        {t(label || pageName)}
      </span>
    </div>
  );
}
