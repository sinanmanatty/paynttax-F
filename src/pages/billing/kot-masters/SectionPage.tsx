import CreationListPage from "../../../components/creation/CreationListPage";
import KotActionsColumnFix from "../../../components/Billing/kotMasters/KotActionsColumnFix";
import SectionForm from "../../../components/Billing/kotMasters/SectionForm";
import { sectionColumns } from "../../../components/Billing/kotMasters/kotMasterColumns";
import {
  getSections,
  createSection,
  updateSection,
  checkSectionEditable,
  deleteSection,
} from "../../../services/creations/kotMasterService";
import type { Section } from "../../../types/kotMasterTypes";
import type { CreationListPageConfig } from "../../../components/creation/CreationListPage";

const config: CreationListPageConfig<Section> = {
  breadcrumbType: "section",
  moduleTabsType: "kot",
  entityLabel: "Section",
  columns: sectionColumns,
  getAll: getSections,
  create: createSection,
  update: updateSection,
  checkEditable: checkSectionEditable,
  remove: deleteSection,
  FormComponent: SectionForm,
  buildPayload: (f) => ({
    name: f?.name || "",
    local_name: f?.local_name || "",
    floor_id: f?.floor_id ? Number(f.floor_id) : null,
  }),
};

export default function SectionPage() {
  return (
    <div className="kot-master-page">
      <KotActionsColumnFix />
      <CreationListPage<Section> config={config} />
    </div>
  );
}
