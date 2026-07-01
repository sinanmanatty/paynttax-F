// services/userService.ts


import api from "../../api/api";

export const getAllUsers = () =>
  api.get("/user");

export const createUser = (data: any) =>
  api.post("/user", data);

export const updateUser = (
  id: number,
  data: any
) =>
  api.put(`/user/${id}`, data);



export const getAllowedRoles = () =>
  api.get("/user/allowed-roles");