import type { PageType } from "../../types/pageTypes";
import { Users, CreditCard, UserCheck } from "lucide-react";

type CustomerSummary = {
  total_customers: number;
  active_customers: number;
  deactivated_customers?: number;
  credit_customers: number;
};

type SupplierSummary = {
  total_suppliers: number;
  active_suppliers: number;
  deactivated_suppliers?: number;
  credit_suppliers: number;
};

type EmployeeSummary = {
  total_employees: number;
};

export default function CreditSummaryCards({
  type = "credit_note",
  counts,
  summary,
  onFilterClick,
  activeFilter,
}: {
  type?: PageType;
  counts?: {
    inStock: number;
    lowStock: number;
    outStock: number;
  };
  summary?: CustomerSummary | SupplierSummary | EmployeeSummary;
  onFilterClick?: (status: string) => void;
  activeFilter?: string | null;
}) {
  // ✅ CREDIT NOTE (7 columns)
  if (type === "credit_note") {
    return (
      <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4 xl:grid-cols-7">
        <div className="card">
          <p className="text-gray-400">Customer Name</p>
          <p className="font-semibold">John Doe</p>
        </div>

        <div className="card">
          <p className="text-gray-400">Total Due</p>
          <p className="font-semibold">$5,000.00</p>
        </div>

        <div className="card">
          <p className="text-gray-400">Invoice Due</p>
          <p className="font-semibold">$2,500.00</p>
        </div>

        <div className="card">
          <p className="text-gray-400">Collected</p>
          <p className="font-semibold text-blue-600">$2,500.00</p>
        </div>

        <div className="card">
          <p className="text-gray-400">Return Amount</p>
          <p className="font-semibold text-orange-500">$0.00</p>
        </div>

        <div className="card">
          <p className="text-gray-400">Credit Note</p>
          <p className="font-semibold">$0.00</p>
        </div>

        <div className="card">
          <p className="text-gray-400">Balance Due</p>
          <p className="font-semibold">$0.00</p>
        </div>
      </div>
    );
  }

  // ✅ DEBIT NOTE (6 columns)
  if (type === "debit_note") {
    return (
      <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-3 xl:grid-cols-6">
        <div className="card">
          <p className="text-gray-400">Supplier Name</p>
          <p className="font-semibold">John Doe</p>
        </div>

        <div className="card">
          <p className="text-gray-400">Total Due</p>
          <p className="font-semibold">$5,000.00</p>
        </div>

        <div className="card">
          <p className="text-gray-400">Invoice Due</p>
          <p className="font-semibold">$2,500.00</p>
        </div>

        <div className="card">
          <p className="text-gray-400">Collected</p>
          <p className="font-semibold text-blue-600">$2,500.00</p>
        </div>

        <div className="card">
          <p className="text-gray-400">Debit Note Amount</p>
          <p className="font-semibold text-orange-500">$0.00</p>
        </div>

        <div className="card">
          <p className="text-gray-400">Balance Due</p>
          <p className="font-semibold">$0.00</p>
        </div>
      </div>
    );
  }

  if (type === "stock") {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 xl:grid-cols-5">
        {/* IN STOCK */}
        <div
          onClick={() => onFilterClick?.("IN STOCK")}
          className="cursor-pointer flex items-center gap-3 border border-gray-200 rounded-xl p-4 bg-white shadow-sm hover:bg-green-50"
        >
          <div className="w-10 h-10 flex items-center justify-center rounded-lg bg-green-100 text-green-600">
            🏬
          </div>
          <div>
            <p className="text-xs text-gray-400">IN STOCK</p>
            <p className="text-lg font-semibold">{counts?.inStock ?? 0}</p>
          </div>
        </div>

        {/* LOW STOCK */}
        <div
          onClick={() => onFilterClick?.("LOW STOCK")}
          className="cursor-pointer flex items-center gap-3 border border-gray-200 rounded-xl p-4 bg-white shadow-sm hover:bg-yellow-50"
        >
          <div className="w-10 h-10 flex items-center justify-center rounded-lg bg-yellow-100 text-yellow-600">
            ⚠
          </div>
          <div>
            <p className="text-xs text-gray-400">LOW STOCK</p>
            <p className="text-lg font-semibold text-orange-500">
              {counts?.lowStock ?? 0}
            </p>
          </div>
        </div>

        {/* OUT STOCK */}
        <div
          onClick={() => onFilterClick?.("OUT OF STOCK")}
          className="cursor-pointer flex items-center gap-3 border border-gray-200 rounded-xl p-4 bg-white shadow-sm hover:bg-red-50"
        >
          <div className="w-10 h-10 flex items-center justify-center rounded-lg bg-red-100 text-red-500">
            ⛔
          </div>
          <div>
            <p className="text-xs text-gray-400">OUT OF STOCK</p>
            <p className="text-lg font-semibold text-red-500">
              {counts?.outStock ?? 0}
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (type === "customer") {
    const s = summary as CustomerSummary | undefined;

    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* TOTAL */}
        <div className="flex items-center gap-3 border border-gray-200 rounded-xl p-4 bg-white shadow-sm">
          <div className="w-10 h-10 flex items-center justify-center rounded-lg bg-blue-100">
            <Users className="w-5 h-5 text-blue-600" />
          </div>

          <div>
            <p className="text-[11px] text-gray-400">TOTAL CUSTOMERS</p>

            <p className="text-lg font-semibold text-gray-800">
              {s?.total_customers ?? 0}
            </p>
          </div>
        </div>

        {/* ACTIVE */}
        <div className="flex items-center gap-3 border border-gray-200 rounded-xl p-4 bg-white shadow-sm">
          <div className="w-10 h-10 flex items-center justify-center rounded-lg bg-purple-100">
            <UserCheck className="w-5 h-5 text-purple-600" />
          </div>

          <div>
            <p className="text-[11px] text-gray-400">ACTIVE CUSTOMERS</p>

            <p className="text-lg font-semibold">{s?.active_customers ?? 0}</p>
          </div>
        </div>

        {/* CREDIT */}
        <div className="flex items-center gap-3 border border-gray-200 rounded-xl p-4 bg-white shadow-sm">
          <div className="w-10 h-10 flex items-center justify-center rounded-lg bg-yellow-100">
            <CreditCard className="w-5 h-5 text-yellow-600" />
          </div>

          <div>
            <p className="text-[11px] text-gray-400">CREDIT CUSTOMERS</p>

            <p className="text-lg font-semibold text-orange-500">
              {s?.credit_customers ?? 0}
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (type === "supplier") {
    const s = summary as SupplierSummary | undefined;

    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {/* TOTAL SUPPLIERS */}
        <button
          type="button"
          onClick={() => onFilterClick?.("ALL")}
          className={`flex items-center gap-3 rounded-xl border p-4 text-left bg-white shadow-sm hover:bg-blue-50 ${
            activeFilter === null ? "border-blue-500 ring-1 ring-blue-200" : "border-gray-200"
          }`}
        >
          <div className="w-10 h-10 flex items-center justify-center rounded-lg bg-blue-100">
            <Users className="w-5 h-5 text-blue-600" />
          </div>
          <div>
            <p className="text-[11px] text-gray-400">TOTAL SUPPLIERS</p>
            <p className="text-lg font-semibold text-gray-800">
              {s?.total_suppliers ?? 0}
            </p>
          </div>
        </button>

        {/* ACTIVE SUPPLIERS */}
        <div className="flex items-center gap-3 border border-gray-200 rounded-xl p-4 bg-white shadow-sm">
          <div className="w-10 h-10 flex items-center justify-center rounded-lg bg-purple-100">
            <UserCheck className="w-5 h-5 text-purple-600" />
          </div>
          <div>
            <p className="text-[11px] text-gray-400">ACTIVE SUPPLIERS</p>
            <p className="text-lg font-semibold text-gray-800">
              {s?.active_suppliers ?? 0}
            </p>
          </div>
        </div>

        {/* CREDIT SUPPLIERS */}
        <button
          type="button"
          onClick={() => onFilterClick?.("CREDIT")}
          className={`flex items-center gap-3 rounded-xl border p-4 text-left bg-white shadow-sm hover:bg-yellow-50 ${
            activeFilter === "CREDIT" ? "border-yellow-500 ring-1 ring-yellow-200" : "border-gray-200"
          }`}
        >
          <div className="w-10 h-10 flex items-center justify-center rounded-lg bg-yellow-100">
            <CreditCard className="w-5 h-5 text-yellow-600" />
          </div>
          <div>
            <p className="text-[11px] text-gray-400">CREDIT SUPPLIERS</p>
            <p className="text-lg font-semibold text-orange-500">
              {s?.credit_suppliers ?? 0}
            </p>
          </div>
        </button>
      </div>
    );
  }

  if (type === "employee") {
    const s = summary as EmployeeSummary | undefined;

    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="flex items-center gap-3 border border-gray-200 rounded-xl p-4 bg-white shadow-sm">
          <div className="w-10 h-10 flex items-center justify-center rounded-lg bg-blue-100">
            <Users className="w-5 h-5 text-blue-600" />
          </div>
          <div>
            <p className="text-[11px] text-gray-400">TOTAL EMPLOYEES</p>
            <p className="text-lg font-semibold text-gray-800">
              {s?.total_employees ?? 0}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
