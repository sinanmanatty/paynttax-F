  import { Pencil, Trash2 } from "lucide-react";

  export type Column<T> = {
    key: keyof T;
    label: string;
    render?: (row: T) => React.ReactNode;
  };

  type Props<T> = {
    columns: Column<T>[];
    data: T[];
  };

  export default function NormalTable<T>({
    columns,
    data,
  }: Props<T>) {
    return (
      <div className="border border-gray-300 rounded-lg overflow-hidden">

        <table className="w-full text-xs">

          <thead className="bg-[#0146AD] text-white">
            <tr>
              {columns.map((col) => (
                <th key={String(col.key)} className="th">
                  {col.label}
                </th>
              ))}
              <th className="th text-center">ACTIONS</th>
            </tr>
          </thead>

          <tbody>
            {data.map((row, i) => (
              <tr key={i} className="border-t border-gray-300 hover:bg-gray-50">

                {columns.map((col) => (
                  <td key={String(col.key)} className="td">
                    {col.render
                      ? col.render(row)
                      : String(row[col.key])}
                  </td>
                ))}

                <td className="td flex justify-center gap-3">
                  <Pencil className="icon cursor-pointer" />
                  <Trash2 className="icon text-red-500 cursor-pointer" />
                </td>

              </tr>
            ))}
          </tbody>

        </table>

      </div>
    );
  } 