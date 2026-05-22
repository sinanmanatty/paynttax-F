// pages/inventory/AddProductPage.tsx

import { useState } from "react";

import RightDrawer from "../../components/common/RightDrawer";

import ItemForm from "../../components/creation/ItemForm";

import MineWhiteBody from "../../components/common/mineWhiteBody";

import Breadcrumb from "../../components/common/Breadcrumb";

import ModuleTabs from "../../components/common/ModuleTabs";

import Layout from "../../components/layout/Layout";

import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";

import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";

import NormalTable from "../../components/Billing/NormalTable";

import { AddItemColumns } from "../../components/columns/AddItem";

import { addItemData } from "../../data/itemData";

// ✅ REUSABLE FILTER HOOK
import { useTableFilter } from "../../components/hooks/useTableFilter";

export default function AddProductPage() {

  const [openDrawer, setOpenDrawer] =
    useState(false);

  // ✅ TABLE FILTER
  const {
    filteredData,
    applyFilter,
  } = useTableFilter(addItemData);

  // ✅ FILTER COLUMNS
  const filterColumns =
    AddItemColumns
      .filter(
        (col) => col.key && col.label
      )
      .map((col) => ({
        key: col.key as string,
        label: col.label as string,
      }));

  return (
    <Layout>
      <div className="space-y-2">

        <Breadcrumb type="add_product" />

        <ModuleTabs type="inventory" />

        <MineWhiteBody>

          {/* HEADER */}
          <BillingHeaderCard
            type="add_product"
            onCreateClick={() =>
              setOpenDrawer(true)
            }
          />

          {/* SEARCH */}
          <SearchAndNavigateRow
            columns={filterColumns}
            onFilter={(filters) =>
              applyFilter({
                ...filters,

                // ✅ CHANGE THIS
                // your item date field
                dateKey: "date",
              })
            }
          />

          {/* TABLE */}
          <div className="p-4 space-y-4">

            <NormalTable
              columns={AddItemColumns}
              data={filteredData}
              expandable
              pagination={true}
              actions={{
                print: true,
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
        title="Create Item"
      >
        <ItemForm />
      </RightDrawer>

    </Layout>
  );
}