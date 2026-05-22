import Layout from "../../components/layout/Layout";

import Breadcrumb from "../../components/common/Breadcrumb";

import MineWhiteBody from "../../components/common/mineWhiteBody";

import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";

import NormalTable from "../../components/Billing/NormalTable";

import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";

import { purchaseReportColumns } from "../../components/columns/purchaseReportColumns";

import { purchaseReportData } from "../../data/Reports/purchaseReportData";

import { useNavigate } from "react-router-dom";

import { useTableFilter } from "../../components/hooks/useTableFilter";

export default function PurchaseReportPage() {

  const navigate =
    useNavigate();

  // ✅ TABLE FILTER
  const {
    filteredData,
    applyFilter,
  } = useTableFilter(
    purchaseReportData
  );

  // ✅ FILTER COLUMNS
  const filterColumns =
    purchaseReportColumns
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
          type="purchase_report"
        />

        <MineWhiteBody>

          {/* HEADER */}
          <BillingHeaderCard
            type="purchase_report"
            onCreateClick={() =>
              navigate(
                "/user/inventory/purchase"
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
                dateKey: "purchaseDate",
              })
            }
          />

          {/* TABLE */}
          <div className="p-4">

            <NormalTable
              columns={
                purchaseReportColumns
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