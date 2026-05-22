import Layout from "../../components/layout/Layout";

import Breadcrumb from "../../components/common/Breadcrumb";

import MineWhiteBody from "../../components/common/mineWhiteBody";

import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";

import NormalTable from "../../components/Billing/NormalTable";

import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";

import { purchaseReturnReportColumns } from "../../components/columns/purchaseReturnReportColumns.tsx";

import { purchaseReturnReportData } from "../../data/Reports/purchaseReturnReportData.ts";

import { useNavigate } from "react-router-dom";

import { useTableFilter } from "../../components/hooks/useTableFilter.ts";

export default function PurchaseReturnReportPage() {

  const navigate =
    useNavigate();

  // ✅ TABLE FILTER
  const {
    filteredData,
    applyFilter,
  } = useTableFilter(
    purchaseReturnReportData
  );

  // ✅ FILTER COLUMNS
  const filterColumns =
    purchaseReturnReportColumns
      .filter(
        (col) => col.key && col.label
      )
      .map((col) => ({
        key: col.key as string,
        label: col.label,
      }));

  return (
    <Layout>
      <div className="space-y-3">

        <Breadcrumb
          type="purchase_return_report"
        />

        <MineWhiteBody>

          {/* HEADER */}
          <BillingHeaderCard
            type="purchase_return_report"
            onCreateClick={() =>
              navigate(
                "/inventory/purchase-return"
              )
            }
          />

          {/* SEARCH */}
          <SearchAndNavigateRow
            columns={filterColumns}
            showDate
            onFilter={(filters) =>
              applyFilter({
                ...filters,

                // ✅ REAL DATE FIELD
                dateKey: "purchaseReturnDate",
              })
            }
          />

          {/* TABLE */}
          <div className="p-4">

            <NormalTable
              columns={
                purchaseReturnReportColumns
              }
              data={filteredData}
              expandable
              showActions
              pagination={true}
              actions={{
                print: true,
                edit: true,
                delete: true,
              }}
              showTotal
              totalKeys={[
                "netValue",
                "taxAmount",
                "netAmount",
              ]}
            />

          </div>
        </MineWhiteBody>
      </div>
    </Layout>
  );
}