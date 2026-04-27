import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/CreationTable";
import { useState } from "react";
import RightDrawer from "../../components/common/RightDrawer";

import { warehouseData } from "../../data/warehouseData";
import { warehouseColumns } from "../../components/creation/warehouseColumns";
import type { Warehouse } from "../../types/creationTable";
import WarehouseForm from "../../components/creation/WarehouseForm";

export default function WarehousePage() {
  const [openDrawer, setOpenDrawer] = useState(false);

  return (
    <Layout>
      <div className="p-4 space-y-3">

        <Breadcrumb type="warehouse" />

        <MineWhiteBody>

          <BillingHeaderCard
            type="warehouse"
            onCreateClick={() => setOpenDrawer(true)}
          />

          <SearchAndNavigateRow />

          <div className="p-4">
            <NormalTable<Warehouse>
              columns={warehouseColumns}
              data={warehouseData}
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