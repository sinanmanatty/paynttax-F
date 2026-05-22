import Layout from "../../components/layout/Layout";

import Breadcrumb from "../../components/common/Breadcrumb";

import MineWhiteBody from "../../components/common/mineWhiteBody";

import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";

import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";

import NormalTable from "../../components/Billing/NormalTable";

import { useTableFilter } from "../../components/hooks/useTableFilter";

import { superAdminReportColumns } from "../../components/administrator/reportColumns";

import { superAdminReportData } from "../../data/administrator/reportData";

export default function A_reportPage() {

  const {
    filteredData,
    applyFilter,
  } = useTableFilter(superAdminReportData);

  const filterColumns =
    superAdminReportColumns
      .filter((col) => col.key && col.label)
      .map((col) => ({
        key: col.key as string,
        label: col.label as string,
      }));

  return (
    <Layout>

      <div className="space-y-3">

        {/* BREADCRUMB */}
        <Breadcrumb type="A_report" />

        <MineWhiteBody>

          {/* HEADER */}
          <BillingHeaderCard
            type="A_report"
          />

          {/* SEARCH */}
          <SearchAndNavigateRow
            columns={filterColumns}
            onFilter={(filters) =>
              applyFilter(filters)
            }
          />

          {/* TABLE */}
          <div className="p-4">

            <NormalTable
              columns={superAdminReportColumns}
              data={filteredData}
              pagination={true}
              actions={{
                print: true,
                edit: false,
                delete: false,
              }}


            />

          </div>

        </MineWhiteBody>

      </div>

    </Layout>
  );
}