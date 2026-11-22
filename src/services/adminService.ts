import api from "../api/api";

// CREATE
export const createAdmin = async (data: any) => {
  const response = await api.post("/admin", data);

  return response.data;
};

// GET ALL
export const getAllAdmins = async () => {
  const response = await api.get("/admin");

  return response.data;
};

// REPORT (company, admin, users, branches, revenue, expiry, status)
export const getAdminReport = async () => {
  const response = await api.get("/admin/report");

  return response.data;
};

// GET BY ID
export const getAdminById = async (id: number) => {
  const response = await api.get(`/admin/${id}`);

  return response.data;
};

// UPDATE
export const updateAdmin = async (id: number, data: any) => {
  const response = await api.put(
    `/admin/${id}`,

    data,
  );

  return response.data;
};

// DELETE

// CHANGE PASSWORD
export const changeAdminPassword = async (id: number, newPassword: string) => {
  const response = await api.put(
    `/admin/${id}/change-password`,

    {
      new_password: newPassword,
    },
  );

  return response.data;
};

// COMPANY DETAIL (profile, licence, security, staff, role history, audit, risk flags)
export type AdminDetail = {
  profile: Record<string, string | number | boolean | null> & { id: number; companyName: string; status: string };
  licence: {
    expiry: string | null;
    users: number;
    usersLimit: number | null;
    activeUsers: number;
    branches: number;
    branchesLimit: number | null;
    warehousesLimit: number | null;
  };
  security: { lastAdminLogin: string | null; tokenVersion: number; openStaffSessions: number; mfa: boolean | null };
  staff: {
    id: number;
    username: string;
    fullName: string | null;
    staffRole: string;
    status: string;
    permissions: number;
    lastSeen: string | null;
    openSessions: number;
    dormant: boolean;
  }[];
  documents: { label: string; total: number; byAdmin: number; byStaff: number; unknown: number }[];
  roleGovernance: {
    id: number;
    createdAt: string | null;
    action: string;
    description: string | null;
    by: string | null;
    byRole: string | null;
    ipAddress: string | null;
    changedFields: { label: string; from: unknown; to: unknown }[];
  }[];
  audit: {
    id: number;
    createdAt: string | null;
    module: string | null;
    action: string;
    entityNo: string | null;
    description: string | null;
    by: string | null;
    byRole: string | null;
    ipAddress: string | null;
    status: string | null;
  }[];
  risks: { code: string; level: "high" | "medium" | "low"; text: string }[];
};

export const getAdminDetail = async (id: number): Promise<{ success: boolean; data: AdminDetail }> => {
  const response = await api.get(`/admin/${id}/detail`);

  return response.data;
};

// SUPPORT SESSION (platform owner only): short, read-only token for one company
export const startSupportSession = async (id: number, reason: string, minutes: number) => {
  const response = await api.post(`/admin/${id}/impersonate`, { reason, minutes });

  return response.data as {
    token: string;
    expiresInMinutes: number;
    company: { id: number; name: string; permissions: string[]; businessCategory: string | null };
  };
};

// PLATFORM AUDIT (append-only trail of lifecycle, billing, sign-in and support events)
export type PlatformAuditEvent = {
  id: number;
  createdAt: string | null;
  actorRole: string;
  actorName: string | null;
  action: string;
  targetType: string | null;
  description: string | null;
  ipAddress: string | null;
};

export const getPlatformAudit = async (
  adminId?: number,
  action?: string,
): Promise<PlatformAuditEvent[]> => {
  const params: Record<string, string | number> = {};
  if (adminId) params.admin_id = adminId;
  if (action) params.action = action;
  const response = await api.get("/platform/audit", { params });

  return response.data?.data ?? [];
};

export type PlatformOperator = {
  id: number;
  fullName: string | null;
  username: string | null;
  email: string | null;
  country: string | null;
  status: string | null;
  companies: number;
  lastLogin: string | null;
  mfa: boolean | null;
};

export const getPlatformOperators = async (): Promise<PlatformOperator[]> => {
  const response = await api.get("/platform/operators");

  return response.data?.data ?? [];
};
