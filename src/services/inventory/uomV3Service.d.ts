// Types for uomV3Service.js (UOM v3 S8-S13 API calls). Every call returns the axios response; the server
// enforces every rule, so response bodies stay loosely typed here and are narrowed at each call site.
import type { AxiosResponse } from "axios";

// Response bodies differ per endpoint and are read directly by the existing callers.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ApiCall = Promise<AxiosResponse<any>>;

export function getAdoptionEvidence(productId: number | string): ApiCall;
export function adoptBaseUnit(productId: number | string, unitId: number | string, reason: string): ApiCall;

export function getInventoryFeatures(): ApiCall;
export function setInventoryFeature(feature: string, enabled: boolean): ApiCall;

/** `timeout` in milliseconds; 0 = no limit. */
export function resolvePrice(params: Record<string, unknown>, timeout?: number): ApiCall;
export function getPriceLists(): ApiCall;
export function createPriceList(payload: Record<string, unknown>): ApiCall;
export function updatePriceList(listId: number | string, payload: Record<string, unknown>): ApiCall;
export function deletePriceList(listId: number | string): ApiCall;
export function getPriceListItems(listId: number | string): ApiCall;
export function getPriceListPreview(listId: number | string, params?: Record<string, unknown>): ApiCall;
export function savePriceListItem(listId: number | string, payload: Record<string, unknown>): ApiCall;
export function updatePriceListItem(
  listId: number | string, itemId: number | string, payload: Record<string, unknown>,
): ApiCall;
export function deletePriceListItem(listId: number | string, itemId: number | string): ApiCall;
export function bulkSavePriceListItems(listId: number | string, items: Record<string, unknown>[]): ApiCall;
export function assignCustomerPriceList(customerId: number | string, priceListId: number | string | null): ApiCall;
export function assignSupplierPriceList(supplierId: number | string, priceListId: number | string | null): ApiCall;

export function getReturnReceipts(returnId: number | string): ApiCall;
export function createReturnReceipt(returnId: number | string, payload: Record<string, unknown>): ApiCall;
export function reverseReturnReceipt(receiptId: number | string): ApiCall;
export function setCreditOnly(returnId: number | string, itemId: number | string, qty: number | string): ApiCall;

export function previewLandedCost(payload: Record<string, unknown>): ApiCall;
export function previewConversion(productId: number | string, payload: Record<string, unknown>): ApiCall;
export function getDocumentPriceApprovals(
  args?: { documentKey?: string | null; invoiceId?: number | string | null },
): ApiCall;
export function checkMinimumPrices(payload: Record<string, unknown>): ApiCall;

export function getPriceApprovals(status?: string): ApiCall;

export function requestPriceApproval(payload: Record<string, unknown>): ApiCall;

export function decidePriceApproval(approvalId: number | string, approve: boolean, reason?: string): ApiCall;
