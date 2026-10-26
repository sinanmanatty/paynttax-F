// Task 1: the saved default print mode / "ask printer type" setting must
// control whether report-row print buttons show the chooser.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

type Mock = {
  settings: { printMode: string; askPrinterType: boolean };
  saveStatus: string;
};
const state: Mock = {
  settings: { printMode: "regular", askPrinterType: true },
  saveStatus: "idle",
};
vi.mock("../../context/PrintSettingsContext", () => ({
  usePrintSettings: () => state,
}));

import PrinterTypeDialog from "./PrinterTypeDialog";

afterEach(() => {
  cleanup();
  state.settings = { printMode: "regular", askPrinterType: true };
  state.saveStatus = "idle";
});

describe("PrinterTypeDialog", () => {
  it("asks (A4 / Thermal / Dot Matrix) when askPrinterType is on and returns the manual choice", () => {
    const onSelect = vi.fn();
    render(<PrinterTypeDialog open onClose={() => {}} onSelect={onSelect} />);
    expect(onSelect).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Thermal Print"));
    expect(onSelect).toHaveBeenCalledWith("thermal");
    fireEvent.click(screen.getByText("Dot Matrix Print"));
    expect(onSelect).toHaveBeenLastCalledWith("dot_matrix");
  });

  it("marks the saved default mode in the chooser", () => {
    state.settings = { printMode: "thermal", askPrinterType: true };
    render(<PrinterTypeDialog open onClose={() => {}} onSelect={() => {}} />);
    expect(screen.getAllByText("Default")).toHaveLength(1);
    expect(screen.getByText("Thermal Print").parentElement?.textContent).toContain("Default");
  });

  it.each(["regular", "thermal", "dot_matrix"])(
    "prints directly with saved default %s when askPrinterType is off",
    (mode) => {
      state.settings = { printMode: mode, askPrinterType: false };
      const onSelect = vi.fn();
      const { container } = render(
        <PrinterTypeDialog open onClose={() => {}} onSelect={onSelect} />,
      );
      expect(onSelect).toHaveBeenCalledTimes(1);
      expect(onSelect).toHaveBeenCalledWith(mode);
      expect(container.textContent).toBe("");
    },
  );

  it("waits for settings to load before auto-printing, and fires once", () => {
    state.settings = { printMode: "thermal", askPrinterType: false };
    state.saveStatus = "loading";
    const onSelect = vi.fn();
    const { rerender } = render(
      <PrinterTypeDialog open onClose={() => {}} onSelect={onSelect} />,
    );
    expect(onSelect).not.toHaveBeenCalled();
    state.saveStatus = "idle";
    rerender(<PrinterTypeDialog open onClose={() => {}} onSelect={onSelect} />);
    rerender(<PrinterTypeDialog open onClose={() => {}} onSelect={onSelect} />);
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it("does nothing while closed", () => {
    state.settings = { printMode: "thermal", askPrinterType: false };
    const onSelect = vi.fn();
    render(<PrinterTypeDialog open={false} onClose={() => {}} onSelect={onSelect} />);
    expect(onSelect).not.toHaveBeenCalled();
  });
});
