import api from "../../api/api";

export const getDepartments = () => api.get("/department");
export const getDepartmentById = (id: number) => api.get(`/department/${id}`);
export const createDepartment = (data: any) => api.post("/department", data);
export const updateDepartment = (id: number, data: any) =>
  api.put(`/department/${id}`, data);
export const checkDepartmentEditable = (id: number) =>
  api.get(`/department/${id}/edit-check`);
export const getDepartmentSummary = () => api.get("/department/summary");
