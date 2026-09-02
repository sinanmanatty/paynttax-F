import { create } from "zustand";
import { persist } from "zustand/middleware";
import { normalizePermissions } from "../utils/permissionAliases";

type Role = "administrator" | "superAdmin" | "admin" | "user";

// Coarse operational role for restaurant/cafe floor staff, riding
// alongside `role` above (which stays "user" for every User-table login
// regardless of this). NULL/"admin" == unrestricted, matching every User
// created before this field existed -- see backend
// models/creations/user_model.py and utils/roleGuard.py for the full
// picture. Only ever set for role === "user" logins.
export type StaffRole = "admin" | "cashier" | "waiter" | "kitchen_staff";

// Set on the Admin (per outlet/tenant) via the SuperAdmin's Admin
// create/edit form (see src/components/auth/roleGroups.ts). Only ever
// populated for role === "admin" logins — administrator/superAdmin/user
// logins leave this null. Drives Restaurant vs Cafe POS behavior.
export type BusinessCategory =
  | "GROCERY"
  | "SUPERMARKET"
  | "HYPERMARKET"
  | "RESTAURANT"
  | "CAFE"
  | "BAKERY"
  | "WHOLESALE"
  | "PHARMACY";

interface AuthState {
  user: string | null;
  userId: number | null;
  role: Role | null;
  permissions: string[];
  businessCategory: BusinessCategory | null;
  staffRole: StaffRole | null;
  assignedKitchenId: number | null;
  // The tenant Admin.id this terminal is scoped to -- for an "admin"-tier
  // login this equals userId itself; for a "user"-tier login (including
  // staff-pin-login) it's that User's admin_id. Survives lockTerminal()
  // (unlike everything else, which lockTerminal clears) so the PIN screen
  // knows which tenant to authenticate against without asking again. Only
  // logout() clears it.
  tenantAdminId: number | null;

  login: (
    user: string,
    role: Role,
    permissions: string[],
    userId?: number | null,
    businessCategory?: BusinessCategory | null,
    staffRole?: StaffRole | null,
    assignedKitchenId?: number | null,
    tenantAdminId?: number | null,
  ) => void;

  // "Fast terminal switching" -- clears the active staff identity (user/
  // role/permissions/staffRole/assignedKitchenId) and the stored JWT, but
  // deliberately keeps tenantAdminId so the PIN screen can re-authenticate
  // a different staff member on this same terminal without re-entering
  // which company/admin it belongs to. Not the same as logout().
  lockTerminal: () => void;

  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      userId: null,
      role: null,
      permissions: [],
      businessCategory: null,
      staffRole: null,
      assignedKitchenId: null,
      tenantAdminId: null,

      login: (
        user,
        role,
        permissions,
        userId = null,
        businessCategory = null,
        staffRole = null,
        assignedKitchenId = null,
        tenantAdminId = null,
      ) =>
        set((state) => ({
          user,
          userId,
          role,
          permissions: normalizePermissions(permissions),
          businessCategory,
          staffRole,
          assignedKitchenId,
          // Don't clobber an already-known tenantAdminId with null on a
          // call site that doesn't pass one (e.g. administrator/superAdmin
          // logins never pass this) -- only overwrite when a real value
          // is given.
          tenantAdminId: tenantAdminId ?? state.tenantAdminId,
        })),
      lockTerminal: () => {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        return set((state) => ({
          user: null,
          userId: null,
          role: null,
          permissions: [],
          businessCategory: null,
          staffRole: null,
          assignedKitchenId: null,
          tenantAdminId: state.tenantAdminId,
        }));
      },
      logout: () =>
        set({
          user: null,
          userId: null,
          role: null,
          permissions: [],
          businessCategory: null,
          staffRole: null,
          assignedKitchenId: null,
          tenantAdminId: null,
        }),
    }),
    {
      name: "auth-storage", // localStorage key
    },
  ),
);
