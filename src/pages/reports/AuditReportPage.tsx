// pages/reports/AuditReportPage.tsx

import Layout from "../../components/layout/Layout";

import Breadcrumb from "../../components/common/Breadcrumb";

import MineWhiteBody from "../../components/common/mineWhiteBody";

import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";

import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";

import NormalTable from "../../components/Billing/NormalTable";

import { useTableFilter } from "../../components/hooks/useTableFilter";

import { auditReportData } from "../../data/Reports/auditReportData";

import auditReportColumns from "../../components/columns/auditReportColumns";

export default function AuditReportPage() {

  // ✅ TABLE FILTER
  const {
    filteredData,
    applyFilter,
  } = useTableFilter(
    auditReportData
  );

  // ✅ FILTER COLUMNS
  const filterColumns =
    auditReportColumns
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
          type="audit_report"
        />

        <MineWhiteBody>

          {/* HEADER */}
          <BillingHeaderCard
            type="audit_report"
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
                auditReportColumns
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