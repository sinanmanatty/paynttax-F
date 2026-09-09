import CreationListPage from "../../../components/creation/CreationListPage";
import KotActionsColumnFix from "../../../components/Billing/kotMasters/KotActionsColumnFix";
import ChairForm from "../../../components/Billing/kotMasters/ChairForm";
import { chairColumns } from "../../../components/Billing/kotMasters/kotMasterColumns";
import {
  getChairs,
  createChair,
  updateChair,
  checkChairEditable,
  deleteChair,
} from "../../../services/creations/kotMasterService";
import type { Chair } from "../../../types/kotMasterTypes";
import type { CreationListPageConfig } from "../../../components/creation/CreationListPage";

const config: CreationListPageConfig<Chair> = {
  breadcrumbType: "chair",
  moduleTabsType: "kot",
  entityLabel: "Chair",
  columns: chairColumns,
  getAll: getChairs,
  create: createChair,
  update: updateChair,
  checkEditable: checkChairEditable,
  remove: deleteChair,
  FormComponent: ChairForm,
  buildPayload: (f) => ({
    name: f?.name || "",
    local_name: f?.local_name || "",
    floor_id: f?.floor_id ? Number(f.floor_id) : null,
    section_id: f?.section_id ? Number(f.section_id) : null,
    table_id: f?.table_id ? Number(f.table_id) : null,
  }),
};

export default function ChairPage() {
  return (
    <div className="kot-master-page">
      <KotActionsColumnFix />
      <CreationListPage<Chair> config={config} />
    </div>
  );
}
