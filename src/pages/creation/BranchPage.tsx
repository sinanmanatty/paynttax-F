import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import { useState } from "react";
import RightDrawer from "../../components/common/RightDrawer";

import { branchData } from "../../data/creations/branchData";
import { branchColumns } from "../../components/creation/branchColumns";
import type { Branch } from "../../types/creationTable";
import BranchForm from "../../components/creation/BranchForm";

export default function BranchPage() {
  const [openDrawer, setOpenDrawer] = useState(false);

  // ✅ FILTER STATE
  const [filteredData, setFilteredData] = useState(branchData);

  // ✅ BUILD FILTER OPTIONS FROM COLUMNS
  const filterColumns = branchColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  // ✅ FILTER LOGIC
  const handleFilter = (filters: any) => {
    if (!filters) {
      setFilteredData(branchData);
      return;
    }

    let result = [...branchData];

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

        <Breadcrumb type="branch" />

        <MineWhiteBody>

          <BillingHeaderCard
            type="branch"
            onCreateClick={() => setOpenDrawer(true)}
          />

          <SearchAndNavigateRow
            columns={filterColumns}
            onFilter={handleFilter}
          />

          <div className="p-4">
            <NormalTable<Branch>
              columns={filterColumns}
              data={filteredData}
            />
          </div>

        </MineWhiteBody>

      </div>

      <RightDrawer
        open={openDrawer}
        onClose={() => setOpenDrawer(false)}
        title="Create Branch"
      >
        <BranchForm />
      </RightDrawer>

    </Layout>
  );
}