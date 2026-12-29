import api from "../../api/api";

export interface BundleItem {
  id: number;
  product_id: number;
  qty: number;
  product_name?: string | null;
}

export interface Bundle {
  id: number;
  name: string;
  barcode: string;
  price: number;
  is_active: boolean;
  return_note_available: boolean;
  start_at?: string | null;
  end_at?: string | null;
  items: BundleItem[];
}

export interface BundleItemPayload {
  product_id: number;
  qty: number;
}

export interface BundleCreatePayload {
  name: string;
  barcode?: string;
  price?: number;
  is_active?: boolean;
  return_note_available?: boolean;
  start_at?: string | null;
  end_at?: string | null;
  items: BundleItemPayload[];
}

// Minimal scan-resolution shape — mirrors BatchByBarcodeResponse's
// "just enough to resolve, client does the rest" convention. `items`
// carry only product_id + qty; the caller looks each product up in its
// own already-loaded product list (see pages/billing/pos.tsx handleScan
// / addBundleToCart).
export interface BundleScanItem {
  product_id: number;
  qty: number;
}

export interface BundleScanResponse {
  id: number;
  name: string;
  barcode: string;
  price: number;
  items: BundleScanItem[];
}

/** `timeout` in milliseconds; 0 = no limit. */
export const getBundleByBarcode = (barcode: string, timeout = 0) =>
  api.get<{ success: boolean; data: BundleScanResponse }>(
    `/bundle/by-barcode/${encodeURIComponent(barcode)}`,
    { timeout },
  );

export const getAllBundles = () =>
  api.get<{ success: boolean; data: Bundle[] }>("/bundle");

export const getBundleById = (bundleId: number) =>
  api.get<{ success: boolean; data: Bundle }>(`/bundle/${bundleId}`);

export const createBundle = (data: BundleCreatePayload) =>
  api.post<{ success: boolean; data: Bundle }>("/bundle", data);

export const updateBundle = (bundleId: number, data: Partial<BundleCreatePayload>) =>
  api.put<{ success: boolean; data: Bundle }>(`/bundle/${bundleId}`, data);

export const deleteBundle = (bundleId: number) =>
  api.delete<{ success: boolean }>(`/bundle/${bundleId}`);
