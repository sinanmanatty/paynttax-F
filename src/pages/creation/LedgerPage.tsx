import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import { useState } from "react";
import RightDrawer from "../../components/common/RightDrawer";

import { ledgerData } from "../../data/creations/ledgerData";
import { ledgerColumns } from "../../components/creation/ledgerColumns";
import type { Ledger } from "../../types/creationTable";
import LedgerForm from "../../components/creation/LedgerForm"

export default function LedgerPage() {
  const [openDrawer, setOpenDrawer] = useState(false);
  // ✅ FIXED
  const [filteredData, setFilteredData] = useState(ledgerData);

  const filterColumns = ledgerColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  const handleFilter = (filters: any) => {
    if (!filters) {
      setFilteredData(ledgerData);
      return;
    }

    let result = [...ledgerData];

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

        <Breadcrumb type="ledger" />

        <MineWhiteBody>

          <BillingHeaderCard
            type="ledger"
            onCreateClick={() => setOpenDrawer(true)}
          />

          <SearchAndNavigateRow
            columns={filterColumns}
            onFilter={handleFilter}
          />

          <div className="p-4">
            <NormalTable<Ledger>
              columns={filterColumns}
              data={filteredData}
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