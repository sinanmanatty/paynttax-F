import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/CreationTable";
import { useState } from "react";
import RightDrawer from "../../components/common/RightDrawer";

import { bankData } from "../../data/bankData";
import { bankColumns } from "../../components/creation/bankColumns";
import type { Bank } from "../../types/creationTable";
import BankForm from "../../components/creation/BankForm";

export default function BankPage() {
  const [openDrawer, setOpenDrawer] = useState(false);

  return (
    <Layout>
      <div className="p-4 space-y-3">

        <Breadcrumb type="bank" />

        <MineWhiteBody>

          {/* HEADER */}
          <BillingHeaderCard
            type="bank"
            onCreateClick={() => setOpenDrawer(true)}
          />

          {/* SEARCH */}
          <SearchAndNavigateRow />

          {/* TABLE */}
          <div className="p-4">
            <NormalTable<Bank>
              columns={bankColumns}
              data={bankData}
            />
          </div>

        </MineWhiteBody>

      </div>

      {/* DRAWER */}
      <RightDrawer
        open={openDrawer}
        onClose={() => setOpenDrawer(false)}
        title="Create Bank"
      >
        <BankForm />
      </RightDrawer>

    </Layout>
  );
}