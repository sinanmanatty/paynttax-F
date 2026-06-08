import api from "../api/api";


// CREATE
export const createAdmin =
  async (data: any) => {

    const response =
      await api.post(
        "/admin",
        data
      );

    return response.data;
};


// GET ALL
export const getAllAdmins =
  async () => {

    const response =
      await api.get(
        "/admin"
      );

    return response.data;
};


// GET BY ID
export const getAdminById =
  async (id: number) => {

    const response =
      await api.get(
        `/admin/${id}`
      );

    return response.data;
};


// UPDATE
export const updateAdmin =
  async (
    id: number,
    data: any
  ) => {

    const response =
      await api.put(

        `/admin/${id}`,

        data
      );

    return response.data;
};


// DELETE
export const deleteAdmin =
  async (id: number) => {

    const response =
      await api.delete(
        `/admin/${id}`
      );

    return response.data;
};


// CHANGE PASSWORD
export const changeAdminPassword =
  async (
    id: number,
    newPassword: string
  ) => {

    const response =
      await api.put(

        `/admin/${id}/change-password`,

        {
          new_password:
            newPassword,
        }
      );

    return response.data;
};