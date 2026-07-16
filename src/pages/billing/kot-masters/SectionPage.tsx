import KotMasterListPage from "../../../components/Billing/kotMasters/KotMasterListPage";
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

export default function SectionPage() {
  return (
    <KotMasterListPage<Section>
      breadcrumbType="section"
      entityLabel="Section"
      columns={sectionColumns}
      getAll={getSections}
      create={createSection}
      update={updateSection}
      checkEditable={checkSectionEditable}
      remove={deleteSection}
      FormComponent={SectionForm}
      buildPayload={(f) => ({
        name: f?.name || "",
        local_name: f?.local_name || "",
        floor_id: f?.floor_id ? Number(f.floor_id) : null,
      })}
    />
  );
}
