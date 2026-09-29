// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

vi.mock("../../services/creations/supplierService", () => ({
  getAllSuppliers: () => Promise.resolve({ data: { data: [] } }),
  createSupplier: vi.fn(),
}));
vi.mock("../../components/common/RightDrawer", () => ({ default: () => null }));
vi.mock("../../components/creation/CustomerForm", () => ({ default: () => null }));

import SupplierSearchInput from "./SupplierSearchInput";

afterEach(cleanup);

const openDropdown = async (hide?: boolean) => {
  render(<SupplierSearchInput onChange={() => {}} hideCashOption={hide} />);
  const input = screen.getByRole("textbox");
  fireEvent.focus(input);
  fireEvent.click(input);
  await waitFor(() => expect(document.getElementById("supplier-search-portal")).toBeTruthy());
};

describe("SupplierSearchInput Cash Purchase option", () => {
  it("shows Cash Purchase by default (Purchase / Purchase Order unchanged)", async () => {
    await openDropdown();
    expect(screen.getByText("Cash Purchase")).toBeTruthy();
  });

  it("hides Cash Purchase when hideCashOption is set (Purchase Return)", async () => {
    await openDropdown(true);
    expect(screen.queryByText("Cash Purchase")).toBeNull();
  });
});
