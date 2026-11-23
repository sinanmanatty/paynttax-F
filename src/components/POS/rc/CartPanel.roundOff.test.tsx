// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import CartPanel from "./CartPanel";

afterEach(cleanup);

const line = {
  product_id: 1,
  product_name: "Pizza",
  qty: 1,
  rate: 100,
  discount_pct: 0,
  tax_pct: 5,
};

const base = {
  cart: [line],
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
const mount = (extra: Record<string, unknown> = {}) =>
  render(<CartPanel {...(base as any)} {...extra} />);

describe("CartPanel Round Off row", () => {
  it("no round off: no row, Total is the grand total", () => {
    mount();
    expect(screen.queryByTestId("cart-round-off")).toBeNull();
    expect(screen.getAllByText("₹105.00").length).toBeGreaterThan(0);
    expect(screen.queryByText("₹104.98")).toBeNull();
  });

  it("negative round off: row shows the sign and Total is the payable amount", () => {
    mount({ roundOff: -0.02 });
    const row = screen.getByTestId("cart-round-off");
    expect(row.textContent).toContain("Round off");
    expect(row.textContent).toContain("-₹0.02");
    expect(screen.getByText("₹104.98")).toBeTruthy();
  });

  it("positive round off adds to the Total", () => {
    mount({ roundOff: 0.02 });
    expect(screen.getByTestId("cart-round-off").textContent).toContain("+₹0.02");
    expect(screen.getByText("₹105.02")).toBeTruthy();
  });
});
