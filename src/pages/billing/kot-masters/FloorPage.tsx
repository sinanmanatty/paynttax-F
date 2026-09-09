import CreationListPage from "../../../components/creation/CreationListPage";
import KotActionsColumnFix from "../../../components/Billing/kotMasters/KotActionsColumnFix";
import FloorForm from "../../../components/Billing/kotMasters/FloorForm";
import { floorColumns } from "../../../components/Billing/kotMasters/kotMasterColumns";
import {
  getFloors,
  createFloor,
  updateFloor,
  checkFloorEditable,
  deleteFloor,
} from "../../../services/creations/kotMasterService";
import type { Floor } from "../../../types/kotMasterTypes";
import type { CreationListPageConfig } from "../../../components/creation/CreationListPage";

const config: CreationListPageConfig<Floor> = {
  breadcrumbType: "floor",
  moduleTabsType: "kot",
  entityLabel: "Floor",
  columns: floorColumns,
  getAll: getFloors,
  create: createFloor,
  update: updateFloor,
  checkEditable: checkFloorEditable,
  remove: deleteFloor,
  FormComponent: FloorForm,
  buildPayload: (f) => ({
    name: f?.name || "",
    local_name: f?.local_name || "",
  }),
};

export default function FloorPage() {
  return (
    <div className="kot-master-page">
      <KotActionsColumnFix />
      <CreationListPage<Floor> config={config} />
    </div>
  );
}
