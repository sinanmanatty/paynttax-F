// components/table/InputRows.tsx

export const InputRows = {
  billing: () => (
    <tr className="border-t border-gray-300">
      <td className="td w-[260px]"><input className="table-input" placeholder="Search product..." /></td>
      <td className="td"><input className="table-input-sm" defaultValue="0" /></td>
      <td className="td text-gray-400">PCS</td>
      <td className="td text-gray-400">0</td>
      <td className="td text-gray-400">0.00</td>
      <td className="td"><input className="table-input-md" defaultValue="0.00" /></td>
      <td className="td text-gray-400">0</td>
      <td className="td text-gray-400">0.00</td>
      <td className="td text-gray-400">0.00</td>
      <td className="td text-gray-400">0.00</td>
      <td className="td text-gray-400">0.00</td>
      <td className="td text-center"><button className="bg-[#0146AD] text-white w-7 h-7 rounded-md">+</button></td>
    </tr>
  ),

  quotation: () => (
    <tr className="border-t border-gray-300">
      <td className="td w-[250px]"><input className="table-input" placeholder="Select Product" /></td>
      <td className="td"><input className="table-input-sm" defaultValue="0" /></td>
      <td className="td">PCS</td>
      <td className="td"><input className="table-input-sm" defaultValue="0.00" /></td>
      <td className="td">0.00</td>
      <td className="td"><input className="table-input-sm" defaultValue="0.00" /></td>
      <td className="td">0</td>
      <td className="td">0.00</td>
      <td className="td">0.00</td>
      <td className="td">0.00</td>
      <td className="td text-center"><button className="bg-[#0146AD] text-white w-7 h-7 rounded-md">+</button></td>
    </tr>
  ),

  // 👉 add others SAME WAY (copy paste once here only)
};