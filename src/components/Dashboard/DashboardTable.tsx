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

const DashboardTable = ({
  type = "transaction",
}: Props) => {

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

      {/* TABLE */}
      <div className="p-3 overflow-x-auto">

        <table className="w-full border border-gray-300 text-sm">

          {/* HEAD */}
          <thead className="bg-[#0146AD] text-white">

            <tr>

              {columns.map((col) => (

                <th
                  key={col.key}
                  className="p-3 text-left"
                >
                  {col.label}
                </th>

              ))}

            </tr>

          </thead>

          {/* BODY */}
          <tbody>

            {data.map((row: any, index) => (

              <tr
                key={index}
                className="border-t border-gray-300"
              >

                {columns.map((col) => (

                  <td
                    key={col.key}
                    className={`p-3

                    ${col.key === "status"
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

      </div>

    </div>
  );
};

export default DashboardTable;