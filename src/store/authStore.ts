import { create } from "zustand";
import { persist } from "zustand/middleware";

type Role = "administrator" | "superAdmin" | "admin" | "user";

interface AuthState {
  user: string | null;
  role: Role | null;
  login: (user: string, role: Role) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      role: null,

      login: (user, role) => set({ user, role }),
      logout: () => set({ user: null, role: null }),
    }),
    {
      name: "auth-storage", // localStorage key
    }
  )
);