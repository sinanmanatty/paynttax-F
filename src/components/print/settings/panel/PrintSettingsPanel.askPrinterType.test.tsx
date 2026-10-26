import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const updateSetting = vi.fn();
const state = { settings: { printMode: "regular", askPrinterType: true } };
vi.mock("../../../../context/PrintSettingsContext", () => ({
  usePrintSettings: () => ({ settings: state.settings, updateSetting }),
}));
vi.mock("../regular/RegularPrintSettings", () => ({ default: () => null }));
vi.mock("../thermal/ThermalPrintSettings", () => ({ default: () => null }));
vi.mock("../dotMatrix/DotMatrixPrintSettings", () => ({ default: () => null }));

import PrintSettingsPanel from "./PrintSettingsPanel";

afterEach(() => {
  cleanup();
  updateSetting.mockReset();
  state.settings = { printMode: "regular", askPrinterType: true };
});

describe("Print Settings: Ask printer type toggle", () => {
  it("is on by default and turns off through the existing settings store", () => {
    render(<PrintSettingsPanel />);
    const toggle = screen.getAllByRole("switch")[0];
    expect(toggle.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(toggle);
    expect(updateSetting).toHaveBeenCalledWith("askPrinterType", false);
  });

  it("turns back on", () => {
    state.settings = { printMode: "regular", askPrinterType: false };
    render(<PrintSettingsPanel />);
    const toggle = screen.getAllByRole("switch")[0];
    expect(toggle.getAttribute("aria-checked")).toBe("false");
    fireEvent.click(toggle);
    expect(updateSetting).toHaveBeenCalledWith("askPrinterType", true);
  });
});
