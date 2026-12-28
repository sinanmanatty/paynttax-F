import api from "../../api/api";

export type InventoryUnitSummary = {
  id: number;
  serial_number?: string | null;
  imei1?: string | null;
  imei2?: string | null;
  status: string;
  custody?: string;
  sellable?: boolean;
  lineage_role?: "original" | "replacement" | string;
  service_case_id?: number | null;
  replacement_of_unit_id?: number | null;
  replacement_unit_id?: number | null;
  replacement_completed_at?: string | null;
  replacement_return?: {
    id: number;
    status: string;
    resolution?: string | null;
    received_at?: string | null;
    inspected_at?: string | null;
    location_id?: number | null;
    notes?: string | null;
  } | null;
  purchase_date?: string | null;
  warranty_start?: string | null;
  warranty_end?: string | null;
  location_id?: number | null;
  post_replacement_disposition?: InventoryUnitDispositionSummary | null;
};

export type InventoryUnitDispositionSummary = {
  id: number;
  service_case_id: number;
  disposition_type: string;
  state: string;
  resale_classification?: string | null;
  supplier_outcome?: string | null;
  resale_eligible: boolean;
  started_at: string;
  completed_at?: string | null;
};

// Phase 3E.2 -- real sale info, replacing the Phase 3C placeholder
// (previously always null / "not_available_until_phase_3d"). Present
// when sale_availability === "linked": the unit's InventoryUnit.
// invoice_item_id resolved to a real InvoiceItem + Invoice.
export type InventoryUnitSaleInfo = {
  invoice_id: number;
  invoice_no: string;
  invoice_date?: string | null;
  invoice_status: string;
  invoice_item_id: number;
  rate: number;
  customer_id?: number | null;
  customer_name?: string | null;
  trn_no?: string | null;
  phone?: string | null;
  email?: string | null;
};

export type InventoryUnitDetail = InventoryUnitSummary & {
  under_warranty: boolean;
  eligibility_reason: string;
  product: {
    id: number;
    name: string;
    code?: string | null;
    tracking_mode: "quantity" | "serial" | "imei" | string;
    brand?: string | null;
    model?: string | null;
    model_number?: string | null;
  };
  purchase?: {
    id: number;
    purchase_no: string;
    purchase_date?: string | null;
    supplier_id: number;
    supplier_name: string;
  } | null;
  opening_stock?: {
    id: number;
    quantity: number;
    purchase_cost: number;
    created_at?: string | null;
  } | null;
  location?: { id: number; name: string } | null;
  sale: InventoryUnitSaleInfo | null;
  // "linked" (real sale record found), "not_sold" (never sold, or the
  // link was cleared by an AVAILABLE inspection resolution), or
  // "sale_record_missing" (invoice_item_id set but unresolved -- should
  // be unreachable given the FK constraint).
  sale_availability: "linked" | "not_sold" | "sale_record_missing" | string;
  replacement?: {
    service_case_id: number;
    replacement_completed_at?: string | null;
    replacement_reason?: string | null;
    warranty_policy?: string | null;
    warranty_start?: string | null;
    warranty_end?: string | null;
    unit?: InventoryUnitSummary | null;
  } | null;
  replacement_origin?: {
    service_case_id: number;
    original_unit_id: number;
    replacement_completed_at?: string | null;
    warranty_policy?: string | null;
    warranty_start?: string | null;
    warranty_end?: string | null;
  } | null;
  supplier_return?: {
    purchase_return_id: number;
    purchase_return_item_id: number;
    return_no: string;
    return_date?: string | null;
    supplier_id: number;
    supplier_name?: string | null;
    purchase_id?: number | null;
    status: string;
  } | null;
};

export const getInventoryUnits = (params?: {
  product_id?: number;
  status?: string;
  location_id?: number;
  has_location?: boolean;
}) => api.get("/inventory-unit", { params });

export const getInventoryUnit = (id: number) => api.get(`/inventory-unit/${id}`);

export const searchInventoryUnit = (identifier: string) =>
  api.get("/inventory-unit/search", { params: { identifier } });

// Phase 3D -- sale-time picker. NOT gated by STOCK permission on the
// backend (route_handler/inventory/inventoryUnitRouteHandler.py::
// get_available_inventory_units_handler uses the same no_waiter_kitchen
// gate as invoice creation) -- a cashier without STOCK access can still
// call this.
export const getAvailableInventoryUnits = (params: {
  product_id?: number;
  /** An exact IMEI / serial, as scanned: finds the unit and its product. */
  identifier?: string;
  location_id?: number;
}) => api.get("/inventory-unit/available", { params });

// Phase 3E.2 PART 4 -- with-bill return picker. Same not-STOCK-gated
// convention as getAvailableInventoryUnits above (route_handler/
// inventory/inventoryUnitRouteHandler.py::
// get_sold_inventory_units_for_return_handler uses the same
// no_waiter_kitchen gate). Optionally narrowed to units sold on one
// exact InvoiceItem when returning against a known source invoice line.
export const getSoldInventoryUnitsForReturn = (params: {
  product_id: number;
  invoice_item_id?: number;
}) => api.get("/inventory-unit/sold-for-return", { params });

export type ServiceCaseStatus = "OPEN" | "IN_INSPECTION" | "APPROVED" | "REJECTED" | "RESOLVED";
export type WarrantyDecision = "UNDER_WARRANTY" | "OUT_OF_WARRANTY";
export type ServiceResolution = "REPAIRED" | "NO_REPAIR" | "WARRANTY_REJECTED" | "OTHER" | "REPLACED";

export type InventoryUnitServiceCase = {
  id: number;
  inventory_unit_id: number;
  product: {
    id: number;
    name: string;
    code?: string | null;
    brand?: string | null;
    model?: string | null;
    model_number?: string | null;
  };
  imei1?: string | null;
  imei2?: string | null;
  serial_number?: string | null;
  unit_status: string;
  warranty_start?: string | null;
  warranty_end?: string | null;
  under_warranty: boolean;
  eligibility_reason: string;
  status: ServiceCaseStatus;
  issue: string;
  inspection_notes?: string | null;
  warranty_decision?: WarrantyDecision | null;
  resolution?: ServiceResolution | null;
  opened_at: string;
  resolved_at?: string | null;
  actor?: string | null;
  replacement_unit_id?: number | null;
  replacement_unit?: InventoryUnitSummary | null;
  source_invoice_item_id?: number | null;
  source_sales_return_item_id?: number | null;
  source_replacement_return_id?: number | null;
  replacement_completed_at?: string | null;
  replacement_actor?: string | null;
  replacement_reason?: string | null;
  replacement_warranty_policy?: string | null;
  replacement_warranty_start?: string | null;
  replacement_warranty_end?: string | null;
  effective_warranty?: WarrantyEligibility;
  claim_source?: ReplacementClaimSource | null;
  source_replacement_return?: ReplacementReturnLineageSummary | null;
  lineage?: InventoryUnitReplacementLineage;
  replacement_eligible?: boolean;
  replacement_blocked_reason?: string | null;
};

export type WarrantyEligibility = {
  warranty_start?: string | null;
  warranty_end?: string | null;
  under_warranty: boolean;
  eligibility_reason: string;
};

export type ReplacementClaimSource = {
  id: number;
  invoice_id: number;
  invoice_no: string;
  invoice_date?: string | null;
  customer_id?: number | null;
  customer_name?: string | null;
  phone?: string | null;
  email?: string | null;
};

export type ReplacementReturnLineageSummary = {
  id: number;
  service_case_id: number;
  replacement_unit_id: number;
  status: ReplacementReturnStatus;
  resolution?: ReplacementReturnResolution | null;
  received_at: string;
  inspected_at?: string | null;
};

export type ReplacementLineageHop = {
  service_case_id: number;
  source_unit: InventoryUnitSummary & { product_id: number; invoice_item_id?: number | null };
  replacement_unit: InventoryUnitSummary & { product_id: number; invoice_item_id?: number | null };
  completed_at?: string | null;
  reason?: string | null;
  warranty_policy?: string | null;
  effective_warranty_start?: string | null;
  effective_warranty_end?: string | null;
  source_invoice_item_id?: number | null;
  source_sales_return_item_id?: number | null;
  source_replacement_return_id?: number | null;
  replacement_returns: ReplacementReturnLineageSummary[];
};

export type InventoryUnitReplacementLineage = {
  requested_unit: InventoryUnitSummary & { product_id: number; invoice_item_id?: number | null };
  physical_root_unit: InventoryUnitSummary & { product_id: number; invoice_item_id?: number | null };
  customer_claim_root_unit?: (InventoryUnitSummary & { product_id: number; invoice_item_id?: number | null }) | null;
  source_invoice_item?: ReplacementClaimSource | null;
  source_sales_return_item_id?: number | null;
  immediate_parent_unit?: InventoryUnitSummary | null;
  immediate_replacement_unit?: InventoryUnitSummary | null;
  hops: ReplacementLineageHop[];
  current_assigned_unit?: InventoryUnitSummary | null;
  current_customer_held_unit?: InventoryUnitSummary | null;
  current_actionable_unit?: InventoryUnitSummary | null;
  current_custody: string;
  effective_warranty: WarrantyEligibility;
  active_service_case_id?: number | null;
  source_replacement_return?: ReplacementReturnLineageSummary | null;
  replacement_eligible: boolean;
  blocked_reason?: string | null;
  traversal_hops: number;
};

export const openInventoryUnitServiceCase = (unitId: number, issue: string) =>
  api.post(`/inventory-unit/${unitId}/service-case`, { issue });

export const getInventoryUnitServiceCase = (caseId: number) =>
  api.get(`/inventory-unit-service-case/${caseId}`);

export const updateInventoryUnitServiceCase = (
  caseId: number,
  data: {
    status?: ServiceCaseStatus;
    inspection_notes?: string | null;
    warranty_decision?: WarrantyDecision | null;
    resolution?: ServiceResolution | null;
  },
) => api.patch(`/inventory-unit-service-case/${caseId}`, data);

export const getInventoryUnitServiceHistory = (unitId: number) =>
  api.get(`/inventory-unit/${unitId}/service-history`);

export const getOpenInventoryUnitServiceCases = () =>
  api.get("/inventory-unit-service-cases/open");

/** A returned unit held for warranty / marked damaged becomes sellable stock again. */
export const restockInventoryUnit = (unitId: number) =>
  api.post(`/inventory-unit/${unitId}/restock`);

export const getInventoryUnitReplacementLineage = (unitId: number) =>
  api.get(`/inventory-unit/${unitId}/replacement-lineage`);

export const replaceInventoryUnit = (
  caseId: number,
  data: {
    replacement_unit_id: number;
    replacement_reason: string;
    warranty_policy: "REMAINING_ORIGINAL";
    idempotency_key: string;
  },
) => api.post(`/inventory-unit-service-case/${caseId}/replace`, data);

export type ReplacementReturnStatus = "PENDING_INSPECTION" | "RESOLVED" | "CANCELLED";
export type ReplacementReturnResolution = "AVAILABLE" | "DAMAGED" | "WARRANTY";

export type InventoryUnitReplacementReturn = {
  id: number;
  service_case_id: number;
  replacement_unit_id: number;
  status: ReplacementReturnStatus;
  resolution?: ReplacementReturnResolution | null;
  reason: string;
  inspection_notes?: string | null;
  previous_location?: { id: number; name: string } | null;
  received_location?: { id: number; name: string } | null;
  unit_cost: number;
  received_at: string;
  received_by?: string | null;
  inspected_at?: string | null;
  inspected_by?: string | null;
  cancelled_at?: string | null;
  cancelled_by?: string | null;
  cancellation_reason?: string | null;
  replacement_completed_at?: string | null;
  replacement_warranty_start?: string | null;
  replacement_warranty_end?: string | null;
  original_unit?: InventoryUnitSummary | null;
  replacement_unit?: InventoryUnitSummary | null;
  invoice?: { id: number; invoice_no: string; invoice_date?: string | null; status: string; invoice_item_id: number } | null;
  sales_return?: { id: number; return_no: string; return_date?: string | null; status: string; sales_return_item_id: number } | null;
  customer?: { id?: number | null; name?: string | null; phone?: string | null; email?: string | null; trn_no?: string | null } | null;
  financial_inconsistency: boolean;
  financial_warning?: string | null;
  idempotent_replay?: boolean;
};

export const receiveInventoryUnitReplacementReturn = (
  caseId: number,
  data: { received_location_id: number; reason: string; idempotency_key: string },
) => api.post(`/inventory-unit-service-case/${caseId}/replacement-returns`, data);

export const getInventoryUnitReplacementReturns = (caseId: number) =>
  api.get(`/inventory-unit-service-case/${caseId}/replacement-returns`);

export const getInventoryUnitReplacementReturn = (returnId: number) =>
  api.get(`/inventory-unit-replacement-return/${returnId}`);

export const inspectInventoryUnitReplacementReturn = (
  returnId: number,
  data: { resolution: ReplacementReturnResolution; notes?: string | null; idempotency_key: string },
) => api.post(`/inventory-unit-replacement-return/${returnId}/inspect`, data);

export const cancelInventoryUnitReplacementReturn = (
  returnId: number,
  data: { reason: string; idempotency_key: string },
) => api.post(`/inventory-unit-replacement-return/${returnId}/cancel`, data);

export type InventoryUnitDispositionAction = {
  id: number;
  action_type: string;
  previous_state?: string | null;
  new_state: string;
  previous_unit_status: string;
  new_unit_status: string;
  actor?: string | null;
  notes?: string | null;
  created_at: string;
};

export type InventoryUnitDisposition = InventoryUnitDispositionSummary & {
  inventory_unit_id: number;
  location?: { id: number; name: string } | null;
  unit_status: string;
  sellable: boolean;
  unit_cost: number;
  notes?: string | null;
  actor?: string | null;
  replacement: {
    service_case_id: number;
    replacement_unit_id: number;
    replacement_date?: string | null;
    warranty_start?: string | null;
    warranty_end?: string | null;
  };
  original_invoice?: {
    id: number;
    invoice_item_id: number;
    invoice_no: string;
    invoice_date?: string | null;
    customer_id?: number | null;
    customer_name?: string | null;
  } | null;
  allowed_actions: string[];
  actions: InventoryUnitDispositionAction[];
};

export type PostReplacementDispositionView = {
  inventory_unit_id: number;
  unit_status: string;
  custody: string;
  sellable: boolean;
  replacement_case_id?: number | null;
  replacement?: InventoryUnitDisposition["replacement"] | null;
  original_invoice?: InventoryUnitDisposition["original_invoice"];
  location?: InventoryUnitDisposition["location"];
  allowed_actions: string[];
  current?: InventoryUnitDisposition | null;
  history: InventoryUnitDisposition[];
};

export const getPostReplacementDispositions = (unitId: number) =>
  api.get(`/inventory-unit/${unitId}/post-replacement-dispositions`);

export const startPostReplacementDisposition = (
  unitId: number,
  data: { action: string; notes?: string | null; idempotency_key: string },
) => api.post(`/inventory-unit/${unitId}/post-replacement-dispositions`, data);

export const transitionPostReplacementDisposition = (
  dispositionId: number,
  data: { action: string; notes?: string | null; idempotency_key: string },
) => api.post(`/inventory-unit-disposition/${dispositionId}/actions`, data);
