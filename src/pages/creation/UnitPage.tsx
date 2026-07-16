import CreationListPage from "../../components/creation/CreationListPage";
import UnitForm from "../../components/creation/unitiForm";
import { unitColumns } from "../../components/creation/unitColumns";
import {
  getUnits,
  createUnit,
  updateUnit,
  checkUnitEditable,
} from "../../services/creations/unitService";
import type { Unit } from "../../types/creationTable";
import type { CreationListPageConfig } from "../../components/creation/CreationListPage";

const config: CreationListPageConfig<Unit> = {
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
  }),
};

export default function UnitPage() {
  return <CreationListPage<Unit> config={config} />;
}
