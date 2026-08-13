import type { Column } from "../Billing/NormalTable";
import type { BarcodeSeries } from "../../types/creationTable";

export const barcodeSeriesColumns: Column<BarcodeSeries>[] = [
  {
    key: "name",
    label: "BARCODE SERIES NAME",
    render: (row) => (
      <div className="flex items-center gap-2">
        <div className="w-2 h-2 rounded-full bg-gray-400"></div>
        <span className="font-medium">{row.name}</span>
      </div>
    ),
  },

  {
    key: "prefix",
    label: "PREFIX",
    render: (row) => row.prefix || "—",
  },

  {
    key: "suffix",
    label: "SUFFIX",
    render: (row) => row.suffix || "—",
  },

  {
    key: "starting_number",
    label: "STARTING NUMBER",
  },

  {
    key: "number_of_digits",
    label: "NUMBER OF DIGITS",
    render: (row) => (
      <span className="bg-gray-100 px-2 py-1 rounded text-xs">
        {row.number_of_digits}
      </span>
    ),
  },

  {
    key: "is_active",
    label: "STATUS",
    render: (row: any) => (
      <span
        className={`px-2 py-1 rounded text-xs ${
          row.is_active === false
            ? "bg-red-100 text-red-600"
            : "bg-green-100 text-green-600"
        }`}
      >
        {row.is_active === false ? "Inactive" : "Active"}
      </span>
    ),
  },
];
