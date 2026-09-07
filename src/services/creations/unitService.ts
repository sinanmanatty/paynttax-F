import api from "../../api/api";

export const getUnits = async () => {
  const res = await api.get("/unit");
  return res.data;
};

export const getUnitSummary = async () => {
  const res = await api.get("/unit/summary");
  return res.data;
};

export const createUnit = async (data: any) => {
  const res = await api.post("/unit", data);
  return res.data;
};

export const updateUnit = async (id: number, data: any) => {
  const res = await api.put(`/unit/${id}`, data);
  return res.data;
};

export const deleteUnit = async (id: number) => {
  const res = await api.delete(`/unit/${id}`);
  return res.data;
};

export const checkUnitEditable = async (id: number) => {
  return api.get(`/unit/${id}/edit-check`);
};

export const getParentUnits = async () => {
  const res = await api.get("/unit/parent-units");
  return res.data;
};
