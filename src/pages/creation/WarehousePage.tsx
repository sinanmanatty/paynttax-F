import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import { useState } from "react";
import RightDrawer from "../../components/common/RightDrawer";

import { warehouseData } from "../../data/creations/warehouseData";
import { warehouseColumns } from "../../components/creation/warehouseColumns";
import type { Warehouse } from "../../types/creationTable";
import WarehouseForm from "../../components/creation/WarehouseForm";

export default function WarehousePage() {
  const [openDrawer, setOpenDrawer] = useState(false);

  // ✅ FILTER STATE
  const [filteredData, setFilteredData] = useState(warehouseData);

  // ✅ BUILD FILTER OPTIONS FROM COLUMNS
  const filterColumns = warehouseColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  // ✅ FILTER LOGIC
  const handleFilter = (filters: any) => {
    if (!filters) {
      setFilteredData(warehouseData);
      return;
    }

    let result = [...warehouseData];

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
      <div className="space-y-3">

        <Breadcrumb type="warehouse" />

        <MineWhiteBody>

          <BillingHeaderCard
            type="warehouse"
            onCreateClick={() => setOpenDrawer(true)}
          />

          {/* 🔥 UPDATED SEARCH */}
          <SearchAndNavigateRow
            columns={filterColumns}
            onFilter={handleFilter}
          />

          <div className="p-4">
            <NormalTable<Warehouse>
              columns={warehouseColumns}
              data={filteredData}   // ✅ USE FILTERED DATA
            />
          </div>

        </MineWhiteBody>

      </div>

      <RightDrawer
        open={openDrawer}
        onClose={() => setOpenDrawer(false)}
        title="Create Warehouse"
      >
        <WarehouseForm />
      </RightDrawer>

    </Layout>
  );
}