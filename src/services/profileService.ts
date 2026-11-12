import api from "../api/api"; // your axios instance

// GET PROFILE (works for both roles)
export const getMyProfile = () => api.get("/profile/me");

// UPDATE PROFILE (works for both roles)
export const updateMyProfile = (data: object) => api.put("/profile/me", data);

// CHANGE PASSWORD (works for both roles)
export const changeMyPassword = (data: {
  current_password: string;
  new_password: string;
  confirm_password: string;
}) => api.put("/profile/change-password", data);

/** Letterhead of the branch that issued a document (GET /branch/print-header). Blank fields mean
 *  "use the company value". Without branchId the backend uses the caller's transaction branch. */
export type BranchPrintHeader = {
  id: number;
  name: string;
  address: string;
  phone: string;
  email: string;
  tax_number: string;
};

export const getBranchPrintHeader = (branchId?: number | null) =>
  api.get<{ success: boolean; data: BranchPrintHeader }>("/branch/print-header", {
    params: typeof branchId === "number" ? { branch_id: branchId } : {},
  });
