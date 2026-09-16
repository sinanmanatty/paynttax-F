import api from "../../api/api";
import type { 
    InventoryUnitTransferCreate, 
    InventoryUnitTransferRead, 
    InventoryUnitTransferReceive, 
    InventoryUnitTransferCancel 
} from "../../types/inventoryUnitTransferTypes";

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
