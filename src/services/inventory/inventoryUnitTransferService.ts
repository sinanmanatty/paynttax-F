import api from "../../api/api";
import type { 
    InventoryUnitTransferCreate, 
    InventoryUnitTransferRead, 
    InventoryUnitTransferReceive, 
    InventoryUnitTransferCancel 
} from "../../types/inventoryUnitTransferTypes";

export type QuantityTransferLine = {
    id: number; product_id: number; product_name?: string | null; qty: number;
    received_qty: number; cancelled_qty: number; pending_qty: number; unit_cost?: number | null;
    // UOM v3 S7 dispatch snapshot (null for base-unit lines and history). qty / pending are base units.
    entered_qty?: number | null; entered_unit_id?: number | null; entered_unit_name?: string | null;
    conversion_factor?: number | null; package_content_qty?: number | null;
};
export type QuantityTransfer = {
    id: number; transfer_no: string; source_location_id: number; destination_location_id: number;
    source_location_name?: string | null; destination_location_name?: string | null;
    status: string; created_at: string; updated_at: string; quantity_items: QuantityTransferLine[];
    // The company's day of the dispatch and why it was sent (none on transfers before 2026-12-28).
    transfer_date?: string | null; notes?: string | null;
};
export type QuantityTransferCreate = {
    source_location_id: number; destination_location_id: number;
    // unit_id / package_content_qty only for a non-base unit: a base-unit line hashes exactly as before.
    items: { product_id: number; qty: number; unit_id?: number; package_content_qty?: number }[];
    // Only sent when typed: a transfer without a reason hashes exactly as before.
    notes?: string;
    idempotency_key: string;
};
export type QuantityTransferAction = {
    items: { product_id: number; qty: number; expected_pending_qty: number }[];
};

export const QuantityTransferService = {
    dispatch: async (data: QuantityTransferCreate): Promise<QuantityTransfer> =>
        (await api.post("/inventory/stock-transfers", data)).data,
    receive: async (id: number, data: QuantityTransferAction): Promise<QuantityTransfer> =>
        (await api.post(`/inventory/stock-transfers/${id}/receive`, data)).data,
    cancel: async (id: number, data: QuantityTransferAction): Promise<QuantityTransfer> =>
        (await api.post(`/inventory/stock-transfers/${id}/cancel`, data)).data,
    list: async (): Promise<QuantityTransfer[]> => (await api.get("/inventory/stock-transfers")).data,
    get: async (id: number): Promise<QuantityTransfer> => (await api.get(`/inventory/stock-transfers/${id}`)).data,
    available: async (locationId: number, productId: number): Promise<number> =>
        (await api.get("/inventory/stock-transfers/available", { params: { location_id: locationId, product_id: productId } })).data.available,
};

export const InventoryUnitTransferService = {
    dispatchTransfer: async (data: InventoryUnitTransferCreate): Promise<InventoryUnitTransferRead> => {
        const response = await api.post("/inventory/unit-transfers", data);
        return response.data;
    },

    receiveTransferUnits: async (transferId: number, data: InventoryUnitTransferReceive): Promise<InventoryUnitTransferRead> => {
        const response = await api.post(`/inventory/unit-transfers/${transferId}/receive`, data);
        return response.data;
    },

    cancelTransferUnits: async (transferId: number, data: InventoryUnitTransferCancel): Promise<InventoryUnitTransferRead> => {
        const response = await api.post(`/inventory/unit-transfers/${transferId}/cancel`, data);
        return response.data;
    },

    getTransfers: async (): Promise<InventoryUnitTransferRead[]> => {
        const response = await api.get("/inventory/unit-transfers");
        return response.data;
    },

    getTransferById: async (transferId: number): Promise<InventoryUnitTransferRead> => {
        const response = await api.get(`/inventory/unit-transfers/${transferId}`);
        return response.data;
    }
};
