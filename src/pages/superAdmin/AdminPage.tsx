import { useState } from "react";

import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import MineWhiteBody from "../../components/common/mineWhiteBody";

import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";

import RightDrawer from "../../components/common/RightDrawer";

import AdminForm from "../../components/superAdmin/AdminForm";

import { adminColumns } from "../../components/superAdmin/adminColumns";

import { adminData } from "../../data/superAdmin/adminData";

import { useTableFilter } from "../../components/hooks/useTableFilter";

export default function AdminPage() {
  const [openDrawer, setOpenDrawer] =
    useState(false);

  const [drawerMode, setDrawerMode] =
    useState<"create" | "edit">(
      "create"
    );

  const [selectedAdmin, setSelectedAdmin] =
    useState<any>(null);

  // FILTER
  const {
    filteredData,
    applyFilter,
  } = useTableFilter(adminData);

  // CREATE ADMIN
  const handleCreateAdmin = () => {
    setDrawerMode("create");

    setSelectedAdmin(null);

    setOpenDrawer(true);
  };

  // EDIT ADMIN
  const handleEditAdmin = (
    admin: any
  ) => {
    setDrawerMode("edit");

    setSelectedAdmin(admin);

    setOpenDrawer(true);
  };

  // FILTER OPTIONS
  const filterColumns = adminColumns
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
        <Breadcrumb type="admin" />

        <MineWhiteBody>

          {/* HEADER */}
          <BillingHeaderCard
            type="admin"
            onCreateClick={
              handleCreateAdmin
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

                  handleEditAdmin(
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
            ? "Create Admin"
            : "Edit Admin"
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
        <AdminForm
          role="superAdmin"
          mode={drawerMode}
          initialData={selectedAdmin}
        />
      </RightDrawer>

    </Layout>
  );
}