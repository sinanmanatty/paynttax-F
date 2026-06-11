import api from "../api/api";


// =====================================
// ADMINISTRATOR LOGIN
// =====================================
export const administratorLogin = async (

  login: string,

  password: string

) => {

  const response = await api.post(

    "/auth/administrator-login",

    {
      email: login,
      username: login,
      password,
    }
  );

  return response.data;
};


// =====================================
// SUPER ADMIN LOGIN
// =====================================
export const superAdminLogin = async (

  login: string,

  password: string

) => {

  const response = await api.post(

    "/auth/super-admin-login",

    {
      email: login,
      username: login,
      password,
    }
  );

  return response.data;
};


// =====================================
// ADMIN LOGIN
// =====================================
export const adminLogin = async (

  login: string,

  password: string

) => {

  const response = await api.post(

    "/auth/admin-login",

    {
      email: login,
      username: login,
      password,
    }
  );

  return response.data;
};

// =====================================
// USER LOGIN
// =====================================
export const userLogin = async (

  login: string,

  password: string

) => {

  const response = await api.post(

    "/auth/user-login",

    {
      email: login,
      username: login,
      password,
    }
  );

  return response.data;
};