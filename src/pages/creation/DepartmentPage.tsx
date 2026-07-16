import CreationListPage from "../../components/creation/CreationListPage";
import DepartmentForm from "../../components/creation/DepartmentForm";
import { departmentColumns } from "../../components/creation/departmentColumns";
import {
  getDepartments,
  createDepartment,
  updateDepartment,
  checkDepartmentEditable,
} from "../../services/creations/departmentService";
import type { Department } from "../../types/creationTable";
import type { CreationListPageConfig } from "../../components/creation/CreationListPage";

const config: CreationListPageConfig<Department> = {
  breadcrumbType: "department",
  entityLabel: "Department",
  columns: departmentColumns,
  getAll: getDepartments,
  create: createDepartment,
  update: updateDepartment,
  checkEditable: checkDepartmentEditable,
  FormComponent: DepartmentForm,
  buildPayload: (f) => ({
    name: f?.name || "",
    code: f?.code || "",
    description: f?.description || "",
  }),
};

export default function DepartmentPage() {
  return <CreationListPage<Department> config={config} />;
}
