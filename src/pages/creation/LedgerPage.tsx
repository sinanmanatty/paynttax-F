// pages/creation/LedgerPage.tsx

import { useState } from "react";

import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import RightDrawer from "../../components/common/RightDrawer";

import { ledgerData } from "../../data/creations/ledgerData";

import { ledgerColumns } from "../../components/creation/ledgerColumns";

import type { Ledger } from "../../types/creationTable";

import LedgerForm from "../../components/creation/LedgerForm";

// ✅ REUSABLE FILTER HOOK
import { useTableFilter } from "../../components/hooks/useTableFilter";

export default function LedgerPage() {
  const [openDrawer, setOpenDrawer] =
    useState(false);

  // ✅ TABLE FILTER
  const {
    filteredData,
    applyFilter,
  } = useTableFilter(ledgerData);

  // ✅ FILTER OPTIONS
  const filterColumns = ledgerColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type="ledger" />

        <MineWhiteBody>
          {/* HEADER */}
          <BillingHeaderCard
            type="ledger"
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
            <NormalTable<Ledger>
              columns={ledgerColumns}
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
        title="Create Ledger"
      >
        <LedgerForm />
      </RightDrawer>
    </Layout>
  );
}