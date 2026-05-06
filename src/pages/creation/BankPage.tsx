import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import { useState } from "react";
import RightDrawer from "../../components/common/RightDrawer";

import { bankData } from "../../data/creations/bankData";
import { bankColumns } from "../../components/creation/bankColumns";
import type { Bank } from "../../types/creationTable";
import BankForm from "../../components/creation/BankForm";

export default function BankPage() {
  const [openDrawer, setOpenDrawer] = useState(false);

  // ✅ FILTER STATE
  const [filteredData, setFilteredData] = useState(bankData);

  // ✅ BUILD FILTER OPTIONS FROM COLUMNS
  const filterColumns = bankColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  // ✅ FILTER LOGIC
  const handleFilter = (filters: any) => {
    if (!filters) {
      setFilteredData(bankData);
      return;
    }

    let result = [...bankData];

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

        <Breadcrumb type="bank" />

        <MineWhiteBody>

          {/* HEADER */}
          <BillingHeaderCard
            type="bank"
            onCreateClick={() => setOpenDrawer(true)}
          />

          {/* SEARCH */}
          <SearchAndNavigateRow
            columns={bankColumns}
            onFilter={handleFilter}
          />

          {/* TABLE */}
          <div className="p-4">
            <NormalTable<Bank>
              columns={filterColumns}
              data={filteredData}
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