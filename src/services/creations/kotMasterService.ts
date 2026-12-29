import { KDS_TIMEOUT_MS } from "../../utils/kdsPolling";
import api from "../../api/api";

// =====================================================================
// FLOOR
// =====================================================================
export const getFloors = () => api.get("/kot-masters/floors");
export const getFloorById = (id: number) =>
  api.get(`/kot-masters/floors/${id}`);
export const createFloor = (data: any) => api.post("/kot-masters/floors", data);
export const updateFloor = (id: number, data: any) =>
  api.put(`/kot-masters/floors/${id}`, data);
export const checkFloorEditable = (id: number) =>
  api.get(`/kot-masters/floors/${id}/edit-check`);

// =====================================================================
// SECTION
// =====================================================================
export const getSections = () => api.get("/kot-masters/sections");
export const getSectionById = (id: number) =>
  api.get(`/kot-masters/sections/${id}`);
export const createSection = (data: any) =>
  api.post("/kot-masters/sections", data);
export const updateSection = (id: number, data: any) =>
  api.put(`/kot-masters/sections/${id}`, data);
export const checkSectionEditable = (id: number) =>
  api.get(`/kot-masters/sections/${id}/edit-check`);

// =====================================================================
// TABLE
// =====================================================================
// forPos: list only the tables of the branch the caller transacts in (POS / waiter pickers).
export const getTables = (opts?: { forPos?: boolean }) =>
  api.get("/kot-masters/tables", opts?.forPos ? { params: { for_pos: true } } : undefined);
export const getTableById = (id: number) =>
  api.get(`/kot-masters/tables/${id}`);
export const createTable = (data: any) => api.post("/kot-masters/tables", data);
export const updateTable = (id: number, data: any) =>
  api.put(`/kot-masters/tables/${id}`, data);
export const checkTableEditable = (id: number) =>
  api.get(`/kot-masters/tables/${id}/edit-check`);

// =====================================================================
// ORDER TYPE
// =====================================================================
export const getOrderTypes = () => api.get("/kot-masters/order-type");
export const getOrderTypeById = (id: number) =>
  api.get(`/kot-masters/order-type/${id}`);
export const createOrderType = (data: any) =>
  api.post("/kot-masters/order-type", data);
export const updateOrderType = (id: number, data: any) =>
  api.put(`/kot-masters/order-type/${id}`, data);
export const checkOrderTypeEditable = (id: number) =>
  api.get(`/kot-masters/order-type/${id}/edit-check`);

// =====================================================================
// KITCHEN
// =====================================================================
export const getKitchens = () => api.get("/kot-masters/kitchens");
export const getKitchenById = (id: number) =>
  api.get(`/kot-masters/kitchens/${id}`);
export const createKitchen = (data: any) =>
  api.post("/kot-masters/kitchens", data);
export const updateKitchen = (id: number, data: any) =>
  api.put(`/kot-masters/kitchens/${id}`, data);
export const checkKitchenEditable = (id: number) =>
  api.get(`/kot-masters/kitchens/${id}/edit-check`);

// =====================================================================
// PREPARATION MESSAGE
// =====================================================================
export const getPreparationMessages = () =>
  api.get("/kot-masters/preparation-message");
export const getPreparationMessageById = (id: number) =>
  api.get(`/kot-masters/preparation-message/${id}`);
export const createPreparationMessage = (data: any) =>
  api.post("/kot-masters/preparation-message", data);
export const updatePreparationMessage = (id: number, data: any) =>
  api.put(`/kot-masters/preparation-message/${id}`, data);
export const checkPreparationMessageEditable = (id: number) =>
  api.get(`/kot-masters/preparation-message/${id}/edit-check`);

// =====================================================================
// KOT (order itself — matches your existing backend)
// =====================================================================
// from_date/to_date are full ISO datetime strings (e.g. `date.toISOString()`),
// not bare "YYYY-MM-DD" — GET /kot's from_date/to_date are UTC instants;
// see KotListPage.tsx's computeDateRange for why a date-only string isn't
// safe to send (KOT Report page hit this exact bug once already).
export const getKots = (params?: {
  customer_id?: number;
  from_date?: string;
  to_date?: string;
  include_active?: boolean;
  limit?: number;
  offset?: number;
}) => api.get("/kot", { params: params ?? {} });
export const getKotById = (id: number) => api.get(`/kot/${id}`);
export const getNextKotNo = () => api.get("/kot/next-no");
// Server-atomic, resets daily -- see KotRepository.get_next_takeaway_token.
export const getNextTakeawayToken = () => api.get("/kot/next-takeaway-token");
// `browserPrints`: this screen prints, in the browser, the kitchen slips the outlet's print PC does not take. The answer
// names the ones it does take (utils/kitchenPrint.ts). A phone never sends it: its slips without a printer are alarms.
const options = (browserPrints?: boolean, timeout?: number) =>
  browserPrints || timeout
    ? { ...(timeout ? { timeout } : {}), ...(browserPrints ? { headers: { "X-Kot-Browser-Print": "1" } } : {}) }
    : undefined;
export const createKot = (data: any, timeout?: number, browserPrints?: boolean) => api.post("/kot", data, options(browserPrints, timeout));
export const cancelKot = (id: number, data?: { reason?: string }, browserPrints?: boolean) =>
  api.put(`/kot/${id}/cancel`, data ?? {}, options(browserPrints));
/** The sent KOT again on the kitchen printers, marked REPRINT. The caller prints the stations the answer leaves out. */
export const reprintKot = (id: number, idempotencyKey: string, kitchenId?: number | null) =>
  api.post(`/kot/${id}/reprint`, { idempotency_key: idempotencyKey, ...forKitchen(kitchenId) }, options(true));
export const retryPrintJob = (id: number) => api.post(`/kot/print-jobs/${id}/retry`);
/** The slip is dealt with: the kitchen was told, or (`paperMm`) it is printed here and the answer has its picture. */
export const closePrintJob = (id: number, paperMm?: 58 | 80) => api.post(`/kot/print-jobs/${id}/close`, paperMm ? { paper_mm: paperMm } : {});
export const updateKotStatus = (id: number, status: string) =>
  api.put(`/kot/${id}/status`, { status });
/** Rider, payment choice, address and phone of a delivery already sent to the kitchen (all its open rounds). */
export const updateKotDelivery = (
  id: number,
  data: { driver_id?: number | null; is_cod?: boolean; delivery_address?: string; customer_phone?: string },
) => api.put(`/kot/${id}/delivery`, data);
export const updateKotItemStatus = (
  kotId: number,
  itemId: number,
  status: string,
  data?: { reason?: string },
  browserPrints?: boolean,
) => api.put(`/kot/${kotId}/items/${itemId}/status`, { status, ...(data ?? {}) }, options(browserPrints));
/** Cook one dish again at the restaurant's cost (utils/kotRefire.ts). */
export const refireKotItem = (kotId: number, itemId: number, data: Record<string, unknown>, timeout?: number, browserPrints?: boolean) =>
  api.post(`/kot/${kotId}/items/${itemId}/refire`, data, options(browserPrints, timeout));
export const undoKotRefire = (kotId: number, refireId: number, reason: string, browserPrints?: boolean) =>
  api.put(`/kot/${kotId}/refires/${refireId}/cancel`, { reason }, options(browserPrints));
export const getRefireLog = (params: { from_date?: string; to_date?: string }) => api.get("/kot/refires", { params });
export const getKotAuditLog = (kotId: number) => api.get(`/kot/${kotId}/audit-log`);
// Kitchen staff are bound to their assigned kitchen server-side. An admin has none, so the KDS passes the
// kitchen it picked (the backend only honours kitchen_id when the account has no assigned kitchen).
// `version` is what the screen already shows: when nothing changed the server answers only { unchanged: true }.
export const getKitchenQueue = (kitchenId?: number | null, version?: string | null) =>
  api.get("/kot/kitchen-queue", {
    params: { ...(kitchenId ? { kitchen_id: kitchenId } : {}), ...(version ? { version } : {}) },
    timeout: KDS_TIMEOUT_MS,
  });
/** Open KOTs of the outlet with their lines, and the sold-out dishes: one question for the whole waiter screen. */
export const getFloorState = (version?: string | null) =>
  api.get("/kot/floor-state", { params: version ? { version } : {}, timeout: KDS_TIMEOUT_MS });
/** The pass: tickets of every station until they are served. */
export const getExpoQueue = (version?: string | null) =>
  api.get("/kot/expo-queue", { params: version ? { version } : {}, timeout: KDS_TIMEOUT_MS });
export const setKotServed = (kotId: number, served: boolean) => api.put(`/kot/${kotId}/served`, { served });
/** Rush / priority and allergy of a sent KOT. A key left out stays as it is; null removes it. */
export const setKotFlags = (kotId: number, flags: { priority?: "rush" | "priority" | null; allergy?: string | null }) =>
  api.put(`/kot/${kotId}/flags`, flags);
export const getSoldOut = () => api.get("/kot/sold-out");
export const setSoldOut = (productId: number, soldOut: boolean) => api.put(`/kot/sold-out/${productId}`, { sold_out: soldOut });
export const requestTableBill = (tableId: number, requested: boolean) =>
  api.put(`/kot/tables/${tableId}/bill-request`, { requested });
export const getKitchenCancellations = () => api.get("/kot/kitchen-queue/cancellations");
export const setKotHold = (kotId: number, held: boolean) =>
  api.put(`/kot/${kotId}/hold`, { held });
// kitchen_id is only read for a login without an assigned kitchen (admin), as in getKitchenQueue.
const forKitchen = (kitchenId?: number | null) => (kitchenId ? { kitchen_id: kitchenId } : {});
/** The replacement dish is ready, or goes back on the screen after a wrong tap. */
export const setRefireReady = (kotId: number, refireId: number, ready: boolean, kitchenId?: number | null) =>
  api.put(`/kot/${kotId}/refires/${refireId}/${ready ? "ready" : "recall"}`, forKitchen(kitchenId));
/** Everything this station still has to do on the ticket becomes Ready. */
export const bumpKitchenTicket = (kotId: number, kitchenId?: number | null) =>
  api.put(`/kot/${kotId}/bump`, forKitchen(kitchenId));
/** Undoes the last Ready of this station on the ticket, or of one item. */
export const recallKitchenTicket = (kotId: number, kitchenId?: number | null, itemId?: number) =>
  api.put(`/kot/${kotId}/recall`, { ...forKitchen(kitchenId), ...(itemId ? { item_id: itemId } : {}) });
export const getClearedKitchenTickets = (kitchenId?: number | null) =>
  api.get("/kot/kitchen-queue/cleared", { params: forKitchen(kitchenId) });
export const getRecentCompletedKitchenItems = (minutes = 30, limit = 50) =>
  api.get("/kot/kitchen-queue/recent-completed", { params: { minutes, limit } });
/** When a ticket is late, per kitchen. kitchen_id as in getKitchenQueue: the kitchen the admin picked on the screen. */
export const getKdsSettings = (kitchenId?: number | null) =>
  api.get("/kot/kitchen-queue/settings", { params: forKitchen(kitchenId) });
export const updateKdsSettings = (cautionMinutes: number, criticalMinutes: number, kitchenId?: number | null) =>
  api.put(
    "/kot/kitchen-queue/settings",
    { caution_minutes: cautionMinutes, critical_minutes: criticalMinutes },
    { params: forKitchen(kitchenId) },
  );

// =====================================================================
// DELETE FUNCTIONS
// =====================================================================
export const deleteFloor = (id: number) => api.delete(`/kot-masters/floors/${id}`);
export const deleteSection = (id: number) => api.delete(`/kot-masters/sections/${id}`);
export const deleteTable = (id: number) => api.delete(`/kot-masters/tables/${id}`);
export const deleteOrderType = (id: number) => api.delete(`/kot-masters/order-type/${id}`);
export const deleteKitchen = (id: number) => api.delete(`/kot-masters/kitchens/${id}`);
export const deletePreparationMessage = (id: number) => api.delete(`/kot-masters/preparation-message/${id}`);
