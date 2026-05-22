// pages/creation/CounterPage.tsx

import { useState } from "react";

import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import RightDrawer from "../../components/common/RightDrawer";

import { counterData } from "../../data/creations/counterData";

import { counterColumns } from "../../components/creation/counterColumns";

import type { Counter } from "../../types/creationTable";

import CounterForm from "../../components/creation/CounterForm";

// ✅ REUSABLE FILTER HOOK
import { useTableFilter } from "../../components/hooks/useTableFilter";

export default function CounterPage() {
  const [openDrawer, setOpenDrawer] =
    useState(false);

  // ✅ TABLE FILTER
  const {
    filteredData,
    applyFilter,
  } = useTableFilter(counterData);

  // ✅ FILTER OPTIONS
  const filterColumns = counterColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type="counter" />

        <MineWhiteBody>
          {/* HEADER */}
          <BillingHeaderCard
            type="counter"
            onCreateClick={() =>
              setOpenDrawer(true)
            }
          />

          {/* SEARCH */}
          <SearchAndNavigateRow
            columns={filterColumns}
            onFilter={(filters) =>
              applyFilter(filters)
            }
          />

          {/* TABLE */}
          <div className="p-4">
            <NormalTable<Counter>
              columns={counterColumns}
              data={filteredData}
              pagination={true}
            />
          </div>
        </MineWhiteBody>
      </div>

      {/* DRAWER */}
      <RightDrawer
        open={openDrawer}
        onClose={() =>
          setOpenDrawer(false)
        }
        title="Create Counter"
      >
        <CounterForm />
      </RightDrawer>
    </Layout>
  );
}