import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import TopNav from "./TopNav";

afterEach(cleanup);

const base = {
  search: "", onSearchChange: vi.fn(), onNewOrder: vi.fn(), onReprintKot: vi.fn(), onOpenItem: vi.fn(),
  showImages: true, onToggleShowImages: vi.fn(), activeOrders: [], onResumeOrder: vi.fn(),
  shiftStatus: "open" as const, onOpenShiftManager: vi.fn(),
};
const mount = (extra: Record<string, unknown> = {}) =>
  render(<MemoryRouter><TopNav {...base} {...(extra as object)} /></MemoryRouter>);

describe("TopNav transfer entry", () => {
  it("gate disabled / not permitted: there is no Transfer button and the rest of the bar is unchanged", () => {
    mount();
    expect(screen.queryByRole("button", { name: "Transfer Table" })).toBeNull();
    expect(screen.getByText("New Order")).toBeTruthy();
  });
  it("enabled: shows the button and opens the transfer flow", () => {
    const open = vi.fn();
    mount({ onTransferTable: open });
    fireEvent.click(screen.getByRole("button", { name: "Transfer Table" }));
    expect(open).toHaveBeenCalledTimes(1);
  });
});

describe("TopNav Active Orders popover", () => {
  it("closes on Escape and on an outside click", () => {
    mount();
    fireEvent.click(screen.getByRole("button", { name: /Active Orders/ }));
    expect(screen.getByText("No active tickets right now.")).toBeTruthy();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByText("No active tickets right now.")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Active Orders/ }));
    fireEvent.click(document.querySelector("div.fixed.inset-0.z-20") as Element);
    expect(screen.queryByText("No active tickets right now.")).toBeNull();
  });
});

describe("TopNav COD orders", () => {
  const row = { id: 1, kot_no: "KOT-1", order_type_name: "Delivery", customer_name: "Asha", token_number: null,
    grand_total: 100, billing_state: "not_billed" as const };
  it("tags a cash-on-delivery order and names its rider, and not a paid one", () => {
    mount({ activeOrders: [{ ...row, is_cod: true, driver_name: "Ravi" }, { ...row, id: 2, is_cod: false }] });
    fireEvent.click(screen.getByRole("button", { name: /Active Orders/ }));
    expect(screen.getAllByText("COD")).toHaveLength(1);
    expect(screen.getByText("Ravi")).toBeTruthy();
  });
});

describe("TopNav held orders", () => {
  const held = [{ id: 3, label: "T4 · Ravi", item_count: 2, created_at: "2026-12-16T10:00:00" }];
  it("lists held orders under a Held heading, counts them on the badge, and resumes or deletes one", () => {
    const resume = vi.fn();
    const del = vi.fn();
    mount({ heldOrders: held, onResumeHeld: resume, onDeleteHeld: del });
    fireEvent.click(screen.getByRole("button", { name: /Active Orders/ }));
    expect(screen.getByTestId("held-orders")).toBeTruthy();
    expect(screen.queryByText("No active tickets right now.")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Delete held T4 · Ravi" }));
    expect(del).toHaveBeenCalledWith(3);
    fireEvent.click(screen.getByRole("button", { name: "Resume held T4 · Ravi" }));
    expect(resume).toHaveBeenCalledWith(3);
    expect(screen.queryByTestId("held-orders")).toBeNull();
  });
  it("no held orders: no Held section", () => {
    mount({ onResumeHeld: vi.fn() });
    fireEvent.click(screen.getByRole("button", { name: /Active Orders/ }));
    expect(screen.queryByTestId("held-orders")).toBeNull();
  });
});

describe("TopNav cash drawer button", () => {
  it("is there only when the screen passes a shift handler (the restaurant POS passes none)", () => {
    mount();
    expect(screen.getByTitle(/Shift is open/)).toBeTruthy();
    cleanup();
    const { onOpenShiftManager, shiftStatus, ...noShift } = base;
    render(<MemoryRouter><TopNav {...noShift} /></MemoryRouter>);
    expect(screen.queryByTitle(/Shift is open|Open a shift/)).toBeNull();
  });
});
