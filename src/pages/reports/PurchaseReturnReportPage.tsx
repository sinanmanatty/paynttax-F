import { useNavigate } from "react-router-dom";

import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";

import { purchaseReturnReportColumns } from "../../components/columns/purchaseReturnReportColumns.tsx";
import { purchaseReturnReportData } from "../../data/Reports/purchaseReturnReportData.ts";

import { useTableFilter } from "../../components/hooks/useTableFilter.ts";
import { usePrintModal } from "../../context/PrintModalContext";

export default function PurchaseReturnReportPage() {
  const navigate = useNavigate();
  const { openPrintForm } = usePrintModal();

  const { filteredData, applyFilter } = useTableFilter(
    purchaseReturnReportData,
  );

  const filterColumns = purchaseReturnReportColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  const amountKeys = ["netValue", "taxAmount", "netAmount"];

  const printColumns = purchaseReturnReportColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
      align: amountKeys.includes(col.key as string)
        ? ("right" as const)
        : ("left" as const),
      format:
        col.key === "purchaseReturnDate"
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
      title: "Purchase Return Report",
      subtitle: "Purchase return transaction summary",
      columns: printColumns,
      rows: filteredData,
      totals,
    });
  };

  const handlePrintSingleRow = (row: any) => {
    openPrintForm("report", {
      title: "Purchase Return Report",
      subtitle: "Selected purchase return transaction",
      columns: printColumns,
      rows: [row],
    });
  };

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type="purchase_return_report" />

        <MineWhiteBody>
          <BillingHeaderCard
            type="purchase_return_report"
            onCreateClick={() => navigate("/inventory/purchase-return")}
            onPrintClick={handlePrintReport}
          />

          <SearchAndNavigateRow
            columns={filterColumns}
            showDate
            onFilter={(filters) =>
              applyFilter({
                ...filters,
                dateKey: "purchaseReturnDate",
              })
            }
          />

          <div className="p-4">
            <NormalTable
              columns={purchaseReturnReportColumns}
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
