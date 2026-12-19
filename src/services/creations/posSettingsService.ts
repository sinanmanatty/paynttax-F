import api from "../../api/api";
import type { KitchenMode } from "../../utils/kitchenMode";

// Restaurant/Cafe POS-level charge rates (Packaging/Delivery fee) -- see
// backend models/pos_settings_model.py. GET returns sane defaults even
// before any row exists (server hands back DEFAULT_PACKAGING_FEE/
// DEFAULT_DELIVERY_FEE), so the frontend never has to special-case "no
// settings saved yet" separately from "settings loaded".
export const getPosSettings = () => api.get("/pos-settings");

export const updatePosSettings = (data: {
  packaging_fee?: number;
  delivery_fee?: number;
  charges_v2_enabled?: boolean;
  allow_negative_stock?: boolean;
  kitchen_mode?: KitchenMode;
}) => api.put("/pos-settings", data);
