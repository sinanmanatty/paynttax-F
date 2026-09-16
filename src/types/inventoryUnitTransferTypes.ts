export interface InventoryUnitTransferItemRead {
    id: number;
    transfer_id: number;
    inventory_unit_id: number;
    status: string;
}

export interface InventoryUnitTransferRead {
    id: number;
    admin_id: number;
    transfer_no: string;
    source_location_id: number;
    destination_location_id: number;
    status: string;
    idempotency_key: string | null;
    created_by_admin: number | null;
    created_at: string;
    updated_at: string;
    items: InventoryUnitTransferItemRead[];
}

export interface InventoryUnitTransferCreate {
    transfer_no?: string;
    destination_location_id: number;
    inventory_unit_ids: number[];
    idempotency_key: string;
}

export interface InventoryUnitTransferReceive {
    inventory_unit_ids: number[];
    idempotency_key: string;
}

export interface InventoryUnitTransferCancel {
    inventory_unit_ids: number[];
    idempotency_key: string;
}
