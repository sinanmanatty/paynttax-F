// pages/reports/UserActivityReportPage.tsx

import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";

import { useTableFilter } from "../../components/hooks/useTableFilter";
import { usePrintModal } from "../../context/PrintModalContext";

import { userActivityData } from "../../data/Reports/userActivityData";
import userActivityColumns from "../../components/columns/userActivityColumns";

export default function UserActivityReportPage() {
  const { openPrintForm } = usePrintModal();

  const columns = userActivityColumns();

  const { filteredData, applyFilter } = useTableFilter(userActivityData());

  const filterColumns = columns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  const printColumns = columns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
      format: col.key === "date" ? ("date" as const) : ("text" as const),
    }));

  const handlePrintReport = () => {
    openPrintForm("report", {
      title: "User Activity Report",
      subtitle: "User login and activity history",
      columns: printColumns,
      rows: filteredData,
    });
  };

  const handlePrintSingleRow = (row: any) => {
    openPrintForm("report", {
      title: "User Activity Report",
      subtitle: "Selected user activity",
      columns: printColumns,
      rows: [row],
    });
  };

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type="user_activity_report" />

        <MineWhiteBody>
          <BillingHeaderCard
            type="user_activity_report"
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
              columns={columns}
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
