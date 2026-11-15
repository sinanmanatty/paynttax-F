// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

vi.mock("../../common/useUnits", () => ({ useUnits: () => ({ units: [
  { id: 12, name: "Kilogram" }, { id: 13, name: "Bag" },
] }) }));
vi.mock("../../../services/creations/productUomService", () => ({
  getProductUnits: () => Promise.resolve({ data: { base_unit_id: 12, data: [
    { unit_id: 13, is_active: true, sales_enabled: true,
      variable_package_size: true, sales_price: "2500" },
  ] } }),
}));

import PosSalesUnitSelector from "./PosSalesUnitSelector";

afterEach(cleanup);

it("offers mapped Bag, requires its content, and suggests its sales rate", async () => {
  const onChange = vi.fn();
  render(<PosSalesUnitSelector productId={3} selectedId={12} qty={2} content="" onChange={onChange} />);
  await waitFor(() => expect(screen.getByLabelText("POS sales unit").value).toBe("12"));
  fireEvent.change(screen.getByLabelText("POS sales unit"), { target: { value: "13" } });
  expect(onChange).toHaveBeenCalledWith(13, "Bag", "", 2500, undefined);
});

it("asks for actual content and previews base quantity", async () => {
  const onChange = vi.fn();
  render(<PosSalesUnitSelector productId={3} selectedId={13} qty={2} content="50" onChange={onChange} />);
  await waitFor(() => expect(screen.getByLabelText("POS package content").value).toBe("50"));
  expect(screen.getByText("Approx. base qty 100")).toBeTruthy();
  fireEvent.change(screen.getByLabelText("POS package content"), { target: { value: "100" } });
  expect(onChange).toHaveBeenCalledWith(13, "Bag", "100", undefined, 100);
});
