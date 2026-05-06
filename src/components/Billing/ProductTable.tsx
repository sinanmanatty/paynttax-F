

// // ProductTable.tsx

import { tableHeaders } from "../../config/tableHeaders";
import { InputRows } from "../table/InputRow";
import { DataRows } from "../table/DataRows";
import type { PageType } from "../../types/pageTypes";

export default function ProductTable({ type = "billing" }: { type?: PageType }) {

  const headers = tableHeaders[type] || [];
  const InputRow = InputRows[type];
  const DataRow = DataRows[type];

  return (
    <div className="border border-gray-300 overflow-hidden">
      <table className="w-full text-xs border-collapse">

        {/* HEADER */}
        <thead className="bg-[#0146AD] text-white">
          <tr>
            {headers.map((h, i) => (
              <th key={i} className="th">{h}</th>
            ))}
          </tr>
        </thead>

        <tbody>

          {/* INPUT */}
          {InputRow && <InputRow />}

          {/* LABEL */}
          <tr className="border-t border-b border-gray-300  bg-[#ebf2fe]">
            <td colSpan={headers.length} className="px-3 py-1 text-[11px]">
              ▾ ITEMS
            </td>
          </tr>

          {/* DATA */}
          {DataRow && <DataRow />}

        </tbody>
      </table>
    </div>
  );
}