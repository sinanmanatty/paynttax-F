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
export const getTables = () => api.get("/kot-masters/tables");
export const getTableById = (id: number) =>
  api.get(`/kot-masters/tables/${id}`);
export const createTable = (data: any) => api.post("/kot-masters/tables", data);
export const updateTable = (id: number, data: any) =>
  api.put(`/kot-masters/tables/${id}`, data);
export const checkTableEditable = (id: number) =>
  api.get(`/kot-masters/tables/${id}/edit-check`);

// =====================================================================
// CHAIR
// =====================================================================
export const getChairs = () => api.get("/kot-masters/chairs");
export const getChairById = (id: number) =>
  api.get(`/kot-masters/chairs/${id}`);
export const createChair = (data: any) => api.post("/kot-masters/chairs", data);
export const updateChair = (id: number, data: any) =>
  api.put(`/kot-masters/chairs/${id}`, data);
export const checkChairEditable = (id: number) =>
  api.get(`/kot-masters/chairs/${id}/edit-check`);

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
}) => api.get("/kot", { params: params ?? {} });
export const getKotById = (id: number) => api.get(`/kot/${id}`);
export const getNextKotNo = () => api.get("/kot/next-no");
// Server-atomic, resets daily -- see KotRepository.get_next_takeaway_token.
export const getNextTakeawayToken = () => api.get("/kot/next-takeaway-token");
export const createKot = (data: any) => api.post("/kot", data);
export const cancelKot = (id: number) => api.put(`/kot/${id}/cancel`);
export const updateKotStatus = (id: number, status: string) =>
  api.put(`/kot/${id}/status`, { status });
export const mergeKots = (kotIds: number[], targetKotId?: number) =>
  api.put("/kot/merge", {
    kot_ids: kotIds,
    target_kot_id: targetKotId ?? null,
  });
export const updateKotItemStatus = (
  kotId: number,
  itemId: number,
  status: string,
) => api.put(`/kot/${kotId}/items/${itemId}/status`, { status });
export const transferKotTable = (
  kotId: number,
  tableId: number,
  chairId?: number | null,
) => api.put(`/kot/${kotId}/table-transfer`, { table_id: tableId, chair_id: chairId ?? null });
export const getKitchenQueue = () => api.get("/kot/kitchen-queue");
export const setKotHold = (kotId: number, held: boolean) =>
  api.put(`/kot/${kotId}/hold`, { held });
export const getRecentCompletedKitchenItems = (minutes = 30, limit = 50) =>
  api.get("/kot/kitchen-queue/recent-completed", { params: { minutes, limit } });
export const getKdsSettings = () => api.get("/kot/kitchen-queue/settings");
export const updateKdsSettings = (cautionMinutes: number, criticalMinutes: number) =>
  api.put("/kot/kitchen-queue/settings", {
    caution_minutes: cautionMinutes,
    critical_minutes: criticalMinutes,
  });

// =====================================================================
// DELETE FUNCTIONS
// =====================================================================
export const deleteFloor = (id: number) => api.delete(`/kot-masters/floors/${id}`);
export const deleteSection = (id: number) => api.delete(`/kot-masters/sections/${id}`);
export const deleteTable = (id: number) => api.delete(`/kot-masters/tables/${id}`);
export const deleteChair = (id: number) => api.delete(`/kot-masters/chairs/${id}`);
export const deleteOrderType = (id: number) => api.delete(`/kot-masters/order-type/${id}`);
export const deleteKitchen = (id: number) => api.delete(`/kot-masters/kitchens/${id}`);
export const deletePreparationMessage = (id: number) => api.delete(`/kot-masters/preparation-message/${id}`);
