import CreationListPage from "../../../components/creation/CreationListPage";
import KotActionsColumnFix from "../../../components/Billing/kotMasters/KotActionsColumnFix";
import KitchenForm from "../../../components/Billing/kotMasters/KitchenForm";
import { kitchenColumns } from "../../../components/Billing/kotMasters/kotMasterColumns";
import {
  getKitchens,
  createKitchen,
  updateKitchen,
  checkKitchenEditable,
  deleteKitchen,
} from "../../../services/creations/kotMasterService";
import type { Kitchen } from "../../../types/kotMasterTypes";
import type { CreationListPageConfig } from "../../../components/creation/CreationListPage";

const config: CreationListPageConfig<Kitchen> = {
  breadcrumbType: "kitchen",
  moduleTabsType: "kot",
  entityLabel: "Kitchen",
  columns: kitchenColumns,
  getAll: getKitchens,
  create: createKitchen,
  update: updateKitchen,
  checkEditable: checkKitchenEditable,
  remove: deleteKitchen,
  FormComponent: KitchenForm,
  buildPayload: (form) => ({
    name: form?.name || "",
    local_name: form?.local_name || "",
    category: form?.category || "",
    printer_name: form?.printer_name || "",
    printer_address: form?.printer_address || "",
    order_type_id: form?.order_type_id ? Number(form.order_type_id) : null,
  }),
};

export default function KitchenPage() {
  return (
    <div className="kot-master-page">
      <KotActionsColumnFix />
      <CreationListPage<Kitchen> config={config} />
    </div>
  );
}
