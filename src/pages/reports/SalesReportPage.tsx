import { useNavigate } from "react-router-dom";

import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";

import { salesReportData } from "../../data/Reports/salesReportData.ts";
import { salesReportColumns } from "../../components/columns/salesReportColumns.ts";

import { useTableFilter } from "../../components/hooks/useTableFilter.ts";
import { usePrintModal } from "../../context/PrintModalContext";

export default function SalesReportPage() {
  const navigate = useNavigate();
  const { openPrintForm } = usePrintModal();

  const { filteredData, applyFilter } = useTableFilter(salesReportData);

  const filterColumns = salesReportColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  const amountKeys = ["netValue", "taxAmount", "netAmount"];

  const printColumns = salesReportColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
      align: amountKeys.includes(col.key as string)
        ? ("right" as const)
        : ("left" as const),
      format:
        col.key === "salesDate"
          ? ("date" as const)
          : amountKeys.includes(col.key as string)
            ? ("currency" as const)
            : ("text" as const),
    }));

  const totals = {
    netValue: filteredData.reduce(
      (sum, row) => sum + Number(row.netValue || 0),
      0,
    ),
    taxAmount: filteredData.reduce(
      (sum, row) => sum + Number(row.taxAmount || 0),
      0,
    ),
    netAmount: filteredData.reduce(
      (sum, row) => sum + Number(row.netAmount || 0),
      0,
    ),
  };

  const handlePrintReport = () => {
    openPrintForm("report", {
      title: "Sales Report",
      subtitle: "Sales transaction summary",
      columns: printColumns,
      rows: filteredData,
      totals,
    });
  };

  const handlePrintSingleRow = (row: any) => {
    openPrintForm("report", {
      title: "Sales Report",
      subtitle: "Selected sales transaction",
      columns: printColumns,
      rows: [row],
    });
  };

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type="sales_report" />

        <MineWhiteBody>
          <BillingHeaderCard
            type="sales_report"
            onCreateClick={() => navigate("/user/billing")}
            onPrintClick={handlePrintReport}
          />

          <SearchAndNavigateRow
            columns={filterColumns}
            showDate
            onFilter={(filters) =>
              applyFilter({
                ...filters,
                dateKey: "salesDate",
              })
            }
          />

          <div className="p-4">
            <NormalTable
              columns={salesReportColumns}
              data={filteredData}
              expandable
              showActions
              pagination={true}
              actions={{
                print: true,
                edit: true,
                delete: true,
              }}
              onActionClick={(type, row) => {
                if (type === "print") {
                  handlePrintSingleRow(row);
                }
              }}
              showTotal
              totalKeys={["netValue", "taxAmount", "netAmount"]}
            />
          </div>
        </MineWhiteBody>
      </div>
    </Layout>
  );
}
