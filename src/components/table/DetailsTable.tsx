export function DetailsTable({ columns, data }: any) {
  return (
    <div className="border rounded-lg overflow-hidden">
      <table className="w-full text-xs">
        <thead className="bg-[#0146AD] text-white">
          <tr>
            {columns.map((col: any) => (
              <th className="th">{col}</th>
            ))}
          </tr>
        </thead>

        <tbody>
          {data.map((row: any, i: number) => (
            <tr key={i} className="border-t">
              {Object.values(row).map((val: any, j) => (
                <td key={j} className="td">
                  {val}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
