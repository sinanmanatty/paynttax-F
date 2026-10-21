// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import CartPanel from "./CartPanel";

afterEach(cleanup);
const base = {
  cart: [],
  orderTypes: [],
  activeOrderType: null,
  onOrderTypeChange: () => {},
  onUpdateQty: () => {},
  onRemoveLine: () => {},
  discountAmount: 0,
  onDiscountClick: () => {},
  splitMode: false,
  onToggleSplit: () => {},
  customerName: null,
  onCustomerClick: () => {},
  itemStatusById: {},
};
const mount = (extra: Record<string, unknown>) => render(<CartPanel {...(base as any)} {...extra} />);

describe("CartPanel order-type loading", () => {
  it("loading: busy state + message, tabs disabled", () => {
    mount({ orderTypesStatus: "loading" });
    expect(screen.getByText("Loading order types...")).toBeTruthy();
    expect(screen.getByTestId("order-type-tabs").getAttribute("aria-busy")).toBe("true");
    expect((screen.getByText("DINE IN") as HTMLButtonElement).disabled).toBe(true);
  });
  it("error: message + Retry calls handler", () => {
    const retry = vi.fn();
    mount({ orderTypesStatus: "error", onRetryOrderTypes: retry });
    expect(screen.getByText("Could not load order types.")).toBeTruthy();
    fireEvent.click(screen.getByText("Retry"));
    expect(retry).toHaveBeenCalled();
  });
  it("ready: no loading/error notices; matched tab enabled", () => {
    mount({ orderTypesStatus: "ready", orderTypes: [{ id: 1, name: "Dine In", order_mode: "Dine In" }] });
    expect(screen.queryByText("Loading order types...")).toBeNull();
    expect(screen.queryByText("Could not load order types.")).toBeNull();
    expect((screen.getByText("DINE IN") as HTMLButtonElement).disabled).toBe(false);
  });
});
