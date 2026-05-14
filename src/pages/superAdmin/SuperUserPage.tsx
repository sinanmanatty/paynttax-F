import { useState } from "react";

import Layout from "../../components/layout/Layout";

import Breadcrumb from "../../components/common/Breadcrumb";

import MineWhiteBody from "../../components/common/mineWhiteBody";

import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";

import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";

import NormalTable from "../../components/Billing/NormalTable";

import RightDrawer from "../../components/common/RightDrawer";

import { useTableFilter } from "../../components/hooks/useTableFilter";

import { superUserColumns } from "../../components/super-admin/superUserColumns";

import { superUserData } from "../../data/super-admin/superUserData";

import SuperUserForm from "../../components/super-admin/SuperUserForm";

export default function SuperUsersPage() {

  const [openDrawer, setOpenDrawer] =
    useState(false);

  const {
    filteredData,
    applyFilter,
  } = useTableFilter(superUserData);

  const filterColumns = superUserColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  return (
    <Layout>

      <div className="space-y-3">

        <Breadcrumb type="super_user" />

        <MineWhiteBody>

          {/* HEADER */}
          <BillingHeaderCard
            type="super_user"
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
              columns={superUserColumns}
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
        title="Create Super User"
      >
        <SuperUserForm />
      </RightDrawer>

    </Layout>
  );
}