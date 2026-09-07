import { useLocation, useNavigate } from "react-router-dom";
import { useLanguage } from "../../i18n";
import type { PageType } from "../../types/pageTypes";

const pageNames: Partial<Record<PageType, string>> = {
  billing: "Billing",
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
  bank_reconciliation: "Bank Reconciliation",
  petty_cash: "Petty Cash",
  combo_builder: "Combo Builder",
  customer: "Customer",
  supplier: "Supplier",
  employee: "Employee",
  bank: "Bank",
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
  vehicle: "Vehicle",
  stockLocation: "Stock Location",
  counter: "Counter",
  department: "Department",
  purchase_return_report: "Purchase Return Report",
  sales_report: "Sales Report",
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
  user: "User",
  floor: "Floor",
  section: "Section",
  table: "Table",
  chair: "Chair",
  "order-type": "Order Type",
  kitchen: "Kitchen",
  "preparation-message": "Preparation Message",
  user_activity_report: "User Activity Report",
  audit_report: "Audit Report",
  branch_report: "Branch Report",
  cheque_register_report: "Cheque Register",
  pdc_report: "PDC Report",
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
  if (pathname.includes("/inventory")) return "Inventory";
  if (pathname.includes("/accounting")) return "Accounting";
  if (pathname.includes("/creation")) return "Creation";
  if (pathname.includes("/ledger")) return "Billing";
  if (pathname.includes("/billing")) return "Billing";
  if (pathname.includes("/report")) return "Reports";
  if (pathname.includes("/settings")) return "Settings";
  if (pathname.includes("/SettingsPage")) return "";
  if (pathname.includes("/admins")) return "";
  if (pathname.includes("/companies")) return "";
  if (pathname.includes("/SA_report")) return "";
  if (pathname.includes("/Super_Admin")) return "";
  if (pathname.includes("/A_plans")) return "";
  if (pathname.includes("/A_report")) return "";
  return "Billing";
};

export default function Breadcrumb({
  type,
  label,
  parent,
}: {
  type: PageType;
  label?: string;
  parent?: { label: string; path?: string };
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
          <span>{t(module)}</span>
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
