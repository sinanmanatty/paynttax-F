import KotMasterListPage from "../../../components/creation/kotMasters/KotMasterListPage";
import SectionForm from "../../../components/creation/kotMasters/SectionForm";
import { sectionColumns } from "../../../components/creation/kotMasters/kotMasterColumns";
import {
  getSections,
  createSection,
  updateSection,
  checkSectionEditable,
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
      FormComponent={SectionForm}
      buildPayload={(f) => ({
        name: f?.name || "",
        local_name: f?.local_name || "",
        floor_id: f?.floor_id ? Number(f.floor_id) : null,
      })}
    />
  );
}
