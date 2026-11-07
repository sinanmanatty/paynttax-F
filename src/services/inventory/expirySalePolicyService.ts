import api from "../../api/api";

// Tenant expiry sale policy -- existing Admin.expiry_sale_policy column, enforced by the backend
// expiryPolicyService. GET: any tenant user. PUT: tenant administrator only (403 otherwise).
export type ExpirySalePolicy = "allow" | "warn" | "block";

export const EXPIRY_SALE_POLICIES: { value: ExpirySalePolicy; label: string }[] = [
  { value: "allow", label: "Allow - sell expired batches silently" },
  { value: "warn", label: "Warn - confirm before selling expired batches" },
  { value: "block", label: "Block - refuse sale of expired batches" },
];

export const getExpirySalePolicy = () => api.get("/inventory-settings/expiry-sale-policy");

export const saveExpirySalePolicy = (expiry_sale_policy: ExpirySalePolicy) =>
  api.put("/inventory-settings/expiry-sale-policy", { expiry_sale_policy });
