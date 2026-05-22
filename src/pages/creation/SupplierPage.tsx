// pages/creation/SupplierPage.tsx

import { useState } from "react";

import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import CreditSummaryCards from "../../components/Billing/CreditSummaryCards";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import RightDrawer from "../../components/common/RightDrawer";

import { supplierData } from "../../data/creations/supplierData";

import type { Supplier } from "../../types/creationTable";

import { supplierColumns } from "../../components/creation/supplierColumns";

import CustomerForm from "../../components/creation/CustomerForm";

// ✅ REUSABLE FILTER HOOK
import { useTableFilter } from "../../components/hooks/useTableFilter";

export default function SupplierPage() {
  const [openDrawer, setOpenDrawer] =
    useState(false);

  // ✅ TABLE FILTER
  const {
    filteredData,
    applyFilter,
  } = useTableFilter(supplierData);

  // ✅ FILTER OPTIONS
  const filterColumns = supplierColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type="supplier" />

        <MineWhiteBody>
          {/* HEADER */}
          <BillingHeaderCard
            type="supplier"
            onCreateClick={() =>
              setOpenDrawer(true)
            }
          />

          {/* CARDS */}
          <div className="p-4 border-b border-gray-200">
            <CreditSummaryCards
              type="supplier"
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
            <NormalTable<Supplier>
              columns={supplierColumns}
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
        title="Create Supplier"
      >
        <CustomerForm />
      </RightDrawer>
    </Layout>
  );
}