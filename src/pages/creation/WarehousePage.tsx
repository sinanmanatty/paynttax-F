// pages/creation/WarehousePage.tsx

import { useState } from "react";

import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import RightDrawer from "../../components/common/RightDrawer";

import { warehouseData } from "../../data/creations/warehouseData";
import { warehouseColumns } from "../../components/creation/warehouseColumns";

import type { Warehouse } from "../../types/creationTable";

import WarehouseForm from "../../components/creation/WarehouseForm";

import { useTableFilter } from "../../components/hooks/useTableFilter";
import { usePrintModal } from "../../context/PrintModalContext";

export default function WarehousePage() {
  const [openDrawer, setOpenDrawer] = useState(false);
  const { openPrintForm } = usePrintModal();

  const { filteredData, applyFilter } = useTableFilter(warehouseData);

  const filterColumns = warehouseColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  const handlePrintClick = () => {
    openPrintForm("warehouse", {
      title: "Warehouses",
      columns: filterColumns,
      rows: filteredData,
    });
  };

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type="warehouse" />

        <MineWhiteBody>
          <BillingHeaderCard
            type="warehouse"
            onCreateClick={() => setOpenDrawer(true)}
            onPrintClick={handlePrintClick}
          />

          <SearchAndNavigateRow
            columns={filterColumns}
            onFilter={(filters) => applyFilter(filters)}
          />

          <div className="p-4">
            <NormalTable<Warehouse>
              columns={warehouseColumns}
              data={filteredData}
              pagination={true}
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