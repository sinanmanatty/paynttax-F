import type { PageType } from "../../types/pageTypes";
import { Users, UserX , CreditCard, UserCheck } from "lucide-react";

export default function CreditSummaryCards({
  type = "credit_note",
}: {
  type?: PageType;
}) {

  // ✅ CREDIT NOTE (7 columns)
  if (type === "credit_note") {
    return (
      <div className="grid grid-cols-7 gap-3 text-xs">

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
      <div className="grid grid-cols-6 gap-3 text-xs">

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
      <div className="grid grid-cols-5 gap-4">

        {/* TOTAL PRODUCTS */}
        <div className="flex items-center gap-3 border border-gray-200 rounded-xl p-4 bg-white shadow-sm">
          <div className="w-10 h-10 flex items-center justify-center rounded-lg bg-blue-100 text-blue-600">
            📦
          </div>
          <div>
            <p className="text-xs text-gray-400">TOTAL PRODUCTS</p>
            <p className="text-lg font-semibold">124</p>
          </div>
        </div>

        {/* TOTAL STOCK */}
        <div className="flex items-center gap-3 border border-gray-200 rounded-xl p-4 bg-white shadow-sm">
          <div className="w-10 h-10 flex items-center justify-center rounded-lg bg-purple-100 text-purple-600">
            🏬
          </div>
          <div>
            <p className="text-xs text-gray-400">TOTAL STOCK QTY</p>
            <p className="text-lg font-semibold">3,540</p>
          </div>
        </div>

        {/* LOW STOCK */}
        <div className="flex items-center gap-3 border border-gray-200 rounded-xl p-4 bg-white shadow-sm">
          <div className="w-10 h-10 flex items-center justify-center rounded-lg bg-yellow-100 text-yellow-600">
            ⚠
          </div>
          <div>
            <p className="text-xs text-gray-400">LOW STOCK ITEMS</p>
            <p className="text-lg font-semibold text-orange-500">8</p>
          </div>
        </div>

        {/* OUT OF STOCK */}
        <div className="flex items-center gap-3 border border-gray-200 rounded-xl p-4 bg-white shadow-sm">
          <div className="w-10 h-10 flex items-center justify-center rounded-lg bg-red-100 text-red-500">
            ⛔
          </div>
          <div>
            <p className="text-xs text-gray-400">OUT OF STOCK</p>
            <p className="text-lg font-semibold text-red-500">3</p>
          </div>
        </div>

      </div>
    );
  }


  if (type === "customer") {
    return (
      <div className="grid grid-cols-5 gap-4">

        {/* TOTAL CUSTOMERS */}
        <div className="flex items-center gap-3 border border-gray-200 rounded-xl p-4 bg-white shadow-sm">
          <div className="w-10 h-10 flex items-center justify-center rounded-lg bg-blue-100">
            <Users className="w-5 h-5 text-blue-600" />
          </div>
          <div>
            <p className="text-[11px] text-gray-400">TOTAL CUSTOMERS</p>
            <p className="text-lg font-semibold text-gray-800">245</p>
          </div>
        </div>

        {/* ACTIVE CUSTOMERS */}
        <div className="flex items-center gap-3 border border-gray-200 rounded-xl p-4 bg-white shadow-sm">
          <div className="w-10 h-10 flex items-center justify-center rounded-lg bg-purple-100">
            <UserCheck className="w-5 h-5 text-purple-600" />
          </div>
          <div>
            <p className="text-[11px] text-gray-400">ACTIVE SUPPLIERS</p>
            <p className="text-lg font-semibold text-gray-800">198</p>
          </div>
        </div>

        {/* DEACTIVATED SUPPLIERS */}
        <div className="flex items-center gap-3 border border-gray-200 rounded-xl p-4 bg-white shadow-sm">
          <div className="w-10 h-10 flex items-center justify-center rounded-lg bg-red-100">
            <UserX className="w-5 h-5 text-red-500" />
          </div>
          <div>
            <p className="text-[11px] text-gray-400">DEACTIVATED SUPPLIERS</p>
            <p className="text-lg font-semibold text-red-500">47</p>
          </div>
        </div>

        {/* CREDIT SUPPLIERS */}
        <div className="flex items-center gap-3 border border-gray-200 rounded-xl p-4 bg-white shadow-sm">
          <div className="w-10 h-10 flex items-center justify-center rounded-lg bg-yellow-100">
            <CreditCard className="w-5 h-5 text-yellow-600" />
          </div>
          <div>
            <p className="text-[11px] text-gray-400">CREDIT SUPPLIERS</p>
            <p className="text-lg font-semibold text-orange-500">62</p>
          </div>
        </div>
      </div>
    );
  }


  if (type === "supplier") {
    return (
      <div className="grid grid-cols-5 gap-4">

        {/* TOTAL SUPPLIERS */}
        <div className="flex items-center gap-3 border border-gray-200 rounded-xl p-4 bg-white shadow-sm">
          <div className="w-10 h-10 flex items-center justify-center rounded-lg bg-blue-100">
            <Users className="w-5 h-5 text-blue-600" />
          </div>
          <div>
            <p className="text-[11px] text-gray-400">TOTAL SUPPLIERS</p>
            <p className="text-lg font-semibold text-gray-800">245</p>
          </div>
        </div>

        {/* ACTIVE SUPPLIERS */}
        <div className="flex items-center gap-3 border border-gray-200 rounded-xl p-4 bg-white shadow-sm">
          <div className="w-10 h-10 flex items-center justify-center rounded-lg bg-purple-100">
            <UserCheck className="w-5 h-5 text-purple-600" />
          </div>
          <div>
            <p className="text-[11px] text-gray-400">ACTIVE SUPPLIERS</p>
            <p className="text-lg font-semibold text-gray-800">198</p>
          </div>
        </div>

        {/* DEACTIVATED SUPPLIERS */}
        <div className="flex items-center gap-3 border border-gray-200 rounded-xl p-4 bg-white shadow-sm">
          <div className="w-10 h-10 flex items-center justify-center rounded-lg bg-red-100">
            <UserX className="w-5 h-5 text-red-500" />
          </div>
          <div>
            <p className="text-[11px] text-gray-400">DEACTIVATED SUPPLIERS</p>
            <p className="text-lg font-semibold text-red-500">47</p>
          </div>
        </div>

        {/* CREDIT SUPPLIERS */}
        <div className="flex items-center gap-3 border border-gray-200 rounded-xl p-4 bg-white shadow-sm">
          <div className="w-10 h-10 flex items-center justify-center rounded-lg bg-yellow-100">
            <CreditCard className="w-5 h-5 text-yellow-600" />
          </div>
          <div>
            <p className="text-[11px] text-gray-400">CREDIT SUPPLIERS</p>
            <p className="text-lg font-semibold text-orange-500">62</p>
          </div>
        </div>
      </div>
    );
  }


  if (type === "employee") {
    return (
      <div className="grid grid-cols-5 gap-4">

        {/* TOTAL EMPLOYEES */}
        <div className="flex items-center gap-3 border border-gray-200 rounded-xl p-4 bg-white shadow-sm">
          <div className="w-10 h-10 flex items-center justify-center rounded-lg bg-blue-100">
            <Users className="w-5 h-5 text-blue-600" />
          </div>
          <div>
            <p className="text-[11px] text-gray-400">TOTAL EMPLOYEES</p>
            <p className="text-lg font-semibold text-gray-800">245</p>
          </div>
        </div>

        {/* ACTIVE EMPLOYEES */}
        <div className="flex items-center gap-3 border border-gray-200 rounded-xl p-4 bg-white shadow-sm">
          <div className="w-10 h-10 flex items-center justify-center rounded-lg bg-purple-100">
            <UserCheck className="w-5 h-5 text-purple-600" />
          </div>
          <div>
            <p className="text-[11px] text-gray-400">ACTIVE EMPLOYEES</p>
            <p className="text-lg font-semibold text-gray-800">198</p>
          </div>
        </div>

        {/* DEACTIVATED EMPLOYEES */}
        <div className="flex items-center gap-3 border border-gray-200 rounded-xl p-4 bg-white shadow-sm">
          <div className="w-10 h-10 flex items-center justify-center rounded-lg bg-red-100">
            <UserX className="w-5 h-5 text-red-500" />
          </div>
          <div>
            <p className="text-[11px] text-gray-400">DEACTIVATED EMPLOYEES</p>
            <p className="text-lg font-semibold text-red-500">47</p>
          </div>
        </div>
      </div>
    );
  }

  return null;
}