// components/billing/ProductTable.tsx

export default function ProductTable() {
  return (
    <div className="border border-gray-300  overflow-hidden">

      <table className="w-full text-xs border-collapse">

        {/* HEADER */}
        <thead className="bg-[#0146AD] text-white">
          <tr>
            <th className="th">DESCRIPTION</th>
            <th className="th">QTY</th>
            <th className="th">UNIT</th>
            <th className="th">RATE</th>
            <th className="th">EXCL. RATE</th>
            <th className="th">DISCOUNT</th>
            <th className="th">VAT(%)</th>
            <th className="th">VAT AMT</th>
            <th className="th">NET RATE</th>
            <th className="th">TOTAL AMT</th>
            <th className="th">TOTAL W/O DISC</th>
            <th className="th text-center">ACT</th>
          </tr>
        </thead>

        <tbody>

          {/* INPUT ROW */}
          <tr className="border-t border-gray-300">
            <td className="td w-[250px]">
              <input className="table-input" placeholder="Select Product" />
            </td>

            <td className="td"><input className="table-input" defaultValue="0" /></td>
            <td className="td text-gray-400">PCS</td>
            <td className="td"><input className="table-input" defaultValue="0.00" /></td>
            <td className="td text-gray-400">0.00</td>
            <td className="td"><input className="table-input" defaultValue="0.00" /></td>
            <td className="td text-gray-400">0</td>
            <td className="td text-gray-400">0.00</td>
            <td className="td text-gray-400">0.00</td>
            <td className="td text-gray-400">0.00</td>
            <td className="td text-gray-400">0.00</td>

            <td className="td text-center">
              <button className="bg-[#0146AD] text-white w-7 h-7 rounded-md">
                +
              </button>
            </td>
          </tr>

          {/* BILL LABEL */}
          <tr className="border-t border-gray-300 bg-[#ebf2fe]">
            <td colSpan={12} className="px-3 py-1 text-[11px] text-gray-600">
              ▾ BILL
            </td>
          </tr>

          {/* DATA ROW */}
          <tr className="border-t border-gray-300">
            <td className="td">
              <div>
                <p className="text-sm">
                  Premium Glossy Printing Paper A4
                </p>
                <p className="text-[10px] text-gray-400">
                  SKU: PAP-A4-GLOSSY
                </p>
              </div>
            </td>

            <td className="td">10</td>
            <td className="td">BOX</td>
            <td className="td text-gray-600">45.00</td>
            <td className="td text-gray-500">42.86</td>
            <td className="td">0.00</td>
            <td className="td">5</td>
            <td className="td text-gray-500">2.14</td>
            <td className="td text-gray-600">45.00</td>
            <td className="td font-medium">450.00</td>
            <td className="td text-gray-500">450.00</td>

            <td className="td text-center text-red-500 cursor-pointer">
              🗑
            </td>
          </tr>

        </tbody>
      </table>
    </div>
  );
}