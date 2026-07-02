import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";

import { ledgerReportColumns } from "../../components/columns/ledgerReportColumns";
import { ledgerReportData } from "../../data/Reports/ledgerReportData";

import { useTableFilter } from "../../components/hooks/useTableFilter";
import { usePrintModal } from "../../context/PrintModalContext";

export default function LedgerReportPage() {
  const { openPrintForm } = usePrintModal();

  const { filteredData, applyFilter } = useTableFilter(ledgerReportData);

  const filterColumns = ledgerReportColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  const printColumns = ledgerReportColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
      align:
        col.key === "debit" || col.key === "credit"
          ? ("right" as const)
          : ("left" as const),
      format:
        col.key === "date"
          ? ("date" as const)
          : col.key === "debit" || col.key === "credit"
          ? ("currency" as const)
          : ("text" as const),
    }));

  const totals = {
    debit: filteredData.reduce(
      (sum, row) => sum + Number(row.debit || 0),
      0
    ),
    credit: filteredData.reduce(
      (sum, row) => sum + Number(row.credit || 0),
      0
    ),
  };

  const handlePrintReport = () => {
    openPrintForm("report", {
      title: "Ledger Report",
      subtitle: "Ledger debit and credit summary",
      columns: printColumns,
      rows: filteredData,
      totals,
    });
  };

  const handlePrintSingleRow = (row: any) => {
    openPrintForm("report", {
      title: "Ledger Report",
      subtitle: "Selected ledger entry",
      columns: printColumns,
      rows: [row],
    });
  };

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type="ledger_report" />

        <MineWhiteBody>
          <BillingHeaderCard
            type="ledger_report"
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
              columns={ledgerReportColumns}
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
              totalKeys={["debit", "credit"]}
            />
          </div>
        </MineWhiteBody>
      </div>
    </Layout>
  );
}