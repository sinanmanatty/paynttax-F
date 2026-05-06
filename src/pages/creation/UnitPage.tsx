import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable.tsx";
import { useState } from "react";
import RightDrawer from "../../components/common/RightDrawer";

import { unitData } from "../../data/creations/unitData.ts";
import { unitColumns } from "../../components/creation/unitColumns";
import type { Unit } from "../../types/creationTable.ts";
import UnitForm from "../../components/creation/unitiForm";

export default function UnitPage() {
  const [openDrawer, setOpenDrawer] = useState(false);
  const [filteredData, setFilteredData] = useState(unitData);

  const filterColumns = unitColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  const handleFilter = (filters: any) => {
    if (!filters) {
      setFilteredData(unitData);
      return;
    }

    let result = [...unitData];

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

        <Breadcrumb type="unit" />

        <MineWhiteBody>

          <BillingHeaderCard
            type="unit"
            onCreateClick={() => setOpenDrawer(true)}
          />

          <SearchAndNavigateRow
            columns={filterColumns}
            onFilter={handleFilter} />

          <div className="p-4">
            <NormalTable<Unit>
              columns={filterColumns}
              data={filteredData}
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