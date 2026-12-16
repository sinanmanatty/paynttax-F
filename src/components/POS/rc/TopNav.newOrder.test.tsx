import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import TopNav from "./TopNav";

afterEach(cleanup);

const base = {
  search: "", onSearchChange: vi.fn(), onReprintKot: vi.fn(), onOpenItem: vi.fn(),
  showImages: true, onToggleShowImages: vi.fn(), activeOrders: [], onResumeOrder: vi.fn(),
  shiftStatus: "open" as const, onOpenShiftManager: vi.fn(),
};
const mount = (extra: Record<string, unknown> = {}) =>
  render(<MemoryRouter><TopNav {...base} {...(extra as object)} /></MemoryRouter>);

describe("TopNav New Order button", () => {
  it("shows New Order and calls the handler when one is passed", () => {
    const open = vi.fn();
    mount({ onNewOrder: open });
    fireEvent.click(screen.getByText("New Order"));
    expect(open).toHaveBeenCalledTimes(1);
  });
  it("cafe (no handler): the button does not exist, the rest of the bar stays", () => {
    mount();
    expect(screen.queryByText("New Order")).toBeNull();
    expect(screen.getByTitle("Home")).toBeTruthy();
  });
});
