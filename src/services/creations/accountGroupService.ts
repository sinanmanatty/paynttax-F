import api from "../../api/api";

export const getAccountGroups = () => api.get("/account-group");
export const getAccountGroupById = (id: number) =>
  api.get(`/account-group/${id}`);
export const createAccountGroup = (data: any) =>
  api.post("/account-group", data);
export const updateAccountGroup = (id: number, data: any) =>
  api.put(`/account-group/${id}`, data);
export const checkAccountGroupEditable = (id: number) =>
  api.get(`/account-group/${id}/edit-check`);
export const getAccountGroupSummary = () => api.get("/account-group/summary");
export const getParentAccountGroups = () =>
  api.get("/account-group/parent-groups");
