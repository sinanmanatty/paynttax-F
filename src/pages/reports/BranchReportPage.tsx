// pages/reports/BranchReportPage.tsx

import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";

import { useTableFilter } from "../../components/hooks/useTableFilter";
import { usePrintModal } from "../../context/PrintModalContext";

import { branchReportData } from "../../data/Reports/branchReportData";
import branchReportColumns from "../../components/columns/branchReportColumns";

export default function BranchReportPage() {
  const { openPrintForm } = usePrintModal();

  const { filteredData, applyFilter } = useTableFilter(branchReportData);

  const filterColumns = branchReportColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  const printColumns = branchReportColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
      format: col.key === "date" ? ("date" as const) : ("text" as const),
    }));

  const handlePrintReport = () => {
    openPrintForm("report", {
      title: "Branch Report",
      subtitle: "Branch activity report",
      columns: printColumns,
      rows: filteredData,
    });
  };

  const handlePrintSingleRow = (row: any) => {
    openPrintForm("report", {
      title: "Branch Report",
      subtitle: "Selected branch report entry",
      columns: printColumns,
      rows: [row],
    });
  };

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type="branch_report" />

        <MineWhiteBody>
          <BillingHeaderCard
            type="branch_report"
            onPrintClick={handlePrintReport}
          />

          <SearchAndNavigateRow
            columns={filterColumns}
            showDate
            onFilter={(filters) =>
              applyFilter({
                ...filters,
                dateKey: "date",
              })
            }
          />

          <div className="p-4">
            <NormalTable
              columns={branchReportColumns}
              data={filteredData}
              showActions
              pagination={true}
              actions={{
                print: true,
              }}
              onActionClick={(type, row) => {
                if (type === "print") {
                  handlePrintSingleRow(row);
                }
              }}
            />
          </div>
        </MineWhiteBody>
      </div>
    </Layout>
  );
}
