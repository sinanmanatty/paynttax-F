import api from "../api/api";

export const createSuperAdmin = async (data: any) => {
  const response = await api.post(
    "/super_admin",

    data,
  );

  return response.data;
};

export const getAllSuperAdmins = async () => {
  const response = await api.get("/super_admin");

  return response.data;
};

// COUNTRY-WISE REPORT (companies / admins / users / revenue / status)
export const getSuperAdminReport = async () => {
  const response = await api.get("/super_admin/report");

  return response.data;
};

// SELLER REPORT: one row per Super Admin with their companies, users and
// revenue per currency (Administrator only).
export const getSellerReport = async () => {
  const response = await api.get("/super_admin/seller-report");

  return response.data;
};

export const getSuperAdminById = async (id: number) => {
  const response = await api.get(`/super_admin/${id}`);

  return response.data;
};

export const updateSuperAdmin = async (id: number, data: any) => {
  const response = await api.put(
    `/super_admin/${id}`,

    data,
  );

  return response.data;
};

export const deleteSuperAdmin = async (id: number) => {
  const response = await api.delete(`/super_admin/${id}`);

  return response.data;
};

// CHANGE PASSWORD
export const changeSuperAdminPassword = async (
  id: number,

  newPassword: string,
) => {
  const response = await api.put(
    `/super_admin/${id}/change-password`,

    {
      new_password: newPassword,
    },
  );

  return response.data;
};
