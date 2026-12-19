import { usePrintCompanyProfile } from "../../../utils/printCompanyProfile";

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
  const company = usePrintCompanyProfile();
  return (
    <div className="mx-auto w-full bg-white text-[12px] leading-normal text-black">
      <div className="mb-6 leading-tight">
        <div className="text-[14px] font-semibold">{company.companyName}</div>
        {company.companyAddress ? <div className="text-[12px]">{company.companyAddress}</div> : null}
      </div>

      <h1 className="mb-5 text-center text-[18px] font-bold">{title}</h1>

      <table className="w-full table-fixed border-collapse text-[12px]">
        <thead>
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                className="border border-gray-500 bg-gray-100 px-2 py-2 text-left text-[11px] font-bold uppercase"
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
                    className="border border-gray-400 px-2 py-2 align-top"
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
                className="border border-gray-400 px-2 py-4 text-center"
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
