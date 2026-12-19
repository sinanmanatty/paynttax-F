import { numberLocale } from "../../../utils/currency";
import { moneyDigits } from "../../../utils/money";
import { usePrintCompanyProfile } from "../../../utils/printCompanyProfile";

export type ReportColumn = {
  key: string;
  label: string;
  align?: "left" | "center" | "right";
  format?: "text" | "number" | "currency" | "date";
};

export type ReportPrintData = {
  title?: string;
  subtitle?: string;
  columns?: ReportColumn[];
  rows?: any[];
  totals?: Record<string, number | string>;
  printedAt?: string;
};

type ReportPrintFormProps = {
  data: ReportPrintData;
};

function formatValue(value: any, column: ReportColumn) {
  if (value === null || value === undefined || value === "") return "";

  if (column.format === "number") {
    return Number(value).toLocaleString(numberLocale());
  }

  if (column.format === "currency") {
    return Number(value).toLocaleString(numberLocale(), moneyDigits());
  }

  if (column.format === "date") {
    return new Date(value).toLocaleDateString();
  }

  return String(value);
}

export default function ReportPrintForm({ data }: ReportPrintFormProps) {
  const company = usePrintCompanyProfile();
  const title = data?.title || "Report";
  const subtitle = data?.subtitle || "";
  const columns = Array.isArray(data?.columns) ? data.columns : [];
  const rows = Array.isArray(data?.rows) ? data.rows : [];
  const totals = data?.totals || {};
  const printedAt = data?.printedAt || new Date().toLocaleString();

  return (
    <div className="bg-white text-[10px] text-black">
      <div className="mb-4 flex items-start justify-between">
        <div className="leading-tight">
          <div className="text-[12px] font-bold">{company.companyName}</div>
          {company.companyAddress ? <div>{company.companyAddress}</div> : null}
          {company.companyPhone ? <div>Phone: {company.companyPhone}</div> : null}
        </div>

        <div className="text-right leading-tight">
          <div>Printed At</div>
          <div className="font-semibold">{printedAt}</div>
        </div>
      </div>

      <div className="mb-4 text-center">
        <h1 className="text-[15px] font-bold">{title}</h1>

        {subtitle && (
          <p className="mt-1 text-[10px] font-medium text-gray-700">
            {subtitle}
          </p>
        )}
      </div>

      <table className="w-full border-collapse text-[10px]">
        <thead>
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                className={`border border-gray-400 bg-gray-100 px-1 py-1 font-semibold ${
                  column.align === "right"
                    ? "text-right"
                    : column.align === "center"
                      ? "text-center"
                      : "text-left"
                }`}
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
                    className={`border border-gray-400 px-1 py-1 ${
                      column.align === "right"
                        ? "text-right"
                        : column.align === "center"
                          ? "text-center"
                          : "text-left"
                    }`}
                  >
                    {formatValue(row[column.key], column)}
                  </td>
                ))}
              </tr>
            ))
          ) : (
            <tr>
              <td
                colSpan={columns.length || 1}
                className="border border-gray-400 px-1 py-3 text-center"
              >
                No data found
              </td>
            </tr>
          )}
        </tbody>

        {Object.keys(totals).length > 0 && (
          <tfoot>
            <tr>
              {columns.map((column, index) => (
                <td
                  key={column.key}
                  className={`border border-gray-400 bg-gray-100 px-1 py-1 font-bold ${
                    column.align === "right" ? "text-right" : "text-left"
                  }`}
                >
                  {index === 0
                    ? "Total"
                    : totals[column.key] !== undefined
                      ? totals[column.key]
                      : ""}
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
