// pages/creation/EmployeePage.tsx

import { useState } from "react";

import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import CreditSummaryCards from "../../components/Billing/CreditSummaryCards";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import RightDrawer from "../../components/common/RightDrawer";

import { employeeData } from "../../data/creations/employeeData";

import { employeeColumns } from "../../components/creation/employeeColumns";

import type { Employee } from "../../types/creationTable";

import EmployeeForm from "../../components/creation/employeeForm";

// ✅ REUSABLE FILTER HOOK
import { useTableFilter } from "../../components/hooks/useTableFilter";

export default function EmployeePage() {
  const [openDrawer, setOpenDrawer] =
    useState(false);

  // ✅ TABLE FILTER
  const {
    filteredData,
    applyFilter,
  } = useTableFilter(employeeData);

  // ✅ FILTER OPTIONS
  const filterColumns = employeeColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type="employee" />

        <MineWhiteBody>
          {/* HEADER */}
          <BillingHeaderCard
            type="employee"
            onCreateClick={() =>
              setOpenDrawer(true)
            }
          />

          {/* CARDS */}
          <div className="p-4 border-b border-gray-200">
            <CreditSummaryCards
              type="employee"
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
            <NormalTable<Employee>
              columns={employeeColumns}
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
        title="Create Employee"
      >
        <EmployeeForm />
      </RightDrawer>
    </Layout>
  );
}