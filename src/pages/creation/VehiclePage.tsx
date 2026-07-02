// pages/creation/VehiclePage.tsx

import { useState } from "react";

import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import RightDrawer from "../../components/common/RightDrawer";

import { vehicleData } from "../../data/creations/vehicleData";
import { vehicleColumns } from "../../components/creation/vehicleColumns";

import type { Vehicle } from "../../types/creationTable";

import VehicleForm from "../../components/creation/VehicleForm";

import { useTableFilter } from "../../components/hooks/useTableFilter";
import { usePrintModal } from "../../context/PrintModalContext";

export default function VehiclePage() {
  const [openDrawer, setOpenDrawer] = useState(false);
  const { openPrintForm } = usePrintModal();

  const { filteredData, applyFilter } = useTableFilter(vehicleData);

  const filterColumns = vehicleColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  const handlePrintClick = () => {
    openPrintForm("vehicle", {
      title: "Vehicles",
      columns: filterColumns,
      rows: filteredData,
    });
  };

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type="vehicle" />

        <MineWhiteBody>
          <BillingHeaderCard
            type="vehicle"
            onCreateClick={() => setOpenDrawer(true)}
            onPrintClick={handlePrintClick}
          />

          <SearchAndNavigateRow
            columns={filterColumns}
            onFilter={(filters) => applyFilter(filters)}
          />

          <div className="p-4">
            <NormalTable<Vehicle>
              columns={vehicleColumns}
              data={filteredData}
              pagination={true}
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