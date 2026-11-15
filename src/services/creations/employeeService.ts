import api from "../../api/api";

export const getEmployees = () => api.get("/employee");
export const getEmployeeSelection = () => api.get("/employee/selection");
export const saveEmployeeSelection = (employeeId: number) =>
  api.put("/employee/selection", { employee_id: employeeId });
export const getEmployeeById = (id: number) => api.get(`/employee/${id}`);
export const createEmployee = (data: any) => api.post("/employee", data);
export const updateEmployee = (id: number, data: any) =>
  api.put(`/employee/${id}`, data);
export const checkEmployeeEditable = (id: number) =>
  api.get(`/employee/${id}/edit-check`);
export const getEmployeeSummary = () => api.get("/employee/summary");
