import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import { useState } from "react";
import RightDrawer from "../../components/common/RightDrawer";

import { categoryData } from "../../data/creations/categoryData";
import { categoryColumns } from "../../components/creation/categoryColumns";
import type { Category } from "../../types/creationTable";
import CategoryForm from "../../components/creation/CategoryForm";

export default function CategoryPage() {
  const [openDrawer, setOpenDrawer] = useState(false);

  // ✅ FILTER STATE
  const [filteredData, setFilteredData] = useState(categoryData);

  // ✅ BUILD FILTER OPTIONS FROM COLUMNS
  const filterColumns = categoryColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({
      key: col.key as string,
      label: col.label as string,
    }));

  // ✅ FILTER LOGIC
  const handleFilter = (filters: any) => {
    if (!filters) {
      setFilteredData(categoryData);
      return;
    }

    let result = [...categoryData];

    // 🔍 TEXT FILTER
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

        <Breadcrumb type="category" />

        <MineWhiteBody>

          <BillingHeaderCard
            type="category"
            onCreateClick={() => setOpenDrawer(true)}
          />

          <SearchAndNavigateRow
            columns={filterColumns}
            onFilter={handleFilter}
          />

          <div className="p-4">
            <NormalTable<Category>
              columns={filterColumns}
              data={filteredData}
            />
          </div>

        </MineWhiteBody>

      </div>

      <RightDrawer
        open={openDrawer}
        onClose={() => setOpenDrawer(false)}
        title="Create Category"
      >
        <CategoryForm />
      </RightDrawer>

    </Layout>
  );
}