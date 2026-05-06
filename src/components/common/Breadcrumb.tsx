import { useNavigate, useLocation } from "react-router-dom";
import type { PageType } from "../../types/pageTypes";

export default function Breadcrumb({
  type,
  label,
  parent,   // ✅ NEW
}: {
  type: PageType;
  label?: string;
  parent?: { label: string; path?: string }; // ✅ NEW
}) {

  const navigate = useNavigate();
  const location = useLocation();

  // 🔹 Detect module from URL
  const module =
    location.pathname.includes("/inventory")
      ? "Inventory"
      : location.pathname.includes("/creation")
        ? "Creation"
        : location.pathname.includes("/report")
          ? "Reports"
          : "Billing";

  // 🔹 Page Name Mapping
  const pageName =
    type === "billing"
      ? "Billing"
      : type === "transaction_history"
        ? "Transaction History"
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
                                ? "Item "
                                : type === "stock"
                                  ? "Stock"
                                  : type === "purchase_history"
                                    ? "Purchase History"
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
                                                                            : "Billing";

  return (
    <div className="flex items-center gap-2 text-sm text-gray-500">

      {/* BACK */}
      <span
        onClick={() => navigate(-1)}
        className="cursor-pointer flex items-center gap-1"
      >
        ← Back
      </span>

      <span>/</span>

      {/* MODULE */}
      <span>{module}</span>

      {/* ✅ PARENT (NEW) */}
      {parent && (
        <>
          <span>›</span>
          <span
            className={`${parent.path ? "cursor-pointer text-gray-600" : ""
              }`}
            onClick={() => parent.path && navigate(parent.path)}
          >
            {parent.label}
          </span>
        </>
      )}

      <span>›</span>

      {/* PAGE */}
      <span className="text-[#0146AD] font-medium">
        {label || pageName}
      </span>

    </div>
  );
}