import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import CartItemEditModal from "./CartItemEditModal";

afterEach(cleanup);

const item = { id: 1, product_name: "Hammer", price: 100, qty: 2, unit: "Nos", discount_pct: 10, specification: "red" };

describe("CartItemEditModal", () => {
  it("shows nothing without an item", () => {
    render(<CartItemEditModal item={null} onClose={vi.fn()} onDone={vi.fn()} />);
    expect(screen.queryByText("Hammer")).toBeNull();
  });

  it("starts from the cart line and gives it back unchanged on Done", () => {
    const onDone = vi.fn();
    render(<CartItemEditModal item={item} onClose={vi.fn()} onDone={onDone} />);
    expect(screen.getByText("Hammer")).toBeTruthy();
    fireEvent.click(screen.getByText("Done"));
    expect(onDone).toHaveBeenCalledWith({ ...item, price: 100, rate: 100, qty: 2, unit: "Nos", discount_pct: 10, specification: "red" });
  });

  it("keeps the discount between 0 and 100 percent", () => {
    const onDone = vi.fn();
    render(<CartItemEditModal item={item} onClose={vi.fn()} onDone={onDone} />);
    const pct = screen.getByDisplayValue("10") as HTMLInputElement;
    fireEvent.change(pct, { target: { value: "250" } });
    fireEvent.click(screen.getByText("Done"));
    expect(onDone.mock.calls[0][0].discount_pct).toBe(100);
  });

  it("never returns a negative price or quantity", () => {
    const onDone = vi.fn();
    render(<CartItemEditModal item={item} onClose={vi.fn()} onDone={onDone} />);
    fireEvent.change(screen.getByDisplayValue("100"), { target: { value: "-5" } });
    fireEvent.change(screen.getByDisplayValue("2"), { target: { value: "-1" } });
    fireEvent.click(screen.getByText("Done"));
    const out = onDone.mock.calls[0][0];
    expect([out.price, out.rate, out.qty]).toEqual([0, 0, 0]);
  });

  it("locks the price and discount while an offer is on, and keeps what was typed for later", () => {
    const onDone = vi.fn();
    const offer = { applies: true, campaign_name: "Bill 25", normal_rate: 100, offer_rate: 75, offer_percent: 25,
      eligible_qty: 2, normal_qty: 0, price_fixed: false } as any;
    render(<CartItemEditModal item={item} offerPreview={offer} onClose={vi.fn()} onDone={onDone} />);
    expect((screen.getByDisplayValue("100") as HTMLInputElement).disabled).toBe(true);
    expect((screen.getByDisplayValue("10") as HTMLInputElement).disabled).toBe(true);
    expect((screen.getByDisplayValue("2") as HTMLInputElement).disabled).toBe(false);
    expect(screen.getByText(/Your 10% discount is not used while the offer is on/)).toBeTruthy();
    fireEvent.click(screen.getByText("Done"));
    expect(onDone.mock.calls[0][0]).toMatchObject({ price: 100, discount_pct: 10 });
  });

  it("closes on Cancel without saving", () => {
    const onClose = vi.fn();
    const onDone = vi.fn();
    render(<CartItemEditModal item={item} onClose={onClose} onDone={onDone} />);
    fireEvent.click(screen.getByText("Cancel"));
    expect(onClose).toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
  });
});
