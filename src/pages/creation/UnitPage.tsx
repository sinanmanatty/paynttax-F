import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/CreationTable.tsx";
import { useState } from "react";
import RightDrawer from "../../components/common/RightDrawer";

import { unitData } from "../../data/unitData.ts";
import { unitColumns } from "../../components/creation/unitColumns";
import type { Unit } from "../../types/creationTable.ts";
import UnitForm from "../../components/creation/unitiForm";

export default function UnitPage() {
  const [openDrawer, setOpenDrawer] = useState(false);

  return (
    <Layout>
      <div className="p-4 space-y-3">

        <Breadcrumb type="unit" />

        <MineWhiteBody>

          <BillingHeaderCard
            type="unit"
            onCreateClick={() => setOpenDrawer(true)}
          />

          <SearchAndNavigateRow />

          <div className="p-4">
            <NormalTable<Unit>
              columns={unitColumns}
              data={unitData}
            />
          </div>

        </MineWhiteBody>

      </div>

      <RightDrawer
        open={openDrawer}
        onClose={() => setOpenDrawer(false)}
        title="Create Unit"
      >
        <UnitForm />
      </RightDrawer>

    </Layout>
  );
}