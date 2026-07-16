import { useNavigate, useLocation } from "react-router-dom";
import type { PageType } from "../../types/pageTypes";

export default function Breadcrumb({
  type,
  label,
  parent,
}: {
  type: PageType;
  label?: string;
  parent?: { label: string; path?: string };
}) {
  const navigate = useNavigate();
  const location = useLocation();

  const module = location.pathname.includes("/inventory")
    ? "Inventory"
    : location.pathname.includes("/accounting")
      ? "Accounting"
      : location.pathname.includes("/creation")
        ? "Creation"
        : location.pathname.includes("/ledger")
          ? "Billing"
          : location.pathname.includes("/billing")
            ? "Billing"
            : location.pathname.includes("/report")
              ? "Reports"
              : location.pathname.includes("/admins")
                ? ""
                : location.pathname.includes("/companies")
                  ? ""
                  : location.pathname.includes("/SA_report")
                    ? ""
                    : location.pathname.includes("/Super_Admin")
                      ? ""
                      : location.pathname.includes("/A_plans")
                        ? ""
                        : location.pathname.includes("/A_report")
                          ? ""
                          : location.pathname.includes("/SettingsPage")
                            ? ""
                            : location.pathname.includes("/settings")
                              ? "Settings"
                              : "Billing";

  const pageName =
    type === "billing"
      ? "Billing"
      : type === "transaction_history"
        ? "Transaction Report"
        : type === "transaction_report"
          ? "Transaction Report"
        : type === "sales_return"
          ? "Sales Return"
          : type === "quotation"
            ? "Quotation"
            : type === "sales_order"
              ? "Sales Order"
              : type === "delivery_note"
                ? "Delivery Note"
                : type === "proforma_invoice"
                  ? "Proforma Invoice"
                  : type === "ledger_fund"
                    ? "Ledger Fund"
                    : type === "credit_note"
                      ? "Credit Note"
                      : type === "purchase"
                        ? "Purchase"
                        : type === "purchase_return"
                          ? "Purchase Return"
                          : type === "purchase_order"
                            ? "Purchase Order"
                            : type === "debit_note"
                              ? "Debit Note"
                              : type === "add_product"
                                ? "Item"
                                : type === "stock"
                                  ? "Stock"
                                  : type === "purchase_report"
                                    ? "Purchase Report"
                                    : type === "payment"
                                      ? "Payment"
                                      : type === "receipt"
                                        ? "Receipt"
                                        : type === "customer"
                                          ? "Customer"
                                          : type === "supplier"
                                            ? "Supplier"
                                            : type === "employee"
                                              ? "Employee"
                                              : type === "bank"
                                                ? "Bank"
                                                : type === "unit"
                                                  ? "Unit"
                                                  : type === "category"
                                                    ? "Category"
                                                    : type === "ledger"
                                                      ? "Ledger"
                                                      : type === "account_group"
                                                        ? "Account Group"
                                                        : type === "branch"
                                                          ? "Branch"
                                                          : type === "vehicle"
                                                            ? "Vehicle"
                                                            : type === "warehouse"
                                                              ? "Warehouse"
                                                              : type === "counter"
                                                                ? "Counter"
                                                                : type === "department"
                                                                  ? "Department"
                                                                  : type === "purchase_report"
                                                                    ? "Purchase Report"
                                                                    : type === "purchase_return_report"
                                                                      ? "Purchase Return Report"
                                                                      : type === "sales_report"
                                                                        ? "Sales Report"
                                                                        : type === "sales_return_report"
                                                                          ? "Sales Return Report"
                                                                          : type === "stock_report"
                                                                            ? "Stock Report"
                                                                            : type === "tax_report"
                                                                              ? "Tax Report"
                                                                              : type === "ledger_report"
                                                                                ? "Ledger Report"
                                                                                : type === "user"
                                                                                  ? "User"
                                                                                  : type === "user_activity_report"
                                                                                    ? "User Activity Report"
                                                                                    : type === "audit_report"
                                                                                      ? "Audit Report"
                                                                                      : type === "branch_report"
                                                                                        ? "Branch Report"
                                                                                        : type === "admin"
                                                                                          ? "Admins"
                                                                                          : type === "SA_company"
                                                                                            ? "Companies"
                                                                                            : type === "SA_report"
                                                                                              ? "Super User Reports"
                                                                                              : type === "Super_Admin"
                                                                                                ? "Super Admin"
                                                                                                : type === "A_report"
                                                                                                  ? "Administrator Reports"
                                                                                                  : type === "A_plan"
                                                                                                    ? "Plans"
                                                                                                    : type === "settings"
                                                                                                      ? "Settings"
                                                                                                      : type === "Admin_Requests"
                                                                                                        ? "Admins Requests"
                                                                                                        : type === "kot"
                                                                                                          ? "KOT"
                                                                                                          : "Billing";

  return (
    <div className="flex items-center gap-2 text-sm text-gray-500">
      <span
        onClick={() => navigate(-1)}
        className="flex cursor-pointer items-center gap-1"
      >
        ← Back
      </span>

      {module && (
        <>
          <span>/</span>
          <span>{module}</span>
        </>
      )}

      {parent && (
        <>
          <span>›</span>
          <span
            className={`${parent.path ? "cursor-pointer text-gray-600" : ""}`}
            onClick={() => parent.path && navigate(parent.path)}
          >
            {parent.label}
          </span>
        </>
      )}

      <span>›</span>

      <span className="font-medium text-[#0146AD]">{label || pageName}</span>
    </div>
  );
}
