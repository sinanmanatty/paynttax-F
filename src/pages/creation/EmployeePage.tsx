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
import { useTableFilter } from "../../components/hooks/useTableFilter";
import { usePrintModal } from "../../context/PrintModalContext";

export default function EmployeePage() {
  const [openDrawer, setOpenDrawer] = useState(false);

  const { openPrintForm } = usePrintModal();

  const { filteredData, applyFilter } = useTableFilter(employeeData);

  const filterColumns = employeeColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  const handlePrintEmployees = () => {
    openPrintForm("employee", {
      title: "Employees",
      columns: filterColumns,
      rows: filteredData,
    });
  };

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type="employee" />

        <MineWhiteBody>
          <BillingHeaderCard
            type="employee"
            onCreateClick={() => setOpenDrawer(true)}
            onPrintClick={handlePrintEmployees}
          />

          <div className="border-b border-gray-200 p-4">
            <CreditSummaryCards type="employee" />
          </div>

          <SearchAndNavigateRow
            columns={filterColumns}
            onFilter={(filters) => applyFilter(filters)}
          />

          <div className="space-y-4 p-4">
            <NormalTable<Employee>
              columns={employeeColumns}
              data={filteredData}
              pagination={true}
            />
          </div>
        </MineWhiteBody>
      </div>

      <RightDrawer
        open={openDrawer}
        onClose={() => setOpenDrawer(false)}
        title="Create Employee"
      >
        <EmployeeForm />
      </RightDrawer>
    </Layout>
  );
}