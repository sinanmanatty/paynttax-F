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

  rememberMe = false,
) => {
  const response = await api.post(
    "/auth/user-login",

    {
      company_email: companyEmail,
      username,
      password,
      remember_me: rememberMe,
    },
  );

  return response.data;
};

// =====================================
// UNIFIED LOGIN (Administrator / Super Admin / Admin)
// The server decides which account type the email+password belongs to.
// Response: { success, tier: "administrator" | "superAdmin" | "admin", token, account }
// =====================================
export type LoginTier = "administrator" | "superAdmin" | "admin";

// What the server says the account is, and where to open. The page follows
// `landing` (allowlisted in login.tsx); it never decides the account type itself.
export type AccountType = "super_admin" | "super_user" | "company_admin" | "software_user";

export const unifiedLogin = async (email: string, password: string, rememberMe = false) => {
  const response = await api.post("/auth/login", { email, password, remember_me: rememberMe });
  return response.data as {
    success: boolean;
    tier: LoginTier;
    account_type?: AccountType;
    landing?: string;
    token: string;
    account: any;
  };
};

// =====================================
// PLATFORM LOGIN (Administrator / Super Admin) — legacy endpoint.
// No page uses it any more: /login signs every account type in through unifiedLogin.
// =====================================
/**
 * Server-side sign-out for an Administrator or Super Admin (AUTH-09): the
 * backend ends every session of the account, this device and any other.
 * The caller clears the local sign-in whatever the answer.
 */
export const signOutEverywhere = async () => {
  const response = await api.post("/auth/logout", null, { timeout: 8000 });
  return response.data as { success: boolean; message: string; sessions_ended: boolean };
};

export const platformLogin = async (email: string, password: string) => {
  const response = await api.post("/auth/platform-login", { email, password });
  return response.data as {
    success: boolean;
    tier: LoginTier;
    token: string;
    account: any;
  };
};

// =====================================
// PASSWORD RESET (company Admin accounts)
// =====================================
export const requestPasswordReset = async (email: string) => {
  const response = await api.post("/auth/password-reset/request", { email });
  return response.data as { success: boolean; message: string };
};

export const confirmPasswordReset = async (
  email: string,
  code: string,
  newPassword: string,
) => {
  const response = await api.post("/auth/password-reset/confirm", {
    email,
    code,
    new_password: newPassword,
  });
  return response.data as { success: boolean; message: string };
};

// =====================================
// SELF-SIGNUP (new company with a free trial)
// =====================================
export type SignupCountryOption = {
  name: string;
  currency: string;
  dial?: string;
  prefix?: string;
};

export type SignupOptions = {
  available: boolean;
  trial_days: number;
  countries: SignupCountryOption[];
};

export type SignupInput = {
  email: string;
  code: string;
  company_name: string;
  admin_name: string;
  phone: string;
  country: string;
  business_category: string;
  password: string;
  tax_number?: string;
  accept_terms: true;
};

export type SignupCodeInput = {
  email: string;
  phone?: string;
  country?: string;
  tax_number?: string;
};

export const getSignupOptions = async () => {
  const response = await api.get("/auth/signup/options");
  return response.data.data as SignupOptions;
};

export const requestSignupCode = async (input: SignupCodeInput) => {
  // Phone/country/tax let the server refuse a repeat trial before any email is sent.
  const response = await api.post("/auth/signup/request-code", input);
  // resend_in: seconds until a new code may be requested (2026-12-10).
  // "accepted" means the email provider queued the email, not that it was sent:
  // follow delivery_id with getSignupDelivery for what really happened.
  return response.data as {
    success: boolean;
    message: string;
    code?: "accepted";
    delivery_id?: string;
    delivery_status?: SignupDeliveryStatus;
    resend_in?: number;
    expires_in?: number;
  };
};

/**
 * What happened to a sign-up email (2026-12-10).
 * pending: queued at the provider. delayed: the recipient's server deferred it.
 * delivered: the recipient's MAIL SERVER accepted it (not a promise of the inbox).
 * failed: bounced, blocked, rejected or errored. untracked: development log sender.
 * poll_after: seconds until asking again; null = stop. retry_after: seconds until a
 * new code may be requested (set when failed).
 */
export type SignupDeliveryStatus = "pending" | "delayed" | "delivered" | "failed" | "untracked";

export const getSignupDelivery = async (deliveryId: string) => {
  const response = await api.get(`/auth/signup/delivery/${encodeURIComponent(deliveryId)}`);
  return response.data as {
    status: SignupDeliveryStatus;
    final: boolean;
    poll_after: number | null;
    retry_after: number;
  };
};

export const completeSignup = async (input: SignupInput) => {
  const response = await api.post("/auth/signup", input);
  return response.data as {
    success: boolean;
    tier: LoginTier;
    token: string;
    account: any;
  };
};
