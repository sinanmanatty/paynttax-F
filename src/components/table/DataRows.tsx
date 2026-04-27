// components/table/DataRows.tsx

import { Trash2 } from "lucide-react";

export const DataRows = {
  billing: () => (
    <tr className="border-t border-gray-300">
      <td className="td">Premium Glossy Printing Paper A4</td>
      <td className="td">10</td>
      <td className="td">BOX</td>
      <td className="td">45.00</td>
      <td className="td">42.86</td>
      <td className="td">0.00</td>
      <td className="td">5</td>
      <td className="td">2.14</td>
      <td className="td">45.00</td>
      <td className="td font-medium">450.00</td>
      <td className="td">450.00</td>
      <td className="td flex justify-center"><Trash2 className="text-red-500 w-5 h-5" /></td>
    </tr>
  ),

  // 👉 add all others same
};