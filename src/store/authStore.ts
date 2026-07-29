import { create } from "zustand";
import { persist } from "zustand/middleware";
import { normalizePermissions } from "../utils/permissionAliases";

type Role = "administrator" | "superAdmin" | "admin" | "user";

interface AuthState {
  user: string | null;
  userId: number | null;
  role: Role | null;
  permissions: string[];

  login: (user: string, role: Role, permissions: string[], userId?: number | null) => void;

  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      userId: null,
      role: null,
      permissions: [],

      login: (user, role, permissions, userId = null) =>
        set({ user, userId, role, permissions: normalizePermissions(permissions) }),
      logout: () => set({ user: null, userId: null, role: null, permissions: [] }),
    }),
    {
      name: "auth-storage", // localStorage key
    },
  ),
);
