import api from "../../api/api";

// Per-company tax settings -- backend models/tax_settings_model.py. tax_locked_until is an ISO date
// (YYYY-MM-DD) or null. Documents dated on or before it cannot be posted, edited or cancelled.
export const getTaxSettings = () => api.get("/tax-settings");

// Partial update: send only the field being changed.
export const saveTaxSettings = (data: {
  tax_locked_until?: string | null;
  total_rounding?: "none" | "0.005" | "0.05" | "1";
  total_rounding_mode?: "nearest" | "up" | "down";
}) =>
  api.put("/tax-settings", data);
