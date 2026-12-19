// Item price sheet: every item's prices, and one all-or-nothing save for many of them.
import api from "../../api/api";

export const getItemPrices = () => api.get("/item-prices");
export const saveItemPrices = (payload) => api.put("/item-prices", payload);
