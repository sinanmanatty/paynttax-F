// pages/creation/CustomerPage.tsx

import { useState } from "react";

import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import CreditSummaryCards from "../../components/Billing/CreditSummaryCards";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import RightDrawer from "../../components/common/RightDrawer";

import { customerData } from "../../data/creations/customerData";

import type { Customer } from "../../types/creationTable";

import { customerColumns } from "../../components/creation/customerColumns";

import CustomerForm from "../../components/creation/CustomerForm";

// ✅ REUSABLE FILTER HOOK
import { useTableFilter } from "../../components/hooks/useTableFilter";

export default function CustomerPage() {
  const [openDrawer, setOpenDrawer] =
    useState(false);

  // ✅ TABLE FILTER
  const {
    filteredData,
    applyFilter,
  } = useTableFilter(customerData);

  // ✅ FILTER OPTIONS
  const filterColumns = customerColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type="customer" />

        <MineWhiteBody>
          {/* HEADER */}
          <BillingHeaderCard
            type="customer"
            onCreateClick={() =>
              setOpenDrawer(true)
            }
          />

          {/* CARDS */}
          <div className="p-4 border-b border-gray-200">
            <CreditSummaryCards
              type="customer"
            />
          </div>

          {/* SEARCH */}
          <SearchAndNavigateRow
            columns={filterColumns}
            onFilter={(filters) =>
              applyFilter(filters)
            }
          />

          {/* TABLE */}
          <div className="p-4 space-y-4">
            <NormalTable<Customer>
              columns={customerColumns}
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
        title="Create Customer"
      >
        <CustomerForm />
      </RightDrawer>
    </Layout>
  );
}