import api from "../../api/api";

export const getCategories = () => api.get("/category");
export const getCategoryById = (id: number) => api.get(`/category/${id}`);
export const createCategory = (data: any) => api.post("/category", data);
export const updateCategory = (id: number, data: any) =>
  api.put(`/category/${id}`, data);
export const checkCategoryEditable = (id: number) =>
  api.get(`/category/${id}/edit-check`);
export const getParentCategories = () => api.get("/category/parent-categories");
export const getCategorySummary = () => api.get("/category/summary");
