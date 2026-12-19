import CategoryForm from "../../components/creation/CategoryForm";
import UnitForm from "../../components/creation/unitiForm";
import { categoryColumns } from "../../components/creation/categoryColumns";
import { unitColumns } from "../../components/creation/unitColumns";
import type { CreationListPageConfig } from "../../components/creation/CreationListPage";
import {
  getCategories,
  createCategory,
  updateCategory,
  checkCategoryEditable,
} from "../../services/creations/categoryService";
import {
  getUnits,
  createUnit,
  updateUnit,
  checkUnitEditable,
} from "../../services/creations/unitService";
import type { Category, Unit } from "../../types/creationTable";

export const categoryPageConfig: CreationListPageConfig<Category> = {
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
    category_type: f?.category_type || null,
  }),
  validate: (f) => {
    if (!f?.name?.trim()) return "Category Name is required.";
    return null;
  },
};

export const unitPageConfig: CreationListPageConfig<Unit> = {
  breadcrumbType: "unit",
  entityLabel: "Unit",
  columns: unitColumns,
  getAll: getUnits,
  create: createUnit,
  update: updateUnit,
  checkEditable: checkUnitEditable,
  FormComponent: UnitForm,
  buildPayload: (f) => ({
    name: f?.name || "",
    short_name: f?.short_name || "",
    alternate_name: f?.alternate_name || "",
    parent_unit: f?.parent_unit || "",
    conversion: f?.conversion || "",
    category: f?.category || "QUANTITY",
    // UOM v3 S1: these were collected by the form but never sent, so the Unit Kind and Decimal Places fields were ignored.
    kind: f?.kind || null,
    decimal_places: f?.decimal_places ?? null,
    ...(typeof f?.is_active === "boolean" ? { is_active: f.is_active } : {}),
  }),
  validate: (f) => {
    if (!f?.name?.trim()) return "Unit Name is required.";
    const parentUnit = f?.parent_unit?.trim();
    const conversion = f?.conversion?.trim();
    if (parentUnit && !conversion) {
      return "Conversion Factor is required when Parent Unit is selected.";
    }
    if (parentUnit) {
      const value = Number(conversion);
      if (!Number.isFinite(value) || value <= 0) {
        return "Conversion Factor must be a valid positive number.";
      }
    }
    return null;
  },
};
