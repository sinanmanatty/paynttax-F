import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";

import { purchaseReturnReportColumns } from "../../components/columns/purchaseReturnReportColumns.tsx";
import { purchaseReturnReportData } from "../../data/Reports/purchaseReturnReportData.ts";

import { useNavigate } from "react-router-dom";
import { useTableFilter } from "../../components/common/useTableFilter";

export default function PurchaseReturnReportPage() {
  const navigate = useNavigate();

  const { filteredData, applyFilter } = useTableFilter(purchaseReturnReportData);

  const filterColumns = purchaseReturnReportColumns.map((col) => ({
    key: col.key as string,
    label: col.label,
  }));

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type="purchase_return_report" />

        <MineWhiteBody>
          <BillingHeaderCard
            type="purchase_return_report"
            onCreateClick={() => navigate("/user/inventory/purchase-return")}
          />

          <SearchAndNavigateRow
            columns={filterColumns}
            onFilter={applyFilter}
            showDate
          />

          <div className="p-4">
            <NormalTable
              columns={purchaseReturnReportColumns}
              data={filteredData}
              expandable
              showActions
              actions={{ print: true, edit: true, delete: true }}

              showTotal
              totalKeys={["netValue", "taxAmount", "netAmount"]}

              // ✅ THIS ENABLES YOUR SCREEN UI
             
            />
          </div>
        </MineWhiteBody>
      </div>
    </Layout>
  );
}