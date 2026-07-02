// pages/creation/DepartmentPage.tsx

import { useState } from "react";

import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import RightDrawer from "../../components/common/RightDrawer";

import { departmentData } from "../../data/creations/departmentData";
import { departmentColumns } from "../../components/creation/departmentColumns";

import type { Department } from "../../types/creationTable";

import DepartmentForm from "../../components/creation/DepartmentForm";

import { useTableFilter } from "../../components/hooks/useTableFilter";
import { usePrintModal } from "../../context/PrintModalContext";

export default function DepartmentPage() {
  const [openDrawer, setOpenDrawer] = useState(false);
  const { openPrintForm } = usePrintModal();

  const { filteredData, applyFilter } = useTableFilter(departmentData);

  const filterColumns = departmentColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  const handlePrintClick = () => {
    openPrintForm("department", {
      title: "Departments",
      columns: filterColumns,
      rows: filteredData,
    });
  };

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type="department" />

        <MineWhiteBody>
          <BillingHeaderCard
            type="department"
            onCreateClick={() => setOpenDrawer(true)}
            onPrintClick={handlePrintClick}
          />

          <SearchAndNavigateRow
            columns={filterColumns}
            onFilter={(filters) => applyFilter(filters)}
          />

          <div className="p-4">
            <NormalTable<Department>
              columns={departmentColumns}
              data={filteredData}
              pagination={true}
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