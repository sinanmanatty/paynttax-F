import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";

import { purchaseReportColumns } from "../../components/columns/purchaseReportColumns";
import { purchaseReportData } from "../../data/Reports/purchaseReportData";

import { useNavigate } from "react-router-dom";
import { useTableFilter } from "../../components/common/useTableFilter";

export default function PurchaseReportPage() {
  const navigate = useNavigate();

  // ✅ REUSABLE FILTER HOOK
  const { filteredData, applyFilter } = useTableFilter(purchaseReportData);

  // ✅ REUSABLE COLUMN MAPPER
  const filterColumns = purchaseReportColumns.map((col) => ({
    key: col.key as string,
    label: col.label,
  }));

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type="purchase_report" />

        <MineWhiteBody>
          <BillingHeaderCard
            type="purchase_report"
            onCreateClick={() => navigate("/user/inventory/purchase")}
          />

          <SearchAndNavigateRow
            columns={filterColumns}
            onFilter={applyFilter}   // ✅ CLEAN
            showDate
          />

          <div className="p-4">
            <NormalTable
              columns={purchaseReportColumns}
              data={filteredData}
              expandable
              showActions
              actions={{ print: true, edit: true, delete: true }}

              // ✅ JUST THIS
              showTotal
              totalKeys={["netValue", "taxAmount", "netAmount"]}
            />
          </div>
        </MineWhiteBody>
      </div>
    </Layout>
  );
}