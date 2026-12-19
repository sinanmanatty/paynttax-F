import CreationListPage from "../../../components/creation/CreationListPage";
import KotActionsColumnFix from "../../../components/Billing/kotMasters/KotActionsColumnFix";
import TableForm from "../../../components/Billing/kotMasters/TableForm";
import { tableColumns } from "../../../components/Billing/kotMasters/kotMasterColumns";
import {
  getTables,
  createTable,
  updateTable,
  checkTableEditable,
  deleteTable,
} from "../../../services/creations/kotMasterService";
import type { DiningTable } from "../../../types/kotMasterTypes";
import type { CreationListPageConfig } from "../../../components/creation/CreationListPage";

const config: CreationListPageConfig<DiningTable> = {
  breadcrumbType: "table",
  moduleTabsType: "kot",
  entityLabel: "Table",
  columns: tableColumns,
  getAll: getTables,
  create: createTable,
  update: updateTable,
  checkEditable: checkTableEditable,
  remove: deleteTable,
  FormComponent: TableForm,
  buildPayload: (f) => ({
    name: f?.name || "",
    local_name: f?.local_name || "",
    floor_id: f?.floor_id ? Number(f.floor_id) : null,
    section_id: f?.section_id ? Number(f.section_id) : null,
    number_of_chairs: Math.max(1, Number(f?.number_of_chairs || 1)),
    branch_id: f?.branch_id ? Number(f.branch_id) : null,

    // Optional. Backend defaults to "available".
    // If TableForm does not send status, this will stay available.
    status: f?.status || "available",
  }),
};

export default function TablePage() {
  return (
    <div className="kot-master-page">
      <KotActionsColumnFix />
      <CreationListPage<DiningTable> config={config} />
    </div>
  );
}
