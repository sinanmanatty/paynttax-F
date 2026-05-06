import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import { useState } from "react";
import RightDrawer from "../../components/common/RightDrawer";

import { accountGroupData } from "../../data/creations/accountGroupData";
import { accountGroupColumns } from "../../components/creation/accountGroupColumns";
import type { AccountGroup } from "../../types/creationTable";
import AccountGroupForm from "../../components/creation/AccountGroupForm";

export default function AccountGroupPage() {
  const [openDrawer, setOpenDrawer] = useState(false);

  // ✅ FILTER STATE
  const [filteredData, setFilteredData] = useState(accountGroupData);

  // ✅ BUILD FILTER OPTIONS FROM COLUMNS
  const filterColumns = accountGroupColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  // ✅ FILTER LOGIC
  const handleFilter = (filters: any) => {
    if (!filters) {
      setFilteredData(accountGroupData);
      return;
    }

    let result = [...accountGroupData];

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

        <Breadcrumb type="account_group" />

        <MineWhiteBody>

          <BillingHeaderCard
            type="account_group"
            onCreateClick={() => setOpenDrawer(true)}
          />

          <SearchAndNavigateRow
            columns={accountGroupColumns}
            onFilter={handleFilter}
          />

          <div className="p-4">
            <NormalTable<AccountGroup>
              columns={filterColumns}
              data={filteredData}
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