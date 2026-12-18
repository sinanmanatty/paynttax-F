import api from "../../api/api";
import { kotsForTable } from "../../components/POS/TableGridPicker";

// Atomic Multi-KOT table transfer (backend Phase 3). The server owns every
// decision; this module only (1) asks the backend whether the feature is on,
// (2) builds the expected KOT/order id sets from the server's own active-KOT
// list (GET /kot?include_active=true -- never from cart state), (3) calls the
// batch endpoint and (4) turns backend errors into user-facing guidance.

export type TransferCapability = { enabled: boolean; can_transfer: boolean; branch_id: number | null };

export const TRANSFER_DISABLED: TransferCapability = { enabled: false, can_transfer: false, branch_id: null };

// Fail closed: any error / unexpected shape == feature unavailable. A frontend
// env var never counts as proof; only the backend's own answer does.
export async function getTableTransferCapability(): Promise<TransferCapability> {
  try {
    const res = await api.get("/kot/table-transfer/capability");
    const body = (res?.data?.data ?? res?.data) as Partial<TransferCapability> | undefined;
    const enabled = body?.enabled === true;
    return {
      enabled,
      can_transfer: enabled && body?.can_transfer === true,
      branch_id: typeof body?.branch_id === "number" ? body.branch_id : null,
    };
  } catch {
    return TRANSFER_DISABLED;
  }
}

export type TransferRequest = {
  source_table_id: number;
  destination_table_id: number;
  expected_kot_ids: number[];
  expected_order_ids: number[];
  merge?: boolean;
};

export type TransferResult = {
  batch_id: string;
  merged?: boolean;
  source_table_id: number;
  destination_table_id: number;
  kot_ids: number[];
  order_ids: number[];
  kots: Array<Record<string, unknown>>;
};

export async function transferTableKots(req: TransferRequest): Promise<TransferResult> {
  // Only the contract fields are ever sent: no items, prices, charges or
  // kitchen data -- nothing that could re-create or re-send a kitchen order.
  const body: TransferRequest = {
    source_table_id: req.source_table_id,
    destination_table_id: req.destination_table_id,
    expected_kot_ids: req.expected_kot_ids,
    expected_order_ids: req.expected_order_ids,
    ...(req.merge ? { merge: true } : {}),
  };
  const res = await api.post("/kot/table-transfer", body);
  return (res?.data?.data ?? res?.data) as TransferResult;
}

export type TransferKot = {
  id: number;
  kot_no?: string;
  table_id: number | null;
  pos_order_id?: number | null;
  is_cancelled: boolean;
  merged_into_kot_id?: number | null;
  billing_state: "not_billed" | "partially_billed" | "fully_billed";
  grand_total: number;
  unbilled_grand_total?: number | null;
  items?: unknown[];
};

export type TransferPlan = {
  sourceTableId: number;
  kots: TransferKot[];
  kotIds: number[];
  orderIds: number[];
  blockers: string[];
};

// Authoritative sets come straight from the server's active-KOT rows for the
// source table: same filter the table grid uses to paint a table red.
export function buildTransferPlan(activeKots: TransferKot[], sourceTableId: number): TransferPlan {
  const seen = new Set<number>();
  const kots = kotsForTable(activeKots as never, sourceTableId)
    .filter((k) => (seen.has(k.id) ? false : (seen.add(k.id), true)))
    .sort((a, b) => a.id - b.id) as TransferKot[];
  const orderIds = Array.from(
    new Set(kots.map((k) => k.pos_order_id).filter((v): v is number => typeof v === "number")),
  ).sort((a, b) => a - b);
  const blockers = kots
    .filter((k) => k.billing_state === "partially_billed")
    .map((k) => `${k.kot_no || `KOT #${k.id}`} is partly billed. Finish billing it before transferring.`);
  return { sourceTableId, kots, kotIds: kots.map((k) => k.id), orderIds, blockers };
}

export type TransferErrorInfo = {
  status: number | null;
  code: string | null;
  message: string;
  // true == the backend state moved on: reload KOTs/tables, show the fresh
  // data and let the USER decide to retry. Never auto-resubmit.
  refresh: boolean;
};

const CODE_MESSAGES: Record<string, string> = {
  DESTINATION_OCCUPIED: "The destination table is occupied now. Pick an empty table.",
  PARTIALLY_BILLED: "A KOT on this table is partly billed. Finish billing it before transferring.",
  UNSENT_DRAFT: "This table has an order that was not sent to the kitchen. Send or discard it first.",
  ORDER_WITHOUT_KOTS: "An open order on this table has no active KOTs. Ask a manager to resolve it.",
  ORDER_SPLIT: "An order on this table also has rounds on another table. It cannot be moved here.",
  ORDER_NOT_OPEN: "A KOT on this table belongs to an order that is no longer open.",
  BRANCH_MISMATCH: "A KOT or order on this table belongs to a different branch.",
  TRANSFER_SET_MISMATCH: "The table changed while you were reviewing it. Details were refreshed - review and retry.",
  STATE_CHANGED: "The table changed while you were reviewing it. Details were refreshed - review and retry.",
};

export function describeTransferError(err: unknown): TransferErrorInfo {
  const e = err as { response?: { status?: number; data?: { detail?: unknown } } } | undefined;
  const status = e?.response?.status ?? null;
  if (status == null) {
    return { status: null, code: null, message: "Could not reach the server. Check the connection and try again.", refresh: false };
  }
  const detail = e?.response?.data?.detail;
  const code = detail && typeof detail === "object" ? ((detail as { code?: string }).code ?? null) : null;
  const text =
    typeof detail === "string"
      ? detail
      : detail && typeof detail === "object"
        ? ((detail as { message?: string }).message ?? "")
        : "";
  if (status === 409) {
    return {
      status,
      code,
      message: (code && CODE_MESSAGES[code]) || text || "The table changed. Details were refreshed - review and retry.",
      refresh: true,
    };
  }
  if (status === 404) {
    return { status, code, message: "Table not found or no longer available. Details were refreshed.", refresh: true };
  }
  if (status === 403) {
    return { status, code, message: "You are not allowed to transfer these tables.", refresh: false };
  }
  if (status === 422) {
    return { status, code, message: text || "These tables cannot be used for a transfer (different branch).", refresh: false };
  }
  return { status, code, message: text || "Transfer failed. Please try again.", refresh: false };
}
