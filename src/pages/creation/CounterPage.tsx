import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/CreationTable";
import { useState } from "react";
import RightDrawer from "../../components/common/RightDrawer";

import { counterData } from "../../data/counterData";
import { counterColumns } from "../../components/creation/counterColumns";
import type { Counter } from "../../types/creationTable";
import CounterForm from "../../components/creation/CounterForm";

export default function CounterPage() {
  const [openDrawer, setOpenDrawer] = useState(false);

  return (
    <Layout>
      <div className="p-4 space-y-3">

        <Breadcrumb type="counter" />

        <MineWhiteBody>

          <BillingHeaderCard
            type="counter"
            onCreateClick={() => setOpenDrawer(true)}
          />

          <SearchAndNavigateRow />

          <div className="p-4">
            <NormalTable<Counter>
              columns={counterColumns}
              data={counterData}
            />
          </div>

        </MineWhiteBody>

      </div>

      <RightDrawer
        open={openDrawer}
        onClose={() => setOpenDrawer(false)}
        title="Create Counter"
      >
        <CounterForm />
      </RightDrawer>

    </Layout>
  );
}