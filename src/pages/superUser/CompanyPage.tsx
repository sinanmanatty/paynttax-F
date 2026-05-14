import { useState } from "react";

import Layout from "../../components/layout/Layout";

import Breadcrumb from "../../components/common/Breadcrumb";

import MineWhiteBody from "../../components/common/mineWhiteBody";

import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";

import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";

import NormalTable from "../../components/Billing/NormalTable";

import RightDrawer from "../../components/common/RightDrawer";

import { useTableFilter } from "../../components/hooks/useTableFilter";

import { companyColumns } from "../../components/super-user/companyColumns";

import { companyData } from "../../data/super-user/companyData";

import CompanyForm from "../../components/super-user/CompanyForm";

export default function CompanyPage() {
  const [openDrawer, setOpenDrawer] =
    useState(false);

  const {
    filteredData,
    applyFilter,
  } = useTableFilter(companyData);

  const filterColumns = companyColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  return (
    <Layout>
      <div className="space-y-3">

        <Breadcrumb type="SU_company" />

        <MineWhiteBody>

          {/* HEADER */}
          <BillingHeaderCard
            type="SU_company"
            onCreateClick={() =>
              setOpenDrawer(true)
            }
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
              columns={companyColumns}
              data={filteredData}
            />
          </div>

        </MineWhiteBody>
      </div>

      {/* DRAWER */}
      <RightDrawer
        open={openDrawer}
        onClose={() =>
          setOpenDrawer(false)
        }
        title="Create Company"
      >
        <CompanyForm />
      </RightDrawer>
    </Layout>
  );
}