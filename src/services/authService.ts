import api from "../api/api";

// =====================================
// ADMINISTRATOR LOGIN
// =====================================
export const administratorLogin = async (
  login: string,

  password: string,
) => {
  const response = await api.post(
    "/auth/administrator-login",

    {
      email: login,
      password,
    },
  );

  return response.data;
};

// =====================================
// SUPER ADMIN LOGIN
// =====================================
export const superAdminLogin = async (
  login: string,

  password: string,
) => {
  const response = await api.post(
    "/auth/super-admin-login",

    {
      email: login,
      password,
    },
  );

  return response.data;
};

// =====================================
// ADMIN LOGIN
// =====================================
export const adminLogin = async (
  login: string,

  password: string,
) => {
  const response = await api.post(
    "/auth/admin-login",

    {
      email: login,
      password,
    },
  );

  return response.data;
};

// =====================================
// USER LOGIN
// Users authenticate with Company Email + Username + Password. Company
// Email is the parent Admin/tenant's email — username is unique only
// within its Admin, not globally, so Company Email disambiguates e.g.
// Admin A's "user1" from Admin B's "user1". It's a lookup hint only;
// the backend still verifies the password before issuing a token.
// =====================================
export const userLogin = async (
  companyEmail: string,

  username: string,

  password: string,
) => {
  const response = await api.post(
    "/auth/user-login",

    {
      company_email: companyEmail,
      username,
      password,
    },
  );

  return response.data;
};

// =====================================
// STAFF PIN LOGIN (Waiter / Kitchen Staff / Cashier fast terminal switching)
// =====================================
export const staffPinLogin = async (adminId: number, pin: string) => {
  const response = await api.post("/auth/staff-pin-login", {
    admin_id: adminId,
    pin,
  });

  return response.data;
};
