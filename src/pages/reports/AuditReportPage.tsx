// pages/reports/AuditReportPage.tsx

import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";

import { useTableFilter } from "../../components/hooks/useTableFilter";
import { usePrintModal } from "../../context/PrintModalContext";

import { auditReportData } from "../../data/Reports/auditReportData";
import auditReportColumns from "../../components/columns/auditReportColumns";

export default function AuditReportPage() {
  const { openPrintForm } = usePrintModal();

  const { filteredData, applyFilter } = useTableFilter(auditReportData);

  const filterColumns = auditReportColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  const printColumns = auditReportColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
      format: col.key === "date" ? "date" : "text",
    }));

  const handlePrintReport = () => {
    openPrintForm("report", {
      title: "Audit Report",
      subtitle: "Audit activity report",
      columns: printColumns,
      rows: filteredData,
    });
  };

  const handlePrintSingleRow = (row: any) => {
    openPrintForm("report", {
      title: "Audit Report",
      subtitle: "Selected audit activity",
      columns: printColumns,
      rows: [row],
    });
  };

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type="audit_report" />

        <MineWhiteBody>
          <BillingHeaderCard
            type="audit_report"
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
              columns={auditReportColumns}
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
