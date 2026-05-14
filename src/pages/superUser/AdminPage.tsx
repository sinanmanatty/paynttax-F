import { useState } from "react";

import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import MineWhiteBody from "../../components/common/mineWhiteBody";

import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";

import RightDrawer from "../../components/common/RightDrawer";

import AdminForm from "../../components/super-user/AdminForm";

import { adminColumns } from "../../components/super-user/adminColumns";

import { adminData } from "../../data/super-user/adminData";

import { useTableFilter } from "../../components/hooks/useTableFilter";

export default function AdminPage() {
  const [openDrawer, setOpenDrawer] =
    useState(false);

  // FILTER
  const {
    filteredData,
    applyFilter,
  } = useTableFilter(adminData);

  // FILTER OPTIONS
  const filterColumns = adminColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  return (
    <Layout>
      <div className="space-y-3">

        {/* BREADCRUMB */}
        <Breadcrumb type="admin" />

        <MineWhiteBody>

          {/* HEADER */}
          <BillingHeaderCard
            type="admin"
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
              columns={adminColumns}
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
        title="Create Admin"
      >
        <AdminForm />
      </RightDrawer>
    </Layout>
  );
}