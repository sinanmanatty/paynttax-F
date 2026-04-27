import type { Customer } from "../../types/creationTable";
import type { Column } from "../Billing/CreationTable";

export const customerColumns: Column<Customer>[] = [
  {
    key: "name",
    label: "CUSTOMER NAME",
    render: (row: Customer) => (
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-[10px] font-semibold">
          {row.name.slice(0, 2).toUpperCase()}
        </div>
        <span>{row.name}</span>
      </div>
    ),
  },

  {
    key: "code",
    label: "LEDGER CODE",
  },

  {
    key: "address",
    label: "ADDRESS & CONTACT",
    render: (row: Customer) => (
      <>
        <p>{row.address}</p>
        <p className="text-xs text-gray-400">{row.phone}</p>
      </>
    ),
  },

  {
    key: "group",
    label: "GROUP NAME",
  },

  {
    key: "opening",
    label: "OPENING",
  },

  {
    key: "closing",
    label: "CLOSING",
  },
];