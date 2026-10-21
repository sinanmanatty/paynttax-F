import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../api/api", () => ({ default: { get: vi.fn(), post: vi.fn() } }));

import api from "../../api/api";
import { kotsForTable } from "../../components/POS/TableGridPicker";
import { usePosOrderStore } from "../../store/posOrderStore";
import {
  buildTransferPlan,
  describeTransferError,
  getTableTransferCapability,
  transferTableKots,
  TRANSFER_DISABLED,
  type TransferKot,
} from "./tableTransferService";

const get = api.get as unknown as ReturnType<typeof vi.fn>;
const post = api.post as unknown as ReturnType<typeof vi.fn>;

const kot = (id: number, tableId: number, extras: Partial<TransferKot> & Record<string, unknown> = {}): TransferKot => ({
  id, kot_no: `KOT-${id}`, table_id: tableId, pos_order_id: null, is_cancelled: false, merged_into_kot_id: null,
  billing_state: "not_billed", grand_total: 100, items: [], ...extras,
});

const axiosErr = (status: number, detail: unknown) => ({ response: { status, data: { detail } } });

beforeEach(() => { get.mockReset(); post.mockReset(); usePosOrderStore.getState().resetOrder(); });

describe("capability (backend is the only authority)", () => {
  it("is enabled only when the backend says enabled AND can_transfer", async () => {
    get.mockResolvedValue({ data: { data: { enabled: true, can_transfer: true, branch_id: 3 } } });
    expect(await getTableTransferCapability()).toEqual({ enabled: true, can_transfer: true, branch_id: 3 });
    expect(get).toHaveBeenCalledWith("/kot/table-transfer/capability");
  });
  it("gate disabled: stays off, and a waiter-type user cannot transfer", async () => {
    get.mockResolvedValue({ data: { data: { enabled: false, can_transfer: true, branch_id: null } } });
    expect(await getTableTransferCapability()).toEqual(TRANSFER_DISABLED);
    get.mockResolvedValue({ data: { data: { enabled: true, can_transfer: false, branch_id: 2 } } });
    expect((await getTableTransferCapability()).can_transfer).toBe(false);
  });
  it("fails closed on API error or garbage", async () => {
    get.mockRejectedValue(new Error("404"));
    expect(await getTableTransferCapability()).toEqual(TRANSFER_DISABLED);
    get.mockResolvedValue({ data: "<html>" });
    expect(await getTableTransferCapability()).toEqual(TRANSFER_DISABLED);
  });
});

describe("authoritative transfer plan", () => {
  it("single KOT without an order", () => {
    const plan = buildTransferPlan([kot(5, 1)], 1);
    expect(plan.kotIds).toEqual([5]);
    expect(plan.orderIds).toEqual([]);
  });
  it("multiple rounds of one order + a second order + a legacy KOT", () => {
    const rows = [kot(9, 1, { pos_order_id: 101 }), kot(3, 1, { pos_order_id: 100 }), kot(4, 1, { pos_order_id: 100 }),
                  kot(7, 1), kot(8, 2, { pos_order_id: 200 })];
    const plan = buildTransferPlan(rows, 1);
    expect(plan.kotIds).toEqual([3, 4, 7, 9]);       // sorted, only this table
    expect(plan.orderIds).toEqual([100, 101]);       // unique, from the server rows
  });
  it("ignores cancelled, merged and fully billed rounds and duplicate rows", () => {
    const rows = [kot(1, 1), kot(1, 1), kot(2, 1, { is_cancelled: true }), kot(3, 1, { merged_into_kot_id: 1 }),
                  kot(4, 1, { billing_state: "fully_billed" })];
    expect(buildTransferPlan(rows, 1).kotIds).toEqual([1]);
  });
  it("flags partially billed rounds as blockers", () => {
    const plan = buildTransferPlan([kot(1, 1), kot(2, 1, { billing_state: "partially_billed" })], 1);
    expect(plan.blockers).toHaveLength(1);
    expect(plan.blockers[0]).toContain("KOT-2");
  });
});

describe("batch request contract", () => {
  it("sends exactly the four contract fields - no items, charges or kitchen data", async () => {
    post.mockResolvedValue({ data: { data: { batch_id: "b", source_table_id: 1, destination_table_id: 2, kot_ids: [3], order_ids: [], kots: [] } } });
    const dirty = { source_table_id: 1, destination_table_id: 2, expected_kot_ids: [3], expected_order_ids: [],
                    items: [{ id: 1 }], charges: [{ id: 2 }], kitchen_id: 4 } as never;
    await transferTableKots(dirty);
    expect(post).toHaveBeenCalledTimes(1);
    expect(post.mock.calls[0][0]).toBe("/kot/table-transfer");
    expect(Object.keys(post.mock.calls[0][1]).sort()).toEqual(
      ["destination_table_id", "expected_kot_ids", "expected_order_ids", "source_table_id"]);
  });
});

describe("error mapping", () => {
  it("409 conflicts ask for a refresh and never suggest auto-retry", () => {
    for (const code of ["DESTINATION_OCCUPIED", "PARTIALLY_BILLED", "UNSENT_DRAFT", "ORDER_SPLIT", "TRANSFER_SET_MISMATCH", "STATE_CHANGED"]) {
      const info = describeTransferError(axiosErr(409, { code, message: "x" }));
      expect(info.refresh).toBe(true);
      expect(info.code).toBe(code);
      expect(info.message.length).toBeGreaterThan(10);
    }
    expect(describeTransferError(axiosErr(409, "Table is not assigned to a branch")).message).toContain("not assigned");
  });
  it("branch/permission/tenant errors do not refresh; network error is distinct", () => {
    expect(describeTransferError(axiosErr(403, "Branch Access Denied"))).toMatchObject({ status: 403, refresh: false });
    expect(describeTransferError(axiosErr(422, "Cannot transfer a KOT to a table of a different branch")).message).toContain("different branch");
    expect(describeTransferError(axiosErr(404, "Selected table not found"))).toMatchObject({ status: 404, refresh: true });
    expect(describeTransferError(new Error("Network Error"))).toMatchObject({ status: null, refresh: false });
  });
});

describe("resume after transfer", () => {
  const item = (id: number, extras: Record<string, unknown> = {}) => ({
    id, product_id: id, product_name: `Item ${id}`, qty: 2, billed_qty: 0, rate: 120, tax_pct: 5, kitchen_id: 41,
    line_status: "in_progress", ...extras,
  });
  const moved = (id: number, extras: Record<string, unknown> = {}) =>
    kot(id, 20, { table_name: "Table 20", items: [item(id * 10, extras)] } as never);

  it("source shows nothing, destination resumes each moved round once, already sent to kitchen", () => {
    const rows = [moved(1, { bundle_id: 8, bundle_name: "Meal", bundle_instance_id: "bundle_8_A" }), moved(2), moved(2)];
    expect(kotsForTable(rows as never, 10)).toEqual([]);                    // source: free
    expect(kotsForTable(rows as never, 20).map((k) => k.id)).toEqual([1, 2, 2]);
    usePosOrderStore.getState().resumeTableKots(rows as never, null);
    const s = usePosOrderStore.getState();
    expect(s.orderMeta.tableId).toBe(20);
    expect(s.orderMeta.activeKotIds).toEqual([1, 2]);                       // duplicates collapsed
    expect(s.cart).toHaveLength(2);
    expect(s.cart.every((l) => l.sentToKot === true)).toBe(true);           // nothing is re-sent to the kitchen
    expect(s.cart.map((l) => l.kitchen_id)).toEqual([41, 41]);
  });
  it("combo identity survives the move", () => {
    usePosOrderStore.getState().resumeTableKots(
      [moved(1, { bundle_id: 8, bundle_name: "Meal", bundle_instance_id: "bundle_8_A" })] as never, null);
    const line = usePosOrderStore.getState().cart[0];
    expect([line.bundle_id, line.bundle_name, line.bundle_instance_id, line.isComboComponent]).toEqual([8, "Meal", "bundle_8_A", true]);
  });
  it("billing history survives: only the unbilled remainder is loaded", () => {
    usePosOrderStore.getState().resumeTableKots([moved(1, { qty: 3, billed_qty: 1 })] as never, null);
    expect(usePosOrderStore.getState().cart[0].qty).toBe(2);
  });
});
