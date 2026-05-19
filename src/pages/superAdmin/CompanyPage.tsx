import { useState } from "react";

import Layout from "../../components/layout/Layout";

import Breadcrumb from "../../components/common/Breadcrumb";

import MineWhiteBody from "../../components/common/mineWhiteBody";

import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";

import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";

import NormalTable from "../../components/Billing/NormalTable";

import RightDrawer from "../../components/common/RightDrawer";

import { useTableFilter } from "../../components/hooks/useTableFilter";

import { companyColumns } from "../../components/superAdmin/companyColumns";

import { companyData } from "../../data/superAdmin/companyData";

import CompanyForm from "../../components/superAdmin/CompanyForm";

export default function CompanyPage() {

  const [openDrawer, setOpenDrawer] =
    useState(false);

  const [drawerMode, setDrawerMode] =
    useState<"create" | "edit">(
      "create"
    );

  const [selectedCompany, setSelectedCompany] =
    useState<any>(null);

  // FILTER
  const {
    filteredData,
    applyFilter,
  } = useTableFilter(companyData);

  // CREATE COMPANY
  const handleCreateCompany = () => {

    setDrawerMode("create");

    setSelectedCompany(null);

    setOpenDrawer(true);
  };

  // EDIT COMPANY
  const handleEditCompany = (
    company: any
  ) => {

    setDrawerMode("edit");

    setSelectedCompany(company);

    setOpenDrawer(true);
  };

  // FILTER OPTIONS
  const filterColumns = companyColumns
    .filter(
      (col) =>
        col.key && col.label
    )
    .map((col) => ({
      key: col.key as string,

      label: col.label as string,
    }));

  return (
    <Layout>

      <div className="space-y-3">

        {/* BREADCRUMB */}
        <Breadcrumb type="SA_company" />

        <MineWhiteBody>

          {/* HEADER */}
          <BillingHeaderCard
            type="SA_company"
            onCreateClick={
              handleCreateCompany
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
          <div className="px-4 pt-2 pb-4">

            <NormalTable
              columns={companyColumns}
              data={filteredData}

              pagination

              actions={{
                edit: true,
                delete: true,
              }}

              onActionClick={(
                type,
                row
              ) => {

                if (
                  type === "edit"
                ) {

                  handleEditCompany(
                    row
                  );
                }
              }}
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
        title={
          drawerMode === "create"
            ? "Create Company"
            : "Edit Company"
        }
        submitLabel={
          drawerMode === "create"
            ? "CREATE"
            : "UPDATE"
        }
        onSubmit={() => {

          setOpenDrawer(false);
        }}
      >

        <CompanyForm
          mode={drawerMode}
          initialData={selectedCompany}
        />

      </RightDrawer>

    </Layout>
  );
}