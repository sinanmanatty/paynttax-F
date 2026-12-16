// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import CartPanel from "./CartPanel";

afterEach(cleanup);

const base = {
  cart: [{ product_id: 1, product_name: "Pizza", qty: 1, rate: 100, discount_pct: 0, tax_pct: 5 }],
  orderTypes: [], activeOrderType: null, onOrderTypeChange: () => {}, onUpdateQty: () => {}, onRemoveLine: () => {},
  discountAmount: 0, onDiscountClick: () => {}, splitMode: false, onToggleSplit: () => {}, customerName: null,
  onCustomerClick: () => {}, itemStatusById: {},
} as unknown as React.ComponentProps<typeof CartPanel>;

describe("CartPanel bill details", () => {
  it("shows the breakdown and Total row as before when the Total is not in the footer", () => {
    render(<CartPanel {...base} />);
    expect(screen.getByText("Subtotal")).toBeDefined();
    expect(screen.getByText("Tax")).toBeDefined();
    expect(screen.queryByRole("button", { name: /bill details/i })).toBeNull();
  });

  it("keeps Subtotal, Discount and Tax under an arrow, closed until opened", () => {
    render(<CartPanel {...base} totalInFooter />);
    expect(screen.queryByText("Subtotal")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Show bill details" }));
    expect(screen.getByText("Subtotal")).toBeDefined();
    expect(screen.getByText("Tax")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Hide bill details" }));
    expect(screen.queryByText("Subtotal")).toBeNull();
  });
});
