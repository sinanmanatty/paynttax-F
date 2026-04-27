import type { Supplier } from "../../types/creationTable";
import type { Column } from "../Billing/CreationTable";

export const supplierColumns: Column<Supplier>[] = [
  {
    key: "name",
    label: "SUPPLIER NAME",
    render: (row) => (
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center text-xs">
          {row.name.slice(0, 2).toUpperCase()}
        </div>
        <div>
          <p>{row.name}</p>
          <p className="text-[10px] text-gray-400">{row.tag}</p>        </div>
      </div>
    ),
  },

  { key: "code", label: "LEDGER CODE" },

  {
    key: "address",
    label: "ADDRESS & CONTACT",
    render: (row) => (
      <>
        <p>{row.address}</p>
        <p className="text-[10px] text-gray-400">{row.phone}</p>
      </>
    ),
  },

  {
    key: "group",
    label: "GROUP NAME",
    render: (row) => (
      <span className="bg-gray-200 px-2 py-1 rounded text-xs">
        {row.group}
      </span>
    ),
  },

  { key: "opening", label: "OPENING BALANCE" },

  {
    key: "closing",
    label: "CLOSING BALANCE",
    render: (row) => (
      <span className="text-orange-600 font-semibold">
        {row.closing}
      </span>
    ),
  },
];