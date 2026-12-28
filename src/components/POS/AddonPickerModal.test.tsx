import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import AddonPickerModal from "./AddonPickerModal";

afterEach(cleanup);
const offers = [{ product_id: 1, name: "Rice", is_required: true }, { product_id: 2, name: "Naan", is_required: true }, { product_id: 3, name: "Dip" }];
const show = (props: object) => {
  const onConfirm = vi.fn();
  render(<AddonPickerModal open dishName="Curry" offers={offers} catalog={[]} onConfirm={onConfirm} onClose={vi.fn()} {...props} />);
  return onConfirm;
};
const add = () => screen.getByRole("button", { name: /^Add/ }) as HTMLButtonElement;

it("a dish with required add-ons cannot be added without one of them", () => {
  const onConfirm = show({});
  expect(screen.queryByRole("button", { name: "No add-ons" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /Dip/ }));
  expect(add().disabled).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: /Naan/ }));
  fireEvent.click(add());
  expect(onConfirm.mock.calls[0][0].map((o: any) => o.name)).toEqual(["Naan", "Dip"]);
});

it("add-ons for a line of several plates go on all of them or on one", () => {
  const onConfirm = show({ addonsOnly: true, dishQty: 3 });
  fireEvent.click(screen.getByRole("button", { name: "On 1 only" }));
  fireEvent.click(screen.getByRole("button", { name: /Dip/ }));
  fireEvent.click(add());
  expect(onConfirm).toHaveBeenCalledWith([offers[2]], true);
});
