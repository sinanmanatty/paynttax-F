// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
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

describe("CartPanel refire", () => {
  const sent = { ...base.cart[0], line_key: "kot::3::11", sentToKot: true, kot_item_id: 11 };
  const unsent = { ...base.cart[0], line_key: "new", product_name: "Soup" };
  const cart = [sent, unsent] as typeof base.cart;

  it("offers Refire on sent dishes only, and only when the screen allows it", () => {
    const onRefireItem = vi.fn();
    const { rerender } = render(<CartPanel {...base} cart={cart} onRefireItem={onRefireItem} />);
    expect(screen.queryByRole("button", { name: "Refire Soup" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Refire Pizza" }));
    expect(onRefireItem).toHaveBeenCalledWith(expect.objectContaining({ kot_item_id: 11 }));
    rerender(<CartPanel {...base} cart={cart} onRefireItem={onRefireItem} itemStatusById={{ 11: "cancelled" }} />);
    expect(screen.queryByRole("button", { name: "Refire Pizza" })).toBeNull();
    rerender(<CartPanel {...base} cart={cart} />);
    expect(screen.queryByRole("button", { name: "Refire Pizza" })).toBeNull();
  });

  it("shows how far the replacement is", () => {
    const refires = [{ id: 1, item_id: 11, status: "pending", completed_at: null }] as never;
    render(<CartPanel {...base} cart={cart} refires={refires} />);
    expect(screen.getByText("REFIRE COOKING")).toBeDefined();
  });
});
