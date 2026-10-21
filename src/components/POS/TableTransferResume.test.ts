import { beforeEach, describe, expect, it } from "vitest";
import { kotsForTable } from "./TableGridPicker";
import { usePosOrderStore } from "../../store/posOrderStore";

const item = (id: number, extras: Record<string, unknown> = {}) => ({
  id, product_id: id, product_name: `Item ${id}`, qty: 2, billed_qty: 0,
  rate: 120, tax_pct: 5, kitchen_id: 41, line_status: "in_progress", ...extras,
});

const kot = (id: number, tableId: number, extras: Record<string, unknown> = {}) => ({
  id, kot_no: `KOT-${id}`, table_id: tableId, table_name: `Table ${tableId}`,
  is_cancelled: false, merged_into_kot_id: null, billing_state: "not_billed" as const,
  grand_total: 252, items: [item(id * 10)], ...extras,
});

describe("table KOT resume", () => {
  beforeEach(() => usePosOrderStore.getState().resetOrder());

  it("resumes one KOT at destination with original item and kitchen identity", () => {
    const moved = kot(1, 20, { items: [item(11)] });
    expect(kotsForTable([moved], 10)).toEqual([]);
    expect(kotsForTable([moved], 20)).toEqual([moved]);
    usePosOrderStore.getState().resumeTableKots([moved], null);
    const state = usePosOrderStore.getState();
    expect(state.orderMeta.tableId).toBe(20);
    expect(state.orderMeta.activeKotIds).toEqual([1]);
    expect(state.cart[0].kot_item_id).toBe(11);
    expect(state.cart[0].kitchen_id).toBe(41);
  });

  it("resumes multiple rounds once, preserving combo identity and billing quantity", () => {
    const rounds = [
      kot(1, 20, { items: [item(11, {
        billed_qty: 1, bundle_id: 8, bundle_name: "Meal", bundle_instance_id: "bundle_8_A",
      })] }),
      kot(2, 20, { items: [item(21, { kitchen_id: 42 })] }),
    ];
    usePosOrderStore.getState().resumeTableKots([...rounds, rounds[0]], null);
    const state = usePosOrderStore.getState();
    expect(state.orderMeta.activeKotIds).toEqual([1, 2]);
    expect(state.orderMeta.activeKotNos).toEqual(["KOT-1", "KOT-2"]);
    expect(state.cart.map((line) => [line.kot_item_id, line.qty])).toEqual([[11, 1], [21, 2]]);
    expect(state.cart[0].bundle_instance_id).toBe("bundle_8_A");
    expect(state.cart[1].kitchen_id).toBe(42);
  });

  it("excludes cancelled, merged, and settled KOTs from table and settlement IDs", () => {
    const rows = [
      kot(1, 20),
      kot(2, 20, { is_cancelled: true }),
      kot(3, 20, { billing_state: "fully_billed" }),
      kot(4, 20, { merged_into_kot_id: 1 }),
    ];
    expect(kotsForTable(rows, 20).map((row) => row.id)).toEqual([1]);
    usePosOrderStore.getState().resumeTableKots(rows, null);
    const state = usePosOrderStore.getState();
    expect(state.orderMeta.activeKotIds).toEqual([1]);
    expect(state.cart.map((line) => line.kot_item_id)).toEqual([10]);
  });
});
