// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const api = vi.hoisted(() => ({ createProduct: vi.fn(), getAllTaxes: vi.fn() }));
vi.mock("../../../services/creations/productService", () => ({ createProduct: api.createProduct }));
vi.mock("../../../services/creations/taxService", () => ({ getAllTaxes: api.getAllTaxes }));
vi.mock("react-hot-toast", () => ({ default: { success: vi.fn(), error: vi.fn() } }));

import OpenItemModal from "./OpenItemModal";
import * as currency from "../../../utils/currency";

const taxes = [
  { id: 1, tax_name: "GST 5%", sales_rate: 5 }, { id: 2, tax_name: "IGST 5%", sales_rate: 5 },
  { id: 3, tax_name: "GST 18%", sales_rate: 18 },
];

beforeEach(() => {
  api.createProduct.mockReset().mockResolvedValue({ data: { data: { id: 50 } } });
  api.getAllTaxes.mockReset().mockResolvedValue({ data: { data: taxes } });
});
afterEach(cleanup);

function open(tax: string) {
  const onConfirm = vi.fn();
  render(<OpenItemModal open submitting={false} kitchens={[{ id: 4, name: "Grill" }]} onConfirm={onConfirm} onClose={() => {}} />);
  fireEvent.change(screen.getByPlaceholderText(/Special Thali/), { target: { value: " Mandi " } });
  fireEvent.change(screen.getByPlaceholderText("0.00"), { target: { value: "200" } });
  fireEvent.change(screen.getByLabelText("Custom tax percent"), { target: { value: tax } });
  return { onConfirm, add: () => screen.getByRole("button", { name: /Add to Cart/ }) as HTMLButtonElement };
}

describe("Open Item", () => {
  it("adds a one-time item without touching the menu or the taxes", () => {
    const { onConfirm, add } = open("12");
    fireEvent.click(add());
    expect(onConfirm).toHaveBeenCalledWith({ name: "Mandi", qty: 1, rate: 200, tax_pct: 12, kitchen_id: null });
    expect(api.createProduct).not.toHaveBeenCalled();
    expect(api.getAllTaxes).not.toHaveBeenCalled();
  });

  it("saves to the menu with the Tax Master entry, which the cashier picks when two have the same rate", async () => {
    const { onConfirm, add } = open("5");
    fireEvent.click(screen.getByRole("checkbox"));
    expect(add().disabled).toBe(true); // the taxes are not known yet
    fireEvent.click(await screen.findByLabelText("Tax for the menu item"));
    fireEvent.mouseDown(screen.getByRole("option", { name: "IGST 5%" }));
    fireEvent.click(add());
    await waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(1));
    expect(api.createProduct.mock.calls[0][0]).toMatchObject({
      name: "Mandi", selling_price_exc_tax: 200, selling_price_inc_tax: 210, sale_tax_percent: 5, default_sales_tax_id: 2,
    });
  });

  it("does not save a menu item with a rate Tax Master does not have", async () => {
    const { add } = open("12");
    fireEvent.click(screen.getByRole("checkbox"));
    expect(await screen.findByText(/Tax Master has no 12% tax/)).toBeTruthy();
    expect(add().disabled).toBe(true);
    fireEvent.click(screen.getByRole("checkbox"));
    expect(add().disabled).toBe(false);
  });

  it.each([["INR", "0,5,12,18"], ["SAR", "0,15"], ["AED", "0,5"], ["OMR", "0,5"], ["BHD", "0,10"], ["KWD", "0"], ["QAR", "0"]])(
    "offers the tax rates of the country: %s", (code, rates) => {
      const spy = vi.spyOn(currency, "currencyCode").mockReturnValue(code);
      open("");
      expect(screen.getAllByRole("button", { name: /^\d+%$/ }).map((b) => parseInt(b.textContent!, 10)).join()).toBe(rates);
      spy.mockRestore();
    });
});
