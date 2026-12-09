import { useAuthStore } from "../store/authStore";

/**
 * Support session: the platform owner opens a company read-only for a few minutes.
 * The owner's own token and sign-in state are parked in sessionStorage and put back on exit,
 * so closing the tab also ends the support view (the token itself expires on the server).
 */
const KEY = "supportReturn";

export type SupportReturn = {
  ownerToken: string;
  ownerUser: string | null;
  owner: {
    user: string | null;
    userId: number | null;
    role: "administrator" | "superAdmin" | "admin" | "user" | null;
    permissions: string[];
  };
  returnPath: string;
  company: string;
  expiresAt: number;
};

export type SupportGrant = {
  token: string;
  expiresInMinutes: number;
  company: { id: number; name: string; permissions: string[]; businessCategory: string | null };
};

export const getSupportReturn = (): SupportReturn | null => {
  try {
    const raw = sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as SupportReturn) : null;
  } catch {
    return null;
  }
};

/**
 * Park the owner and switch to the support token. Returns false, changing nothing, when a
 * support session is already parked in this tab: parking again would overwrite the owner's
 * token with the first support token (P6-F01).
 */
export const beginSupportSession = (grant: SupportGrant, returnPath: string): boolean => {
  if (getSupportReturn()) return false;
  const auth = useAuthStore.getState();
  const parked: SupportReturn = {
    ownerToken: localStorage.getItem("token") ?? "",
    ownerUser: localStorage.getItem("user"),
    owner: { user: auth.user, userId: auth.userId, role: auth.role, permissions: auth.permissions },
    returnPath,
    company: grant.company.name,
    expiresAt: Date.now() + grant.expiresInMinutes * 60_000,
  };
  sessionStorage.setItem(KEY, JSON.stringify(parked));
  localStorage.setItem("token", grant.token);
  localStorage.setItem("user", JSON.stringify({ id: grant.company.id, company_name: grant.company.name }));
  auth.login(grant.company.name, "admin", grant.company.permissions, grant.company.id, grant.company.businessCategory as never);
  return true;
};

/** Put the owner back. Returns the path to open next, or null when no support session was open. */
export const endSupportSession = (): string | null => {
  const parked = getSupportReturn();
  if (!parked) return null;
  localStorage.setItem("token", parked.ownerToken);
  if (parked.ownerUser) localStorage.setItem("user", parked.ownerUser);
  const { user, userId, role, permissions } = parked.owner;
  useAuthStore.getState().login(user ?? "", (role ?? "administrator") as "administrator", permissions, userId);
  sessionStorage.removeItem(KEY);
  return parked.returnPath;
};
