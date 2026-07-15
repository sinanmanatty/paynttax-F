import KotMasterListPage from "../../../components/Billing/kotMasters/KotMasterListPage";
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

export default function FloorPage() {
  return (
    <KotMasterListPage<Floor>
      breadcrumbType="floor"
      entityLabel="Floor"
      columns={floorColumns}
      getAll={getFloors}
      create={createFloor}
      update={updateFloor}
      checkEditable={checkFloorEditable}
      remove={deleteFloor}
      FormComponent={FloorForm}
      buildPayload={(f) => ({
        name: f?.name || "",
        local_name: f?.local_name || "",
      })}
    />
  );
}
