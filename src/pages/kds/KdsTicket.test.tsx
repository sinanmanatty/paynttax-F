import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import KdsTicket, { type KOT, type KOTItem } from "./KdsTicket";

const now = new Date("2026-12-29T12:00:00Z").getTime();
const line = (id: number, product_name: string, line_status = "pending", over: Partial<KOTItem> = {}): KOTItem => ({
  id, product_id: id * 10, product_name, qty: 1, unit: "Nos", specification: null, line_status, kitchen_id: 1, ...over,
});
const ticket = (over: Partial<KOT> = {}): KOT => ({
  id: 1, kot_no: "KOT-0001", kot_date: new Date(now - 60_000).toISOString(), table_name: "T4", order_type_name: "Dine In",
  narration: null, is_held: false, items: [line(1, "Paneer Tikka"), line(2, "Garlic Naan", "in_progress"), line(3, "Dal", "completed")], ...over,
});

const show = (kot: KOT, over: { soldOutIds?: Set<number>; busy?: boolean } = {}) => {
  const on = {
    onAdvance: vi.fn(), onUndo: vi.fn(), onAllReady: vi.fn(), onHold: vi.fn(), onRush: vi.fn(), onPrint: vi.fn(), onSoldOut: vi.fn(),
  };
  render(
    <KdsTicket
      kot={kot} now={now} thresholds={{ caution_minutes: 5, critical_minutes: 10 }} soldOutIds={new Set()} busyItemId={null} busy={false}
      formatElapsed={(ms) => `${ms / 60_000} min`} formatLine={(i) => `${i.qty}× ${i.product_name}`} {...on} {...over}
    />,
  );
  return on;
};
const button = (name: string | RegExp) => screen.getByRole("button", { name }) as HTMLButtonElement;
const names = () => screen.getAllByRole("button").map((b) => b.getAttribute("aria-label") ?? b.textContent);

afterEach(cleanup);

describe("a ticket of the kitchen screen", () => {
  it("has the dishes, All ready and one button for everything rare", () => {
    show(ticket());
    expect(names()).toEqual(["More for KOT-0001", "1× Paneer TikkaPending", "1× Garlic NaanCooking", "Undo", "All ready"]);
    for (const text of ["Table T4", "Dine-in", "KOT-0001"]) expect(screen.getByText(text)).toBeTruthy();
  });

  it("a tap on a dish moves it on, and Ready can be taken back", () => {
    const kot = ticket();
    const on = show(kot);
    fireEvent.click(button(/Paneer Tikka/));
    fireEvent.click(button(/Garlic Naan/));
    expect(on.onAdvance.mock.calls).toEqual([[kot.items[0]], [kot.items[1]]]);
    fireEvent.click(button("Undo"));
    expect(on.onUndo).toHaveBeenCalledWith(kot.items[2]);
    fireEvent.click(button("All ready"));
    expect(on.onAllReady).toHaveBeenCalledTimes(1);
  });

  it("the three dots open rush, hold, print again and sold out, and close after a choice", () => {
    const on = show(ticket(), { soldOutIds: new Set([30]) }); // Dal is sold out already
    fireEvent.click(button("More for KOT-0001"));
    const rare = within(screen.getByRole("group", { name: "Rare actions for KOT-0001" }));
    expect(rare.getAllByRole("button").map((b) => b.textContent)).toEqual(["Rush", "Hold", "Print again", "Paneer Tikka", "Garlic Naan"]);
    fireEvent.click(button("Mark Garlic Naan sold out"));
    expect(on.onSoldOut).toHaveBeenCalledWith({ product_id: 20, product_name: "Garlic Naan" });
    expect(screen.queryByRole("group")).toBeNull();
    for (const [name, call] of [["Rush", on.onRush], ["Hold", on.onHold], ["Print again", on.onPrint]] as const) {
      fireEvent.click(button("More for KOT-0001"));
      fireEvent.click(button(name));
      expect(call).toHaveBeenCalledTimes(1);
    }
  });

  it("on hold: only Resume works, not the dishes", () => {
    const on = show(ticket({ is_held: true }));
    expect(screen.queryByRole("button", { name: "All ready" })).toBeNull();
    fireEvent.click(button(/Paneer Tikka/));
    fireEvent.click(button("Undo"));
    expect(on.onAdvance).not.toHaveBeenCalled();
    expect(on.onUndo).not.toHaveBeenCalled();
    fireEvent.click(button("Resume"));
    expect(on.onHold).toHaveBeenCalledTimes(1);
  });

  it("late: the ticket itself stays readable, only the red behind its clock blinks", () => {
    show(ticket({ kot_date: new Date(now - 11 * 60_000).toISOString() }));
    const card = screen.getByRole("region", { name: "KOT-0001" });
    expect(card.className).toContain("border-red-500");
    expect(card.className).not.toContain("animate-pulse");
    expect(card.querySelectorAll("[class*=animate-pulse]")).toHaveLength(1);
    expect(card.querySelector("[class*=animate-pulse]")!.textContent).toBe("");
    expect(screen.getByText("11 min")).toBeTruthy();
  });

  it("names the order type when there is no table and no token", () => {
    show(ticket({ table_name: null, order_type_name: "Delivery" }));
    expect(screen.getAllByText("Delivery")).toHaveLength(1);
  });
});
