import { create } from "zustand";
import { persist } from "zustand/middleware";
import { normalizePermissions } from "../utils/permissionAliases";
// @ts-expect-error Branch scope store is JavaScript, matching the existing frontend runtime.
import { useBranchScopeStore } from "./branchScopeStore.js";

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
  | "PHARMACY"
  | "LAUNDRY";

const normalizeBusinessCategory = (category: BusinessCategory | null | undefined) =>
  category ? (category.trim().toUpperCase() as BusinessCategory) : null;

interface AuthState {
  user: string | null;
  userId: number | null;
  role: Role | null;
  permissions: string[];
  businessCategory: BusinessCategory | null;
  staffRole: StaffRole | null;
  assignedKitchenId: number | null;

  login: (
    user: string,
    role: Role,
    permissions: string[],
    userId?: number | null,
    businessCategory?: BusinessCategory | null,
    staffRole?: StaffRole | null,
    assignedKitchenId?: number | null,
  ) => void;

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

      login: (
        user,
        role,
        permissions,
        userId = null,
        businessCategory = null,
        staffRole = null,
        assignedKitchenId = null,
      ) =>
        set(() => ({
          user,
          userId,
          role,
          permissions: normalizePermissions(permissions),
          businessCategory: normalizeBusinessCategory(businessCategory),
          staffRole,
          assignedKitchenId,
        })),
      logout: () => {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        sessionStorage.removeItem("supportReturn");
        sessionStorage.removeItem("laundry-new-order-draft"); // an unsaved order holds this company's customer
        useBranchScopeStore.setState({ tenantId: null, scope: null });
        useBranchScopeStore.persist.clearStorage();
        set({
          user: null,
          userId: null,
          role: null,
          permissions: [],
          businessCategory: null,
          staffRole: null,
          assignedKitchenId: null,
        });
        useAuthStore.persist.clearStorage();
      },
    }),
    {
      name: "auth-storage", // localStorage key
      merge: (persisted, current) => {
        const saved = persisted as Partial<AuthState> | null;
        return {
          ...current,
          ...saved,
          businessCategory: normalizeBusinessCategory(saved?.businessCategory),
        };
      },
    },
  ),
);
