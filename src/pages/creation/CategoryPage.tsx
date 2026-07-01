import { useEffect, useState } from "react";

import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import RightDrawer from "../../components/common/RightDrawer";
import DeleteConfirmPopup from "../../components/common/DeleteConfirmPopup";
import CategoryForm from "../../components/creation/CategoryForm";
import { categoryColumns } from "../../components/creation/categoryColumns";
import {
  getCategories,
  createCategory,
  updateCategory,
  checkCategoryEditable,
} from "../../services/creations/categoryService";
import { useTableFilter } from "../../components/hooks/useTableFilter";
import type { Category } from "../../types/creationTable";

export default function CategoryPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [openDrawer, setOpenDrawer] = useState(false);
  const [drawerMode, setDrawerMode] = useState<"create" | "edit">("create");
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);
  const [formData, setFormData] = useState<any>(null);
  const [errorPopup, setErrorPopup] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const { filteredData, applyFilter } = useTableFilter(categories);

  const loadCategories = async () => {
    try {
      const res = await getCategories();
      setCategories(res.data.data);
    } catch (err) {
      console.log(err);
    }
  };

  useEffect(() => {
    loadCategories();
  }, []);

  const handleCreateCategory = () => {
    setDrawerMode("create");
    setSelectedCategory(null);
    setFormData(null);
    setOpenDrawer(true);
  };

  const handleEditCategory = async (category: Category) => {
    try {
      await checkCategoryEditable(category.id);
      setDrawerMode("edit");
      setSelectedCategory(category);
      setOpenDrawer(true);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.detail || "Something went wrong");
      setErrorPopup(true);
    }
  };

  const handleSubmit = async () => {
    try {
      const payload = {
        name: formData?.name || "",
        local_name: formData?.local_name || "",
        parent_category: formData?.parent_category || "",
        image: formData?.image || "",
        is_online: formData?.is_online ?? false,
      };

      if (drawerMode === "create") {
        await createCategory(payload);
      } else {
        if (!selectedCategory) return;
        await updateCategory(selectedCategory.id, payload);
      }

      loadCategories();
      setOpenDrawer(false);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.detail || "Something went wrong");
      setErrorPopup(true);
    }
  };

  const filterColumns = categoryColumns
    .filter((col) => col.key && col.label)
    .map((col) => ({ key: col.key as string, label: col.label as string }));

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type="category" />

        <MineWhiteBody>
          <BillingHeaderCard type="category" onCreateClick={handleCreateCategory} />

          <SearchAndNavigateRow columns={filterColumns} onFilter={applyFilter} />

          <div className="p-4">
            <NormalTable<Category>
              columns={categoryColumns}
              data={filteredData}
              pagination
              actions={{ edit: true, print: true }}
              onActionClick={(type, row) => {
                if (type === "edit") handleEditCategory(row);
              }}
            />
          </div>
        </MineWhiteBody>
      </div>

      <RightDrawer
        open={openDrawer}
        onClose={() => setOpenDrawer(false)}
        title={drawerMode === "create" ? "Create Category" : "Edit Category"}
        submitLabel={drawerMode === "create" ? "CREATE" : "UPDATE"}
        onSubmit={handleSubmit}
      >
        <CategoryForm
          mode={drawerMode}
          initialData={selectedCategory}
          setFormData={setFormData}
        />
      </RightDrawer>

      <DeleteConfirmPopup
        open={errorPopup}
        title="Error"
        message={errorMessage}
        onClose={() => setErrorPopup(false)}
        onConfirm={() => setErrorPopup(false)}
      />
    </Layout>
  );
}