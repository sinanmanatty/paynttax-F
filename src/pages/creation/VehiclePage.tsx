import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/CreationTable";
import { useState } from "react";
import RightDrawer from "../../components/common/RightDrawer";

import { vehicleData } from "../../data/vehicleData";
import { vehicleColumns } from "../../components/creation/vehicleColumns";
import type { Vehicle } from "../../types/creationTable";
import VehicleForm from "../../components/creation/VehicleForm";

export default function VehiclePage() {
  const [openDrawer, setOpenDrawer] = useState(false);

  return (
    <Layout>
      <div className="p-4 space-y-3">

        <Breadcrumb type="vehicle" />

        <MineWhiteBody>

          <BillingHeaderCard
            type="vehicle"
            onCreateClick={() => setOpenDrawer(true)}
          />

          <SearchAndNavigateRow />

          <div className="p-4">
            <NormalTable<Vehicle>
              columns={vehicleColumns}
              data={vehicleData}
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