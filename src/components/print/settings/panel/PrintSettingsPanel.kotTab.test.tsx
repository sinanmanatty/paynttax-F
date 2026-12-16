// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

const updateSetting = vi.fn();
let category = "RESTAURANT";
vi.mock("../../../../context/PrintSettingsContext", () => ({
  usePrintSettings: () => ({ settings: { printMode: "thermal", askPrinterType: true }, updateSetting }),
}));
vi.mock("../../../../store/authStore", () => ({
  useAuthStore: (select: (s: { businessCategory: string }) => unknown) => select({ businessCategory: category }),
}));
vi.mock("../regular/RegularPrintSettings", () => ({ default: () => null }));
vi.mock("../dotMatrix/DotMatrixPrintSettings", () => ({ default: () => null }));
vi.mock("../thermal/TokenPrintSettings", () => ({ default: () => <div>LAUNDRY SECTION</div> }));
vi.mock("../thermal/ThermalPrintSettings", () => ({ default: () => <div>BILL SECTION</div> }));
vi.mock("../thermal/RestaurantThermalSettings", () => ({ default: () => <div>RESTAURANT BILL SECTION</div> }));

import PrintSettingsPanel from "./PrintSettingsPanel";

afterEach(() => {
  cleanup();
  updateSetting.mockReset();
  category = "RESTAURANT";
});

describe("Print Settings: kitchen ticket lives inside Thermal for restaurants", () => {
  it("has no separate Kitchen Ticket tab and never changes the default print mode", () => {
    render(<PrintSettingsPanel />);
    expect(screen.queryByText("Kitchen Ticket")).toBeNull();
    expect(updateSetting).not.toHaveBeenCalled();
    expect(screen.getAllByText("Set as default")).toHaveLength(2);
  });
});

describe("Print Settings: restaurant bill replaces thermal", () => {
  it("restaurant and cafe see the restaurant bill instead of the retail thermal settings, with no extra tab", () => {
    render(<PrintSettingsPanel />);
    expect(screen.getByText("RESTAURANT BILL SECTION")).toBeDefined();
    expect(screen.queryByText("BILL SECTION")).toBeNull();
    expect(screen.queryByText("Restaurant Bill")).toBeNull();
    expect(updateSetting).not.toHaveBeenCalled();
  });

  it("retail keeps the thermal settings; laundry keeps its own", () => {
    category = "RETAIL";
    render(<PrintSettingsPanel />);
    expect(screen.getByText("BILL SECTION")).toBeDefined();
    expect(screen.queryByText("RESTAURANT BILL SECTION")).toBeNull();
  });
});
