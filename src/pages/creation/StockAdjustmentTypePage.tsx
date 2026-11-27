import CreationListPage from "../../components/creation/CreationListPage";
import StockAdjustmentTypeForm from "../../components/creation/StockAdjustmentTypeForm";
import {
  stockAdjustmentTypeColumns,
  type StockAdjustmentTypeRow,
} from "../../components/creation/stockAdjustmentTypeColumns";
import {
  getStockAdjustmentTypes,
  createStockAdjustmentType,
  updateStockAdjustmentType,
} from "../../services/inventory/stockAdjustmentTypeService";
import type { CreationListPageConfig } from "../../components/creation/CreationListPage";

const config: CreationListPageConfig<StockAdjustmentTypeRow> = {
  breadcrumbType: "stock_adjustment_type",
  entityLabel: "Stock Adjustment Type",
  columns: stockAdjustmentTypeColumns,
  getAll: getStockAdjustmentTypes,
  create: createStockAdjustmentType,
  update: updateStockAdjustmentType,
  FormComponent: StockAdjustmentTypeForm,
  buildPayload: (f) => ({
    name: f?.name || "",
    effect: f?.effect === "in" ? "in" : "out",
  }),
  validate: (f) => {
    if (!f?.name?.trim()) return "Stock Adjustment Type Name is required.";
    return null;
  },
};

export default function StockAdjustmentTypePage() {
  return <CreationListPage<StockAdjustmentTypeRow> config={config} />;
}
