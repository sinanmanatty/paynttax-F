// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

vi.mock("../../common/useUnits", () => ({ useUnits: () => ({ units: [
  { id: 12, name: "Kilogram" }, { id: 13, name: "Bag" }, { id: 14, name: "Tray" },
] }) }));
vi.mock("../../../services/creations/productUomService", () => ({
  getProductUnits: () => Promise.resolve({ data: { base_unit_id: 12, default_sales_unit_id: 14, data: [
    { unit_id: 13, is_active: true, sales_enabled: true, conversion_mode: "FIXED", default_conversion_factor: "50" },
    { unit_id: 14, is_active: true, sales_enabled: true, conversion_mode: "EDITABLE", default_conversion_factor: "30",
      sales_price: null },
  ] } }),
}));

import PosSalesUnitSelector from "./PosSalesUnitSelector";

afterEach(cleanup);

// UOM v3 S3: default sales unit; S2: Editable content in POS.
it("starts a new line in the default sales unit", async () => {
  const onChange = vi.fn();
  render(<PosSalesUnitSelector productId={3} selectedId={null} qty={1} content="" onChange={onChange} />);
  await waitFor(() => expect(onChange).toHaveBeenCalledWith(14, "Tray", "", undefined, 30));
});

it("lets an editable unit take the actual content, falling back to the default", async () => {
  const onChange = vi.fn();
  const { rerender } = render(
    <PosSalesUnitSelector productId={3} selectedId={14} qty={2} content="" onChange={onChange} />);
  const input = await screen.findByLabelText("POS actual content");
  expect(screen.getByText("Approx. base qty 60")).toBeTruthy();
  fireEvent.change(input, { target: { value: "28" } });
  expect(onChange).toHaveBeenLastCalledWith(14, "Tray", "28", undefined, 28);
  // The input is controlled by `content`: the cart stores the change and passes it back, as the POS does.
  rerender(<PosSalesUnitSelector productId={3} selectedId={14} qty={2} content="28" onChange={onChange} />);
  expect(screen.getByText("Approx. base qty 56")).toBeTruthy();
  fireEvent.change(input, { target: { value: "" } });
  expect(onChange).toHaveBeenLastCalledWith(14, "Tray", "", undefined, 30);
});
