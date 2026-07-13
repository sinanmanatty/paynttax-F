import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";

import { taxReportColumns } from "../../components/columns/taxReportColumns";
import { taxReportData } from "../../data/Reports/taxReportData";

import { useTableFilter } from "../../components/hooks/useTableFilter";
import { usePrintModal } from "../../context/PrintModalContext";

export default function TaxReportPage() {
  const { openPrintForm } = usePrintModal();

  const { filteredData, applyFilter } = useTableFilter(taxReportData);

  const filterColumns = taxReportColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  const amountKeys = ["taxPercent", "taxAmount", "netAmount"];

  const printColumns = taxReportColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
      align: amountKeys.includes(col.key as string)
        ? ("right" as const)
        : ("left" as const),
      format:
        col.key === "date"
          ? ("date" as const)
          : col.key === "taxPercent"
            ? ("number" as const)
            : amountKeys.includes(col.key as string)
              ? ("currency" as const)
              : ("text" as const),
    }));

  const totals = {
    taxPercent: filteredData.reduce(
      (sum, row) => sum + Number(row.taxPercent || 0),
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
      title: "Tax Report",
      subtitle: "Tax calculation summary",
      columns: printColumns,
      rows: filteredData,
      totals,
    });
  };

  const handlePrintSingleRow = (row: any) => {
    openPrintForm("report", {
      title: "Tax Report",
      subtitle: "Selected tax report entry",
      columns: printColumns,
      rows: [row],
    });
  };

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type="tax_report" />

        <MineWhiteBody>
          <BillingHeaderCard
            type="tax_report"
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
              columns={taxReportColumns}
              data={filteredData}
              expandable
              showActions
              pagination={true}
              actions={{
                print: true,
                delete: true,
              }}
              onActionClick={(type, row) => {
                if (type === "print") {
                  handlePrintSingleRow(row);
                }
              }}
              showTotal
              totalKeys={["taxPercent", "taxAmount", "netAmount"]}
            />
          </div>
        </MineWhiteBody>
      </div>
    </Layout>
  );
}
