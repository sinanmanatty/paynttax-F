// services/userService.ts

import api from "../../api/api";

export const getAllUsers = () => api.get("/user");

export const createUser = (data: any) => api.post("/user", data);

export const updateUser = (id: number, data: any) =>
  api.put(`/user/${id}`, data);

// Company admin sets a new password for a staff user; their open sessions end.
export const resetUserPassword = (id: number, newPassword: string) =>
  api.post(`/user/${id}/reset-password`, { new_password: newPassword });

export const getAllowedRoles = () => api.get("/user/allowed-roles");
