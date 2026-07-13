import { useState } from "react";
import CommonModal from "./CommonModal";

interface Employee {
  id: number;
  name: string;
}

interface EmployeeModalProps {
  open: boolean;
  onClose: () => void;
  onSelect: (employee: Employee) => void;
  employees?: Employee[];
}

const defaultEmployees: Employee[] = [
  { id: 1, name: "SAJJAD" },
  { id: 2, name: "ABDU" },
];

export function EmployeeModal({
  open,
  onClose,
  onSelect,
  employees = defaultEmployees,
}: EmployeeModalProps) {
  const [search, setSearch] = useState("");

  const filtered = employees.filter((e) =>
    e.name.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <CommonModal open={open} onClose={onClose} title="Choose Employee">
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
        {filtered.map((emp) => (
          <button
            key={emp.id}
            onClick={() => {
              onSelect(emp);
              onClose();
            }}
            className="w-full text-center py-2.5 border border-gray-200 rounded-md text-sm text-gray-700 hover:bg-teal-50 hover:border-teal-400 transition"
          >
            {emp.name}
          </button>
        ))}
        {filtered.length === 0 && (
          <p className="text-center text-gray-400 text-sm py-8">
            No employees found
          </p>
        )}
      </div>

      {/* Footer */}
      <div className="flex justify-start mt-4">
        <button
          onClick={onClose}
          className="px-4 py-1.5 bg-red-500 text-white text-sm rounded hover:bg-red-600 transition"
        >
          Close
        </button>
      </div>
    </CommonModal>
  );
}
