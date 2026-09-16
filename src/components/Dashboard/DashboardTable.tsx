// components/Dashboard/DashboardTable.tsx

import {
  transactionTableData,
  adminTableData,
  superAdminTableData,
} from "../../data/dashboardTableData";

import {
  transactionTableColumns,
  adminTableColumns,
  superAdminColumns,
} from "./dashboardTableColumns";

type Props = {
  type?: "transaction" | "admin" | "superAdmin";
};

// Pill classes for the status column -- shared by the desktop and mobile
// renderers so both read the same three buckets (green/orange/red) the
// original text-color-only logic already encoded.
const getStatusBadgeClass = (value: unknown) => {
  if (value === "Completed" || value === "ACTIVE") {
    return "bg-green-100 text-green-700";
  }
  if (value === "Pending" || value === "EXPIRED") {
    return "bg-orange-100 text-orange-700";
  }
  return "bg-red-100 text-red-700";
};

const DashboardTable = ({ type = "transaction" }: Props) => {
  const useResponsiveCards = type === "admin" || type === "superAdmin";
  const data =
    type === "admin"
      ? adminTableData
      : type === "superAdmin"
        ? superAdminTableData
        : transactionTableData;

  const columns =
    type === "admin"
      ? adminTableColumns
      : type === "superAdmin"
        ? superAdminColumns
        : transactionTableColumns;

  return (
    <div className="bg-white rounded-xl shadow-sm overflow-hidden mt-4">
      {/* HEADER */}
      <div className="p-4">
        <h2 className="text-lg font-semibold text-gray-700">
          {type === "admin"
            ? "Admin Management"
            : type === "superAdmin"
              ? "Super Admin Management"
              : "Recent Transactions"}
        </h2>

        <p className="text-xs text-gray-400">
          {type === "admin"
            ? "Latest admins and company overview"
            : type === "superAdmin"
              ? "Country wise super admin overview"
              : "Latest 5 transactions overview"}
        </p>
      </div>

      {/* TABLE -- desktop: unchanged table, just hidden below md now */}
      <div
        className={`w-full min-w-0 p-3 ${useResponsiveCards ? "overflow-x-hidden" : "overflow-x-auto"}`}
      >
        <table
          className={`hidden w-full border border-gray-300 text-sm ${useResponsiveCards ? "xl:table" : "min-w-[760px] md:table xl:min-w-full"}`}
        >
          {/* HEAD */}
          <thead className="bg-[#0146AD] text-white">
            <tr>
              {columns.map((col) => (
                <th key={col.key} className="p-3 text-left">
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>

          {/* BODY */}
          <tbody>
            {data.map((row: any, index) => (
              <tr key={index} className="border-t border-gray-300">
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={`p-3

                    ${
                      col.key === "status"
                        ? row[col.key] === "Completed" ||
                          row[col.key] === "ACTIVE"
                          ? "text-green-600"
                          : row[col.key] === "Pending" ||
                              row[col.key] === "EXPIRED"
                            ? "text-orange-500"
                            : "text-red-500"
                        : col.key === "id"
                          ? "text-blue-600"
                          : ""
                    }

                    `}
                  >
                    {row[col.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>

        {/* TABLE -- mobile: stacked cards, one per row. Real <table>/<tr>/<td>
            kept (not divs) for the same reason as components/common/table.tsx --
            tabular semantics preserved, only the visual layout changes via CSS.
            data-label + before:content-[attr(data-label)] paints the column
            name inline per cell. The status cell is pulled out of the normal
            flow (position: absolute, top-right of the card) per the "easy to
            scan" requirement -- everything else stacks underneath it. */}
        <table
          className={`block w-full min-w-0 ${useResponsiveCards ? "xl:hidden" : "md:hidden"}`}
        >
          <thead className="hidden">
            <tr>
              {columns.map((col) => (
                <th key={col.key}>{col.label}</th>
              ))}
            </tr>
          </thead>

          <tbody
            className={`grid grid-cols-1 gap-3 ${useResponsiveCards ? "min-[960px]:grid-cols-2" : ""}`}
          >
            {data.map((row: any, index) => (
              <tr
                key={index}
                className="relative grid min-w-0 grid-cols-1 gap-x-5 rounded-xl border border-slate-200 bg-white p-4 pr-24 shadow-sm transition-shadow hover:shadow-md min-[360px]:grid-cols-2"
              >
                {columns.map((col, columnIndex) => {
                  if (col.key === "status") {
                    return (
                      <td
                        key={col.key}
                        data-label={col.label}
                        className={`absolute right-3 top-3 rounded-full px-2 py-0.5 text-xs font-semibold ${getStatusBadgeClass(row[col.key])}`}
                      >
                        {row[col.key]}
                      </td>
                    );
                  }

                  return (
                    <td
                      key={col.key}
                      data-label={col.label}
                      className={`min-w-0 border-b border-gray-100 py-2 text-sm before:block before:text-xs before:font-medium before:text-gray-500 before:content-[attr(data-label)] ${
                        columnIndex === 0
                          ? "col-span-full border-b-slate-200 pb-3 text-base font-semibold text-slate-900"
                          : col.key === "id"
                            ? "text-blue-600"
                            : "text-slate-700"
                      }`}
                    >
                      {row[col.key]}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default DashboardTable;
