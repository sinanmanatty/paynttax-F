import { useState } from "react";
import CommonModal from "./CommonModal";

interface Customer {
  id: number;
  name: string;
  code?: string;
}

interface CustomerModalProps {
  open: boolean;
  onClose: () => void;
  onSelect: (customer: Customer) => void;
  customers?: Customer[];
  onNewCustomer?: () => void;
}

const defaultCustomers: Customer[] = [
  { id: 1, name: "Cash Sale", code: "CashSale" },
  { id: 2, name: "SAJJAD" },
];

export function CustomerModal({
  open,
  onClose,
  onSelect,
  customers = defaultCustomers,
  onNewCustomer,
}: CustomerModalProps) {
  const [search, setSearch] = useState("");

  const filtered = customers.filter((c) =>
    c.name.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <CommonModal open={open} onClose={onClose} title="Choose Customer">
      {/* Search */}
      <div className="relative mb-3">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">
          🔍
        </span>
        <input
          type="text"
          placeholder="Search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-9 pr-3 py-2 border border-gray-200 rounded-md text-sm focus:outline-none focus:ring-1 focus:ring-teal-500"
        />
      </div>

      {/* List */}
      <div className="space-y-2 min-h-[200px] max-h-[300px] overflow-y-auto">
        {filtered.map((customer) => (
          <button
            key={customer.id}
            onClick={() => {
              onSelect(customer);
              onClose();
            }}
            className="w-full text-center py-2.5 border border-gray-200 rounded-md text-sm text-gray-700 hover:bg-teal-50 hover:border-teal-400 transition"
          >
            {customer.name}
            {customer.code ? ` (${customer.code})` : ""}
          </button>
        ))}
        {filtered.length === 0 && (
          <p className="text-center text-gray-400 text-sm py-8">
            No customers found
          </p>
        )}
      </div>

      {/* Footer */}
      <div className="flex justify-between mt-4">
        <button
          onClick={onClose}
          className="px-4 py-1.5 bg-red-500 text-white text-sm rounded hover:bg-red-600 transition"
        >
          Close
        </button>
        {onNewCustomer && (
          <button
            onClick={onNewCustomer}
            className="px-4 py-1.5 bg-blue-600 text-white text-sm rounded hover:bg-blue-700 transition"
          >
            New Customer
          </button>
        )}
      </div>
    </CommonModal>
  );
}
