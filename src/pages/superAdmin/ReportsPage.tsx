import { useState } from "react";

import Layout from "../../components/layout/Layout";

import Breadcrumb from "../../components/common/Breadcrumb";

import MineWhiteBody from "../../components/common/mineWhiteBody";

import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";

import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";

import NormalTable from "../../components/Billing/NormalTable";

import { useTableFilter } from "../../components/hooks/useTableFilter";

import { reportColumns } from "../../components/superAdmin/reportColumns";

import { reportData } from "../../data/superAdmin/reportData";

export default function ReportsPage() {
  const { filteredData, applyFilter } = useTableFilter(reportData);
  const [printRows, setPrintRows] = useState(reportData);
  const handlePrint = (rows = filteredData) => {
    setPrintRows(rows);
    setTimeout(() => window.print(), 0);
  };
  const printedAt = new Date().toLocaleString();

  const filterColumns = reportColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  return (
    <>
      <div className="print:hidden">
        <Layout>
          <div className="space-y-3">
            {/* BREADCRUMB */}
            <Breadcrumb type="SA_report" />

            <MineWhiteBody>
              {/* HEADER */}
              <BillingHeaderCard type="SA_report" onPrintClick={() => handlePrint(filteredData)} />

              {/* FILTER */}
              <SearchAndNavigateRow
                columns={filterColumns}
                onFilter={(filters) => applyFilter(filters)}
              />

              {/* TABLE */}
              <div className="p-4">
                <NormalTable
                  columns={reportColumns}
                  data={filteredData}
                  pagination={true}

                  actions={{
                    print: true,
                    edit: false,
                    delete: false,
                  }}
                  onActionClick={(type, row) => {
                    if (type === "print") handlePrint([row]);
                  }}
                />
              </div>
            </MineWhiteBody>
          </div>
        </Layout>
      </div>

      <div className="hidden bg-white p-8 text-black print:block">
        <div className="mb-5 flex items-start justify-between border-b border-slate-300 pb-3">
          <div>
            <h1 className="text-xl font-bold">PAYNTTAX</h1>
            <p className="text-sm font-semibold text-slate-700">Super Admin Report</p>
          </div>
          <div className="text-right text-xs text-slate-600">
            <p>Printed: {printedAt}</p>
            <p>Total Records: {printRows.length}</p>
          </div>
        </div>

        <table className="w-full border-collapse text-xs">
          <thead>
            <tr>
              {reportColumns.map((column) => (
                <th
                  key={String(column.key)}
                  className="border border-slate-400 bg-slate-100 px-2 py-2 text-left font-semibold"
                >
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {printRows.map((row) => (
              <tr key={row.id}>
                {reportColumns.map((column) => (
                  <td key={String(column.key)} className="border border-slate-300 px-2 py-2">
                    {row[column.key as keyof typeof row] ?? "-"}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
