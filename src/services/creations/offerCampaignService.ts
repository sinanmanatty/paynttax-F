import api from "../../api/api";

// ── Offer Campaign ───────────────────────────────────────────────────────
// Matches taxModelService.ts / taxComponentService.ts conventions exactly
// -- plain Axios wrappers, no extra error handling here (callers already
// catch and surface err?.response?.data?.detail, same as every other
// creation service in this codebase).

export const getAllOfferCampaigns = (params?: { status?: string; search?: string }) =>
  api.get("/offer-campaigns", { params });

export const getOfferCampaignById = (id: number) => api.get(`/offer-campaigns/${id}`);

export const createOfferCampaign = (payload: any) => api.post("/offer-campaigns", payload);

export const updateOfferCampaign = (id: number, payload: any) =>
  api.put(`/offer-campaigns/${id}`, payload);

export const deleteOfferCampaign = (id: number) => api.delete(`/offer-campaigns/${id}`);

// ── Offer Campaign Products (resolved list + per-product override CRUD) ──

export const getCampaignProducts = (campaignId: number, search?: string) =>
  api.get(`/offer-campaigns/${campaignId}/products`, { params: search ? { search } : undefined });

export const addCampaignProduct = (campaignId: number, payload: any) =>
  api.post(`/offer-campaigns/${campaignId}/products`, payload);

export const updateCampaignProduct = (campaignId: number, itemId: number, payload: any) =>
  api.put(`/offer-campaigns/${campaignId}/products/${itemId}`, payload);

export const deleteCampaignProduct = (campaignId: number, itemId: number) =>
  api.delete(`/offer-campaigns/${campaignId}/products/${itemId}`);
