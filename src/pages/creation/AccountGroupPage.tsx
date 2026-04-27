import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/CreationTable";
import { useState } from "react";
import RightDrawer from "../../components/common/RightDrawer";

import { accountGroupData } from "../../data/accountGroupData";
import { accountGroupColumns } from "../../components/creation/accountGroupColumns";
import type { AccountGroup } from "../../types/creationTable";
import AccountGroupForm from "../../components/creation/AccountGroupForm";

export default function AccountGroupPage() {
  const [openDrawer, setOpenDrawer] = useState(false);

  return (
    <Layout>
      <div className="p-4 space-y-3">

        <Breadcrumb type="account_group" />

        <MineWhiteBody>

          <BillingHeaderCard
            type="account_group"
            onCreateClick={() => setOpenDrawer(true)}
          />

          <SearchAndNavigateRow />

          <div className="p-4">
            <NormalTable<AccountGroup>
              columns={accountGroupColumns}
              data={accountGroupData}
            />
          </div>

        </MineWhiteBody>

      </div>

      <RightDrawer
        open={openDrawer}
        onClose={() => setOpenDrawer(false)}
        title="Create Account Group"
      >
        <AccountGroupForm />
      </RightDrawer>

    </Layout>
  );
}