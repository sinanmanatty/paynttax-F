import api from "../api/api";
import { getTenantTimezone } from "../utils/tenant";

// CREATE
export const createAdmin = async (data: any) => {
  const response = await api.post("/admin", data);

  return response.data;
};

// GET ALL
// Every page wraps itself in <Layout>, so a page change mounts the sidebar
// (its Requests badge reads this list) and the page together, and React
// StrictMode runs each mount twice in development: up to four identical
// GET /admin at once. Calls made in the same task share one request. The
// share ends with that task, so a call made later -- e.g. a reload after
// accepting a company -- always gets fresh data.
const fetchAllAdmins = () => api.get("/admin").then((response) => response.data);
let sharedAdminsRequest: ReturnType<typeof fetchAllAdmins> | null = null;

export const getAllAdmins = async () => {
  if (!sharedAdminsRequest) {
    const request = fetchAllAdmins();
    sharedAdminsRequest = request;
    setTimeout(() => {
      if (sharedAdminsRequest === request) sharedAdminsRequest = null;
    }, 0);
  }

  return sharedAdminsRequest;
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
/**
 * End the open support session on the server (P6-F02). Call it while the support token is
 * still the active one; the token is refused from the next request. Never throws: the
 * owner is put back either way, and an expired session needs no ending.
 */
export const endCurrentSupportSession = async (): Promise<void> => {
  try {
    await api.post("/support/end");
  } catch {
    // Already ended or expired: nothing to do.
  }
};

/** End every open support session of the signed-in Administrator (one left in another tab). */
export const endOpenSupportSessions = async (): Promise<number> => {
  const response = await api.post("/support/end-open");
  return (response.data?.ended as number) ?? 0;
};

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

export type PlatformAuditQuery = {
  action?: string;
  /** First and last local day, inclusive, as "YYYY-MM-DD". */
  dateFrom?: string;
  dateTo?: string;
  /** Text in the description, the actor name or the action. */
  q?: string;
  limit?: number;
  offset?: number;
};

export type PlatformAuditPage = {
  items: PlatformAuditEvent[];
  total: number;
  limit: number;
  offset: number;
};

/** The IANA zone the audit times are shown in, so a date range means the same days on screen. */
function auditDisplayTimezone(): string | undefined {
  const tz = getTenantTimezone();
  if (tz) return tz;
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
  } catch {
    return undefined;
  }
}

/** One page of the platform audit, newest first, with how many rows match the filters. */
export const searchPlatformAudit = async (query: PlatformAuditQuery): Promise<PlatformAuditPage> => {
  const params: Record<string, string | number> = {
    limit: query.limit ?? 50,
    offset: query.offset ?? 0,
  };
  if (query.action) params.action = query.action;
  if (query.dateFrom) params.date_from = query.dateFrom;
  if (query.dateTo) params.date_to = query.dateTo;
  if (query.dateFrom || query.dateTo) {
    const tz = auditDisplayTimezone();
    if (tz) params.tz = tz;
  }
  const text = query.q?.trim();
  if (text) params.q = text;
  const response = await api.get("/platform/audit", { params });
  const items: PlatformAuditEvent[] = response.data?.data ?? [];
  return {
    items,
    total: typeof response.data?.total === "number" ? response.data.total : items.length,
    limit: typeof response.data?.limit === "number" ? response.data.limit : Number(params.limit),
    offset: typeof response.data?.offset === "number" ? response.data.offset : Number(params.offset),
  };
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
