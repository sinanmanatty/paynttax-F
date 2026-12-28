import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ComponentProps } from "react";

vi.mock("react-hot-toast", () => ({ default: { success: vi.fn(), error: vi.fn() } }));
vi.mock("../../../services/billing/tableTransferService", async (orig) => {
  const actual = await orig<typeof import("../../../services/billing/tableTransferService")>();
  return { ...actual, transferTableKots: vi.fn() };
});

import TableTransferModal from "./TableTransferModal";
type P = ComponentProps<typeof TableTransferModal>;
import { transferTableKots, type TransferKot } from "../../../services/billing/tableTransferService";

const transfer = transferTableKots as unknown as ReturnType<typeof vi.fn>;

const tables = [
  { id: 1, name: "T1", branch_id: 1 }, { id: 2, name: "T2", branch_id: 1 }, { id: 3, name: "T3", branch_id: 1 },
  { id: 4, name: "T4", branch_id: 2 }, { id: 5, name: "T5", branch_id: null }, { id: 6, name: "T6", branch_id: 1 },
];
const kot = (id: number, tableId: number, extras: Partial<TransferKot> = {}): TransferKot => ({
  id, kot_no: `KOT-${id}`, table_id: tableId, pos_order_id: null, is_cancelled: false, merged_into_kot_id: null,
  billing_state: "not_billed", grand_total: 100, items: [{}, {}], ...extras,
});
const result = (kotIds: number[], orderIds: number[]) => ({
  batch_id: "b1", source_table_id: 1, destination_table_id: 2, kot_ids: kotIds, order_ids: orderIds, kots: [],
});
const axiosErr = (status: number, detail: unknown) => ({ response: { status, data: { detail } } });

const card = (name: string) => screen.getByText(name).closest("button") as HTMLButtonElement;

function setup(activeKots: TransferKot[], overrides: Record<string, unknown> = {}) {
  const props: Record<string, unknown> & { onClose: ReturnType<typeof vi.fn>; onTransferred: ReturnType<typeof vi.fn>; onRefresh: ReturnType<typeof vi.fn> } = {
    open: true, tables, activeKots, onClose: vi.fn(), onTransferred: vi.fn(), onRefresh: vi.fn(), ...overrides,
  };
  const view = render(<TableTransferModal {...(props as unknown as P)} />);
  return { props, ...view };
}

beforeEach(() => transfer.mockReset());
afterEach(cleanup);

describe("TableTransferModal", () => {
  it("renders nothing while closed (gate-disabled parents never open it)", () => {
    setup([kot(1, 1)], { open: false });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("lists only occupied tables as sources", () => {
    setup([kot(1, 1), kot(2, 3)]);
    expect(screen.getByText("T1")).toBeTruthy();
    expect(screen.getByText("T3")).toBeTruthy();
    expect(screen.queryByText("T2")).toBeNull();
  });

  it("shows every active round, counts, and only same-branch destinations (single KOT)", () => {
    setup([kot(1, 1)]);
    fireEvent.click(card("T1"));
    expect(screen.getByLabelText("KOT rounds to transfer").textContent).toContain("KOT-1");
    expect(screen.getByText("1 KOT round")).toBeTruthy();      // a ticket without an order: nothing about orders
    expect(screen.getByText("T2")).toBeTruthy();
    expect(screen.queryByText("T4")).toBeNull();   // other branch
    expect(screen.queryByText("T5")).toBeNull();   // unassigned
  });

  it("multiple rounds and multiple orders are all listed and counted", () => {
    setup([kot(1, 1, { pos_order_id: 100 }), kot(2, 1, { pos_order_id: 100 }), kot(3, 1, { pos_order_id: 101 })]);
    fireEvent.click(card("T1"));
    expect(within(screen.getByLabelText("KOT rounds to transfer")).getAllByRole("listitem")).toHaveLength(3);
    expect(screen.getByText(/3 KOT rounds · 2 orders/)).toBeTruthy();
  });

  it("an occupied destination is a merge: said before, confirmed as a merge, sent as a merge", async () => {
    transfer.mockResolvedValue({ ...result([1], []), destination_table_id: 3, merged: true });
    const { props } = setup([kot(1, 1), kot(2, 3)]);
    fireEvent.click(card("T1"));
    fireEvent.click(card("T3"));
    expect(screen.getByRole("status").textContent).toContain("will merge both tables");
    expect(screen.queryByRole("button", { name: "Review transfer" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Review merge" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm merge" }));
    await waitFor(() => expect(props.onClose).toHaveBeenCalled());
    expect(transfer).toHaveBeenCalledTimes(1);
    expect(transfer).toHaveBeenCalledWith({
      source_table_id: 1, destination_table_id: 3, expected_kot_ids: [1], expected_order_ids: [], merge: true,
    });
  });

  it("an occupied destination with a partly billed round cannot be merged into", () => {
    setup([kot(1, 1), kot(2, 3, { billing_state: "partially_billed" })]);
    fireEvent.click(card("T1"));
    fireEvent.click(card("T3"));
    expect(screen.getByRole("status").textContent).toContain("cannot be merged");
    expect((screen.getByRole("button", { name: "Review transfer" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("branch restriction: a source without a branch has no destinations", () => {
    setup([kot(1, 5)]);
    fireEvent.click(card("T5"));
    expect(screen.getByText(/not assigned to a branch/)).toBeTruthy();
    expect(screen.queryByText("T2")).toBeNull();
  });

  it("partly billed round blocks the transfer", () => {
    setup([kot(1, 1, { billing_state: "partially_billed" })]);
    fireEvent.click(card("T1"));
    fireEvent.click(card("T2"));
    expect(screen.getByLabelText("Transfer blockers").textContent).toContain("partly billed");
    expect((screen.getByRole("button", { name: "Review transfer" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("empty destination -> confirm dialog -> one POST with server-derived ids -> success", async () => {
    transfer.mockResolvedValue(result([1, 2, 3], [100, 101]));
    const { props } = setup([kot(3, 1, { pos_order_id: 101 }), kot(1, 1, { pos_order_id: 100 }), kot(2, 1, { pos_order_id: 100 })]);
    fireEvent.click(card("T1"));
    fireEvent.click(card("T2"));
    fireEvent.click(screen.getByRole("button", { name: "Review transfer" }));
    const dlg = screen.getByRole("dialog", { name: "Confirm transfer" });
    expect(within(dlg).getByText("T1")).toBeTruthy();
    expect(within(dlg).getByText("T2")).toBeTruthy();
    expect(within(dlg).getByText(/3 KOT rounds · 2 orders/)).toBeTruthy();
    fireEvent.click(within(dlg).getByRole("button", { name: "Confirm transfer" }));
    await waitFor(() => expect(props.onClose).toHaveBeenCalled());
    expect(transfer).toHaveBeenCalledTimes(1);
    expect(transfer).toHaveBeenCalledWith({
      source_table_id: 1, destination_table_id: 2, expected_kot_ids: [1, 2, 3], expected_order_ids: [100, 101], merge: false,
    });
    expect(props.onTransferred).toHaveBeenCalledTimes(1);
  });

  it("duplicate clicks while the request is pending send exactly one request", async () => {
    let release: (v: unknown) => void = () => {};
    transfer.mockReturnValue(new Promise((r) => { release = r; }));
    const { props } = setup([kot(1, 1)]);
    fireEvent.click(card("T1"));
    fireEvent.click(card("T2"));
    fireEvent.click(screen.getByRole("button", { name: "Review transfer" }));
    const btn = screen.getByRole("button", { name: "Confirm transfer" });
    fireEvent.click(btn); fireEvent.click(btn); fireEvent.click(btn);
    expect(transfer).toHaveBeenCalledTimes(1);
    expect((screen.getByRole("button", { name: /Transferring/ }) as HTMLButtonElement).disabled).toBe(true);
    release(result([1], []));
    await waitFor(() => expect(props.onClose).toHaveBeenCalled());
    expect(transfer).toHaveBeenCalledTimes(1);
  });

  it("409 conflict refreshes state, shows guidance and does NOT resubmit; user can retry afterwards", async () => {
    transfer.mockRejectedValueOnce(axiosErr(409, { code: "TRANSFER_SET_MISMATCH", message: "x" }));
    const { props, rerender } = setup([kot(1, 1)]);
    fireEvent.click(card("T1"));
    fireEvent.click(card("T2"));
    fireEvent.click(screen.getByRole("button", { name: "Review transfer" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm transfer" }));
    await waitFor(() => expect(props.onRefresh).toHaveBeenCalledTimes(1));
    expect(screen.getByRole("alert").textContent).toContain("review and retry");
    expect(transfer).toHaveBeenCalledTimes(1);              // no blind resubmit
    expect(props.onClose).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog", { name: "Confirm transfer" })).toBeNull();
    // parent reloaded: a new round appeared on the source table
    rerender(<TableTransferModal {...({ ...props, activeKots: [kot(1, 1), kot(9, 1, { pos_order_id: 55 })] } as unknown as P)} />);
    expect(screen.getByLabelText("KOT rounds to transfer").textContent).toContain("KOT-9");
    transfer.mockResolvedValueOnce(result([1, 9], [55]));
    fireEvent.click(card("T2"));
    fireEvent.click(screen.getByRole("button", { name: "Review transfer" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm transfer" }));
    await waitFor(() => expect(props.onClose).toHaveBeenCalled());
    expect(transfer).toHaveBeenLastCalledWith({
      source_table_id: 1, destination_table_id: 2, expected_kot_ids: [1, 9], expected_order_ids: [55], merge: false,
    });
  });

  it("API/network failure shows an error without refresh and allows a retry that succeeds", async () => {
    transfer.mockRejectedValueOnce(new Error("Network Error"));
    const { props } = setup([kot(1, 1)]);
    fireEvent.click(card("T1"));
    fireEvent.click(card("T2"));
    fireEvent.click(screen.getByRole("button", { name: "Review transfer" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm transfer" }));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("Could not reach the server"));
    expect(props.onRefresh).not.toHaveBeenCalled();
    expect(props.onClose).not.toHaveBeenCalled();
    transfer.mockResolvedValueOnce(result([1], []));
    fireEvent.click(screen.getByRole("button", { name: "Review transfer" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm transfer" }));
    await waitFor(() => expect(props.onClose).toHaveBeenCalled());
    expect(transfer).toHaveBeenCalledTimes(2);
  });

  it("403 branch denial is shown and does not trigger a refresh loop", async () => {
    transfer.mockRejectedValueOnce(axiosErr(403, "Branch Access Denied"));
    const { props } = setup([kot(1, 1)]);
    fireEvent.click(card("T1"));
    fireEvent.click(card("T2"));
    fireEvent.click(screen.getByRole("button", { name: "Review transfer" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm transfer" }));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("not allowed"));
    expect(props.onRefresh).not.toHaveBeenCalled();
  });

  it("if a refresh empties the source table the picker returns to step 1", async () => {
    transfer.mockRejectedValueOnce(axiosErr(409, { code: "STATE_CHANGED", message: "x" }));
    const { props, rerender } = setup([kot(1, 1)]);
    fireEvent.click(card("T1"));
    fireEvent.click(card("T2"));
    fireEvent.click(screen.getByRole("button", { name: "Review transfer" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm transfer" }));
    await waitFor(() => expect(props.onRefresh).toHaveBeenCalled());
    rerender(<TableTransferModal {...({ ...props, activeKots: [] } as unknown as P)} />);
    expect(screen.getByText("No tables with active orders.")).toBeTruthy();
  });
});
