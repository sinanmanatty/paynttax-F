import CreationListPage from "../../../components/creation/CreationListPage";
import KotActionsColumnFix from "../../../components/Billing/kotMasters/KotActionsColumnFix";
import PreparationMessageForm from "../../../components/Billing/kotMasters/PreparationMessageForm";
import { preparationMessageColumns } from "../../../components/Billing/kotMasters/kotMasterColumns";
import {
  getPreparationMessages,
  createPreparationMessage,
  updatePreparationMessage,
  checkPreparationMessageEditable,
  deletePreparationMessage,
} from "../../../services/creations/kotMasterService";
import type { PreparationMessage } from "../../../types/kotMasterTypes";
import type { CreationListPageConfig } from "../../../components/creation/CreationListPage";

const config: CreationListPageConfig<PreparationMessage> = {
  breadcrumbType: "preparation-message",
  moduleTabsType: "kot",
  entityLabel: "Preparation Message",
  columns: preparationMessageColumns,
  getAll: getPreparationMessages,
  create: createPreparationMessage,
  update: updatePreparationMessage,
  checkEditable: checkPreparationMessageEditable,
  remove: deletePreparationMessage,
  FormComponent: PreparationMessageForm,
  buildPayload: (f) => ({
    message: f?.message || "",
  }),
};

export default function PreparationMessagePage() {
  return (
    <div className="kot-master-page">
      <KotActionsColumnFix />
      <CreationListPage<PreparationMessage> config={config} />
    </div>
  );
}
