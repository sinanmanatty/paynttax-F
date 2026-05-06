import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import { useState } from "react";
import RightDrawer from "../../components/common/RightDrawer";

import { vehicleData } from "../../data/creations/vehicleData";
import { vehicleColumns } from "../../components/creation/vehicleColumns";
import type { Vehicle } from "../../types/creationTable";
import VehicleForm from "../../components/creation/VehicleForm";


export default function VehiclePage() {
  const [openDrawer, setOpenDrawer] = useState(false);

  // ✅ FILTER STATE
  const [filteredData, setFilteredData] = useState(vehicleData);

  // ✅ BUILD FILTER OPTIONS FROM COLUMNS
  const filterColumns = vehicleColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  // ✅ FILTER LOGIC
  const handleFilter = (filters: any) => {
    if (!filters) {
      setFilteredData(vehicleData);
      return;
    }

    let result = [...vehicleData];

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

        <Breadcrumb type="vehicle" />

        <MineWhiteBody>

          <BillingHeaderCard
            type="vehicle"
            onCreateClick={() => setOpenDrawer(true)}
          />


          {/* 🔥 UPDATED SEARCH */}
          <SearchAndNavigateRow
            columns={filterColumns}
            onFilter={handleFilter}
          />
          <div className="p-4">
            <NormalTable<Vehicle>
              columns={vehicleColumns}
              data={filteredData}
            />
          </div>

        </MineWhiteBody>

      </div>

      <RightDrawer
        open={openDrawer}
        onClose={() => setOpenDrawer(false)}
        title="Create Vehicle"
      >
        <VehicleForm />
      </RightDrawer>

    </Layout>
  );
}