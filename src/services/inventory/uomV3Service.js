// UOM v3 (S8-S13) API calls. Every rule is enforced by the server; the UI only displays and submits.
import api from "../../api/api";
import { sharedGet } from "../../api/sharedGet";

export const getAdoptionEvidence = (productId) => api.get(`/product/${productId}/base-unit/adoption`);
export const adoptBaseUnit = (productId, unitId, reason) =>
  api.post(`/product/${productId}/base-unit/adopt`, { unit_id: unitId, reason });

export const getInventoryFeatures = () => sharedGet("/inventory/feature-settings");
export const setInventoryFeature = (feature, enabled) =>
  api.put(`/inventory/feature-settings/${feature}`, { enabled });

export const resolvePrice = (params, timeout = 0) => api.get("/pricing/resolve", { params, timeout });
export const getPriceLists = () => api.get("/price-lists");
export const createPriceList = (payload) => api.post("/price-lists", payload);
export const updatePriceList = (listId, payload) => api.put(`/price-lists/${listId}`, payload);
export const deletePriceList = (listId) => api.delete(`/price-lists/${listId}`);
export const getPriceListItems = (listId) => api.get(`/price-lists/${listId}/items`);
export const getPriceListPreview = (listId, params = {}) => api.get(`/price-lists/${listId}/preview`, { params });
export const savePriceListItem = (listId, payload) => api.post(`/price-lists/${listId}/items`, payload);
export const updatePriceListItem = (listId, itemId, payload) =>
  api.put(`/price-lists/${listId}/items/${itemId}`, payload);
export const deletePriceListItem = (listId, itemId) => api.delete(`/price-lists/${listId}/items/${itemId}`);
export const bulkSavePriceListItems = (listId, items) => api.post(`/price-lists/${listId}/items/bulk`, { items });
export const assignCustomerPriceList = (customerId, priceListId) =>
  api.put(`/customer/${customerId}/price-list`, { price_list_id: priceListId });
export const assignSupplierPriceList = (supplierId, priceListId) =>
  api.put(`/supplier/${supplierId}/price-list`, { price_list_id: priceListId });

export const getReturnReceipts = (returnId) => api.get(`/sales-return/${returnId}/receipts`);
export const createReturnReceipt = (returnId, payload) => api.post(`/sales-return/${returnId}/receipts`, payload);
export const reverseReturnReceipt = (receiptId) => api.post(`/sales-return/receipts/${receiptId}/reverse`);
export const setCreditOnly = (returnId, itemId, qty) =>
  api.put(`/sales-return/${returnId}/items/${itemId}/credit-only`, { credit_only_qty: qty });

export const previewLandedCost = (payload) => api.post("/purchase/landed-cost/preview", payload);

// Read-only server conversion (same validation as posting). side: "stock" | "purchase" | "sale".
export const previewConversion = (productId, payload) => api.post(`/product/${productId}/units/preview`, payload);

export const getPriceApprovals = (status) => api.get("/price-approvals", { params: status ? { status } : {} });

export const requestPriceApproval = (payload) => api.post("/price-approvals", payload);

export const decidePriceApproval = (approvalId, approve, reason) =>
  api.post(`/price-approvals/${approvalId}/decision`, { approve, reason });

// Approvals of one billing document (its idempotency key) or one saved draft invoice.
export const getDocumentPriceApprovals = ({ documentKey, invoiceId } = {}) =>
  api.get("/price-approvals", { params: { ...(documentKey ? { document_key: documentKey } : {}),
                                          ...(invoiceId ? { invoice_id: invoiceId } : {}) } });

// Below-minimum lines of an unsaved billing document and the approvals bound to it (read-only, server floors).
export const checkMinimumPrices = (payload) => api.post("/pricing/minimum-check", payload);
