import api from "../api/api";

// GET PROFILE
export const getAdministratorProfile =
  async () => {

    const token =
      localStorage.getItem("token");

    const response = await api.get(

      "/administrator/profile",

      {

        headers: {

          Authorization:
            `Bearer ${token}`,
        },
      }
    );

    return response.data;
};


// UPDATE PROFILE
export const updateAdministratorProfile =
  async (payload: any) => {

    const token =
      localStorage.getItem("token");

    const response = await api.put(

      "/administrator/update",

      payload,

      {

        headers: {

          Authorization:
            `Bearer ${token}`,
        },
      }
    );

    return response.data;
};


// CHANGE PASSWORD
export const changeAdministratorPassword =
  async (

    currentPassword: string,

    newPassword: string
  ) => {

    const token =
      localStorage.getItem("token");

    const response = await api.put(

      "/administrator/change-password",

      {

        current_password:
          currentPassword,

        new_password:
          newPassword,
      },

      {

        headers: {

          Authorization:
            `Bearer ${token}`,
        },
      }
    );

    return response.data;
};