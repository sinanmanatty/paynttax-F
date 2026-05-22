// pages/creation/UnitPage.tsx

import { useState } from "react";

import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import RightDrawer from "../../components/common/RightDrawer";

import { unitData } from "../../data/creations/unitData.ts";
import { unitColumns } from "../../components/creation/unitColumns";

import type { Unit } from "../../types/creationTable";

import UnitForm from "../../components/creation/unitiForm";

// ✅ REUSABLE FILTER HOOK
import { useTableFilter } from "../../components/hooks/useTableFilter";

export default function UnitPage() {
  const [openDrawer, setOpenDrawer] =
    useState(false);

  // ✅ TABLE FILTER
  const {
    filteredData,
    applyFilter,
  } = useTableFilter(unitData);

  // ✅ FILTER OPTIONS
  const filterColumns = unitColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type="unit" />

        <MineWhiteBody>
          {/* HEADER */}
          <BillingHeaderCard
            type="unit"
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
            <NormalTable<Unit>
              columns={unitColumns}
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
        title="Create Unit"
      >
        <UnitForm />
      </RightDrawer>
    </Layout>
  );
}