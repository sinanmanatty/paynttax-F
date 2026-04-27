import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/CreationTable";
import { useState } from "react";
import RightDrawer from "../../components/common/RightDrawer";

import { ledgerData } from "../../data/ledgerData";
import { ledgerColumns } from "../../components/creation/ledgerColumns";
import type { Ledger } from "../../types/creationTable";
import LedgerForm from "../../components/creation/LedgerForm"

export default function LedgerPage() {
  const [openDrawer, setOpenDrawer] = useState(false);

  return (
    <Layout>
      <div className="p-4 space-y-3">

        <Breadcrumb type="ledger" />

        <MineWhiteBody>

          <BillingHeaderCard
            type="ledger"
            onCreateClick={() => setOpenDrawer(true)}
          />

          <SearchAndNavigateRow />

          <div className="p-4">
            <NormalTable<Ledger>
              columns={ledgerColumns}
              data={ledgerData}
            />
          </div>

        </MineWhiteBody>

      </div>

      <RightDrawer
        open={openDrawer}
        onClose={() => setOpenDrawer(false)}
        title="Create Ledger"
      >
        <LedgerForm />
      </RightDrawer>

    </Layout>
  );
}