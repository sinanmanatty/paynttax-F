// pages/creation/AccountGroupPage.tsx

import { useState } from "react";

import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import RightDrawer from "../../components/common/RightDrawer";

import { accountGroupData } from "../../data/creations/accountGroupData";
import { accountGroupColumns } from "../../components/creation/accountGroupColumns";

import type { AccountGroup } from "../../types/creationTable";

import AccountGroupForm from "../../components/creation/AccountGroupForm";

import { useTableFilter } from "../../components/hooks/useTableFilter";
import { usePrintModal } from "../../context/PrintModalContext";

export default function AccountGroupPage() {
  const [openDrawer, setOpenDrawer] = useState(false);
  const { openPrintForm } = usePrintModal();

  const { filteredData, applyFilter } = useTableFilter(accountGroupData);

  const filterColumns = accountGroupColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  const handlePrintClick = () => {
    openPrintForm("account_group", {
      title: "Account Groups",
      columns: filterColumns,
      rows: filteredData,
    });
  };

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type="account_group" />

        <MineWhiteBody>
          <BillingHeaderCard
            type="account_group"
            onCreateClick={() => setOpenDrawer(true)}
            onPrintClick={handlePrintClick}
          />

          <SearchAndNavigateRow
            columns={filterColumns}
            onFilter={(filters) => applyFilter(filters)}
          />

          <div className="p-4">
            <NormalTable<AccountGroup>
              columns={accountGroupColumns}
              data={filteredData}
              pagination={true}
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