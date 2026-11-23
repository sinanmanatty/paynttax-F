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

export type UserActivityParams = {
  from_date?: string;
  to_date?: string;
  module?: string;
  action?: string;
  status?: string;
  search?: string;
  limit?: number;
  offset?: number;
};

// Everything one staff user did (logins + instrumented document actions).
export const getUserActivity = (id: number, params: UserActivityParams = {}) =>
  api.get(`/user/${id}/activity`, { params });

export const getUserById = (id: number) => api.get(`/user/${id}`);

// Admin actions on one staff account (each is written to the activity log).
export const setUserStatus = (id: number, status: "Active" | "Suspended") =>
  api.put(`/user/${id}/status`, { status });

export const forceLogoutUser = (id: number) => api.post(`/user/${id}/force-logout`);

export type UserAccessHistoryItem = {
  id: number;
  createdAt: string;
  action: string;
  description: string;
  by: string;
  byRole: string;
  ipAddress: string;
  changedFields: { label: string; from: unknown; to: unknown }[];
};

// Changes made TO this account: created, roles changed, suspended, password reset, forced logout.
export const getUserAccessHistory = (id: number) => api.get(`/user/${id}/access-history`);

// One row per sign-in (device). Ending one leaves the user's other sessions alone.
export type UserSessionItem = {
  id: string;
  createdAt: string | null;
  lastSeenAt: string | null;
  ipAddress: string | null;
  device: string | null;
  userAgent: string | null;
  active: boolean;
  revokedAt: string | null;
  revokedBy: string | null;
};
export const getUserSessions = (id: number) => api.get(`/user/${id}/sessions`);
export const revokeUserSession = (id: number, sessionId: string) =>
  api.delete(`/user/${id}/sessions/${encodeURIComponent(sessionId)}`);
