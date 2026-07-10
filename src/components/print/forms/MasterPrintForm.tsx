export type MasterPrintColumn = {
  key: string;
  label: string;
};

type MasterPrintFormProps = {
  title: string;
  columns: MasterPrintColumn[];
  rows: any[];
};

export default function MasterPrintForm({
  title,
  columns,
  rows,
}: MasterPrintFormProps) {
  return (
    <div className="bg-white text-[10px] text-black">
      <div className="mb-4 leading-none">
        <div>Company Name</div>
        <div>Company Address</div>
      </div>

      <h1 className="mb-4 text-center text-[14px] font-semibold">{title}</h1>

      <table className="w-full border-collapse text-[10px]">
        <thead>
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                className="border border-gray-400 px-1 py-1 text-left font-semibold"
              >
                {column.label}
              </th>
            ))}
          </tr>
        </thead>

        <tbody>
          {rows.length > 0 ? (
            rows.map((row, rowIndex) => (
              <tr key={rowIndex}>
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className="border border-gray-400 px-1 py-2"
                  >
                    {row[column.key] ?? ""}
                  </td>
                ))}
              </tr>
            ))
          ) : (
            <tr>
              <td
                colSpan={columns.length || 1}
                className="border border-gray-400 px-1 py-2 text-center"
              >
                No data found
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
