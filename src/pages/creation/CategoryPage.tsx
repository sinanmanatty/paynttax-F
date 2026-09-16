import CreationListPage from "../../components/creation/CreationListPage";
import CategoryForm from "../../components/creation/CategoryForm";
import { categoryColumns } from "../../components/creation/categoryColumns";
import {
  getCategories,
  createCategory,
  updateCategory,
  checkCategoryEditable,
} from "../../services/creations/categoryService";
import type { Category } from "../../types/creationTable";
import type { CreationListPageConfig } from "../../components/creation/CreationListPage";

const config: CreationListPageConfig<Category> = {
  breadcrumbType: "category",
  entityLabel: "Category",
  importEntity: "category",
  columns: categoryColumns,
  getAll: getCategories,
  create: createCategory,
  update: updateCategory,
  checkEditable: checkCategoryEditable,
  FormComponent: CategoryForm,
  buildPayload: (f) => ({
    name: f?.name || "",
    local_name: f?.local_name || "",
    parent_category: f?.parent_category || "",
    image: f?.image || "",
    is_online: f?.is_online ?? false,
  }),
  validate: (f) => {
    if (!f?.name?.trim()) return "Category Name is required.";
    return null;
  },
};

export default function CategoryPage() {
  return <CreationListPage<Category> config={config} />;
}
