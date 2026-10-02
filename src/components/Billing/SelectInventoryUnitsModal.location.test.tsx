// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";

const { getAvailableInventoryUnits, getInventoryUnit } = vi.hoisted(() => ({
  getAvailableInventoryUnits: vi.fn(),
  getInventoryUnit: vi.fn(),
}));

vi.mock("../../services/inventory/inventoryUnitService", () => ({
  getAvailableInventoryUnits,
  getSoldInventoryUnitsForReturn: vi.fn(),
  getInventoryUnit,
}));
vi.mock("react-hot-toast", () => ({ default: { error: vi.fn() } }));

import SelectInventoryUnitsModal from "./SelectInventoryUnitsModal";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("Sales Invoice exact-unit location filter", () => {
  it("requests selected location and excludes stale NULL-location selections", async () => {
    getAvailableInventoryUnits.mockResolvedValue({
      data: { data: [{ id: 1, serial_number: "RIGHT-LOCATION", status: "AVAILABLE", location_id: 7 }] },
    });
    getInventoryUnit.mockResolvedValue({
      data: { data: { id: 2, serial_number: "NULL-LOCATION", status: "AVAILABLE", location_id: null } },
    });

    render(
      <SelectInventoryUnitsModal
        open
        onClose={() => undefined}
        productId={11}
        productName="Serial product"
        trackingMode="serial"
        existingUnitIds={[2]}
        locationId={7}
        requireLocationMatch
        onSave={() => undefined}
      />,
    );

    await waitFor(() =>
      expect(getAvailableInventoryUnits).toHaveBeenCalledWith({ product_id: 11, location_id: 7 }),
    );
    expect(await screen.findByText(/RIGHT-LOCATION/)).toBeTruthy();
    expect(screen.queryByText(/NULL-LOCATION/)).toBeNull();
    expect(screen.getByRole("button", { name: "Select" }).hasAttribute("disabled")).toBe(true);
  });
});
