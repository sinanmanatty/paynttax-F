import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import CreditSummaryCards from "../../components/Billing/CreditSummaryCards";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import { useState } from "react";
import RightDrawer from "../../components/common/RightDrawer";

import { employeeData } from "../../data/creations/employeeData";
import { employeeColumns } from "../../components/creation/employeeColumns";
import type { Employee } from "../../types/creationTable";
import EmployeeForm from "../../components/creation/employeeForm";

export default function EmployeePage() {
  const [openDrawer, setOpenDrawer] = useState(false);
  const [filteredData, setFilteredData] = useState(employeeData);

  const filterColumns = employeeColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  const handleFilter = (filters: any) => {
    if (!filters) {
      setFilteredData(employeeData);
      return;
    }

    let result = [...employeeData];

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

        <Breadcrumb type="employee" />

        <MineWhiteBody>

          {/* HEADER */}
          <BillingHeaderCard
            type="employee"
            onCreateClick={() => setOpenDrawer(true)}
          />

          {/* CARDS */}
          <div className="p-4 border-b border-gray-200">
            <CreditSummaryCards type={"employee"} />
          </div>

          {/* SEARCH */}
          <SearchAndNavigateRow
            columns={filterColumns}
            onFilter={handleFilter}
          />

          {/* TABLE */}
          <div className="p-4 space-y-4">
            <NormalTable<Employee>
              columns={filterColumns}
              data={filteredData}
            />
          </div>

        </MineWhiteBody>

      </div>

      {/* DRAWER */}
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