// pages/creation/BankPage.tsx

import { useState } from "react";

import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import RightDrawer from "../../components/common/RightDrawer";

import { bankData } from "../../data/creations/bankData";
import { bankColumns } from "../../components/creation/bankColumns";

import type { Bank } from "../../types/creationTable";

import BankForm from "../../components/creation/BankForm";

// ✅ USE REUSABLE HOOK
import { useTableFilter } from "../../components/hooks/useTableFilter";

export default function BankPage() {
  const [openDrawer, setOpenDrawer] =
    useState(false);

  // ✅ TABLE FILTER HOOK
  const {
    filteredData,
    applyFilter,
  } = useTableFilter(bankData);

  // ✅ FILTER OPTIONS
  const filterColumns = bankColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type="bank" />

        <MineWhiteBody>
          {/* HEADER */}
          <BillingHeaderCard
            type="bank"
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
            <NormalTable<Bank>
              columns={bankColumns}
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
        title="Create Bank"
      >
        <BankForm />
      </RightDrawer>
    </Layout>
  );
}