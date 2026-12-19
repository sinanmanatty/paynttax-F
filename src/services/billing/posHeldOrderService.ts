import api from "../../api/api";

/** A parked (Hold) restaurant POS order, kept on the server per company. */
export type HeldOrderRow = {
  id: number;
  label: string | null;
  item_count: number;
  held_by: number | null;
  created_at: string;
};

export type HeldOrderPayload = { cart: unknown[]; orderMeta: Record<string, unknown>; activeRole?: string };

const unwrap = <T,>(res: { data?: { data?: T } }): T => res?.data?.data as T;

export async function saveHeldOrder(body: { label: string | null; item_count: number; payload: HeldOrderPayload }) {
  return unwrap<HeldOrderRow>(await api.post("/pos-held-orders", body));
}

export async function listHeldOrders() {
  return unwrap<HeldOrderRow[]>(await api.get("/pos-held-orders")) ?? [];
}

export async function getHeldOrder(id: number) {
  return unwrap<HeldOrderRow & { payload: HeldOrderPayload }>(await api.get(`/pos-held-orders/${id}`));
}

export async function deleteHeldOrder(id: number) {
  await api.delete(`/pos-held-orders/${id}`);
}
