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

export default function AddProductPage() {
  const [openDrawer, setOpenDrawer] = useState(false);

  // ✅ FILTER STATE
  const [filteredData, setFilteredData] = useState(addItemData);

  // ✅ BUILD FILTER OPTIONS FROM COLUMNS
  const filterColumns = AddItemColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  // ✅ FILTER LOGIC
  const handleFilter = (filters: any) => {
    if (!filters) {
      setFilteredData(addItemData);
      return;
    }

    let result = [...addItemData];

    // 🔍 TEXT FILTER
    if (filters.type && filters.value) {
      result = result.filter((item: any) =>
        item[filters.type]
          ?.toString()
          .toLowerCase()
          .includes(filters.value.toLowerCase())
      );
    }

    setFilteredData(result);
  };

  return (
    <Layout>
      <div className=" space-y-2">

        <Breadcrumb type="add_product" />
        <ModuleTabs type="inventory" />

        <MineWhiteBody>

          {/* HEADER */}
          <BillingHeaderCard
            type="add_product"
            onCreateClick={() => setOpenDrawer(true)}
          />

          {/* 🔥 UPDATED SEARCH */}
          <SearchAndNavigateRow
            columns={filterColumns}
            onFilter={handleFilter}
            showDate
          />

          <div className="p-4 space-y-4">

            {/* 🔥 NEW TABLE */}
            <NormalTable
              columns={AddItemColumns}
              data={filteredData}
              expandable
              actions={{ print: true, edit: true, delete: true }}
            />

          </div>

        </MineWhiteBody>
      </div>

      {/* DRAWER */}
      <RightDrawer
        open={openDrawer}
        onClose={() => setOpenDrawer(false)}
        title="Create Item"
      >
        <ItemForm />
      </RightDrawer>

    </Layout>
  );
}