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
