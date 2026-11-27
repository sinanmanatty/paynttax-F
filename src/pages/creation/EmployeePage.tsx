import CreationListPage from "../../components/creation/CreationListPage";
import EmployeeForm from "../../components/creation/employeeForm";
import { employeeColumns } from "../../components/creation/employeeColumns";
import {
  getEmployees,
  createEmployee,
  updateEmployee,
  checkEmployeeEditable,
  getEmployeeSummary,
} from "../../services/creations/employeeService";
import { getResponseObject } from "../../utils/apiResponse";
import type { Employee } from "../../types/creationTable";
import type { CreationListPageConfig } from "../../components/creation/CreationListPage";

const config: CreationListPageConfig<Employee> = {
  breadcrumbType: "employee",
  entityLabel: "Employee",
  importEntity: "employee",
  columns: employeeColumns,
  getAll: getEmployees,
  create: createEmployee,
  update: updateEmployee,
  checkEditable: checkEmployeeEditable,
  FormComponent: EmployeeForm,
  summaryType: "employee",
  loadSummary: async () => {
    const res = await getEmployeeSummary();
    return getResponseObject(res, { total_employees: 0 });
  },
  validate: (f) => (f?.name?.trim() ? null : "Employee name is required."),
  buildPayload: (f) => ({
    code: f?.code || "",
    name: f?.name || "",
    local_name: f?.local_name || "",
    mobile: f?.mobile || "",
    email: f?.email || "",
    address: f?.address || "",
    status: f?.status || "Active",
  }),
};

export default function EmployeePage() {
  return <CreationListPage<Employee> config={config} />;
}
