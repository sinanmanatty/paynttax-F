import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import { useState } from "react";
import RightDrawer from "../../components/common/RightDrawer";

import { departmentData } from "../../data/creations/departmentData";
import { departmentColumns } from "../../components/creation/departmentColumns";
import type { Department } from "../../types/creationTable";
import DepartmentForm from "../../components/creation/DepartmentForm";

export default function DepartmentPage() {
  const [openDrawer, setOpenDrawer] = useState(false);
  // ✅ FIXED
  const [filteredData, setFilteredData] = useState(departmentData);

  const filterColumns = departmentColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  const handleFilter = (filters: any) => {
    if (!filters) {
      setFilteredData(departmentData);
      return;
    }

    let result = [...departmentData];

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

        <Breadcrumb type="department" />

        <MineWhiteBody>

          <BillingHeaderCard
            type="department"
            onCreateClick={() => setOpenDrawer(true)}
          />

          <SearchAndNavigateRow
            columns={filterColumns}
            onFilter={handleFilter}
          />

          <div className="p-4">
            <NormalTable<Department>
              columns={filterColumns}
              data={filteredData}
            />
          </div>

        </MineWhiteBody>

      </div>

      <RightDrawer
        open={openDrawer}
        onClose={() => setOpenDrawer(false)}
        title="Create Department"
      >
        <DepartmentForm />
      </RightDrawer>

    </Layout>
  );
}