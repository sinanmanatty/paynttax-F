import Layout from "../../components/layout/Layout";

import Breadcrumb from "../../components/common/Breadcrumb";

import MineWhiteBody from "../../components/common/mineWhiteBody";

import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";

import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";

import NormalTable from "../../components/Billing/NormalTable";

import { useTableFilter } from "../../components/hooks/useTableFilter";

import { reportColumns } from "../../components/superAdmin/reportColumns";

import { reportData } from "../../data/superAdmin/reportData";
import { usePrintModal } from "../../context/PrintModalContext";

export default function ReportsPage() {
  const { filteredData, applyFilter } = useTableFilter(reportData);
  const { openPrintForm } = usePrintModal();

  // Route through the shared pipeline (ReportPrintForm) instead of a bare
  // window.print() so Print Settings apply consistently.
  const handlePrint = (rows: any[] = filteredData) => {
    const numericKeys = ["users", "branches"];
    openPrintForm("report", {
      title: "Super Admin Report",
      columns: reportColumns.map((column) => ({
        key: String(column.key),
        label: String(column.label),
        align: numericKeys.includes(String(column.key)) ? "right" : "left",
        format: numericKeys.includes(String(column.key)) ? "number" : "text",
      })),
      rows,
    });
  };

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
    </>
  );
}
