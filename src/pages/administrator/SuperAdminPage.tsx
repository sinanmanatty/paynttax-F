import { useState } from "react";

import Layout from "../../components/layout/Layout";

import Breadcrumb from "../../components/common/Breadcrumb";

import MineWhiteBody from "../../components/common/mineWhiteBody";

import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";

import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";

import NormalTable from "../../components/Billing/NormalTable";

import RightDrawer from "../../components/common/RightDrawer";

import { useTableFilter } from "../../components/hooks/useTableFilter";

import { superAdminColumns } from "../../components/administrator/superAdminColumns";

import { superAdminData } from "../../data/administrator/superAdminData";

import SuperAdminForm from "../../components/administrator/SuperAdminForm";

export default function SuperAdminPage() {

  const [openDrawer, setOpenDrawer] =
    useState(false);

  const {
    filteredData,
    applyFilter,
  } = useTableFilter(superAdminData);

  const filterColumns = superAdminColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  return (
    <Layout>

      <div className="space-y-3">

        <Breadcrumb type="Super_Admin" />

        <MineWhiteBody>

          {/* HEADER */}
          <BillingHeaderCard
            type="Super_Admin"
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
              columns={superAdminColumns}
              data={filteredData}
              pagination={true}

              actions={{
                edit: true,
                delete: true,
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
        title="Create Super Admin"
      >
        <SuperAdminForm />
      </RightDrawer>

    </Layout>
  );
}