// pages/reports/BranchReportPage.tsx

import Layout from "../../components/layout/Layout";

import Breadcrumb from "../../components/common/Breadcrumb";

import MineWhiteBody from "../../components/common/mineWhiteBody";

import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";

import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";

import NormalTable from "../../components/Billing/NormalTable";

import { useTableFilter } from "../../components/hooks/useTableFilter";

import { branchReportData } from "../../data/Reports/branchReportData";

import branchReportColumns from "../../components/columns/branchReportColumns";

export default function BranchReportPage() {

  // ✅ TABLE FILTER
  const {
    filteredData,
    applyFilter,
  } = useTableFilter(
    branchReportData
  );

  // ✅ FILTER COLUMNS
  const filterColumns =
    branchReportColumns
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

        {/* BREADCRUMB */}
        <Breadcrumb
          type="branch_report"
        />

        <MineWhiteBody>

          {/* HEADER */}
          <BillingHeaderCard
            type="branch_report"
          />

          {/* SEARCH */}
          <SearchAndNavigateRow
            columns={filterColumns}
            showDate
            onFilter={(filters) =>
              applyFilter({
                ...filters,

                // ✅ DATE FIELD
                dateKey: "date",
              })
            }
          />

          {/* TABLE */}
          <div className="p-4">

            <NormalTable
              columns={
                branchReportColumns
              }
              data={filteredData}
              showActions
              pagination={true}
              actions={{
                print: true,
              }}
            />

          </div>

        </MineWhiteBody>
      </div>
    </Layout>
  );
}