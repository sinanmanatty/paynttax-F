// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const state = vi.hoisted(() => ({ settings: {} as Record<string, unknown>, updateSetting: vi.fn(), ready: true }));
vi.mock("../../../context/PrintSettingsContext", () => ({
  usePrintSettings: () => ({ settings: state.settings, updateSetting: state.updateSetting, settingsReady: state.ready }),
}));
vi.mock("../../../utils/printHtml", () => ({ printHtmlDocument: vi.fn() }));

import RestaurantDesignerPage from "./RestaurantDesignerPage";

const own = { id: "r1", name: "Mine", blocks: [{ id: "b1", type: "items", visible: true }, { id: "b2", type: "grand_total", visible: true }] };

const mount = (url: string, settings: Record<string, unknown> = {}) => {
  state.settings = { thermalReceiptWidth: "80mm", thermalFontSize: "normal", ...settings };
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes><Route path="/settings/print/restaurant-designer" element={<RestaurantDesignerPage />} /></Routes>
    </MemoryRouter>,
  );
};

afterEach(() => { cleanup(); state.updateSetting.mockReset(); state.ready = true; });

describe("RestaurantDesignerPage", () => {
  it("starts a new layout from a preset and saves it as the one in use", () => {
    mount("/settings/print/restaurant-designer?from=counter");
    expect((screen.getByLabelText("Layout name") as HTMLInputElement).value).toBe("My bill (Counter bill)");
    fireEvent.click(screen.getByRole("button", { name: /Save & use/ }));
    const call = state.updateSetting.mock.calls.find((c) => c[0] === "restaurantBillTemplates");
    expect(call?.[1]).toHaveLength(1);
    expect(call?.[1][0].name).toBe("My bill (Counter bill)");
    expect(state.updateSetting).toHaveBeenCalledWith("restaurantBillLayout", "custom");
    expect(state.updateSetting).toHaveBeenCalledWith("restaurantBillTemplateId", call?.[1][0].id);
  });

  it("edits a saved layout in place and Save alone does not change what prints", () => {
    mount("/settings/print/restaurant-designer?id=r1", { restaurantBillTemplates: [own], restaurantBillLayout: "custom", restaurantBillTemplateId: "r1" });
    expect(screen.getByText("Publish")).toBeDefined();
    fireEvent.change(screen.getByLabelText("Layout name"), { target: { value: "Renamed" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    const call = state.updateSetting.mock.calls.find((c) => c[0] === "restaurantBillTemplates");
    expect(call?.[1].map((t: { name: string }) => t.name)).toEqual(["Renamed"]);
    expect(state.updateSetting).not.toHaveBeenCalledWith("restaurantBillLayout", "custom");
  });

  it("warns when the item table is hidden", () => {
    mount("/settings/print/restaurant-designer?id=r1", { restaurantBillTemplates: [{ ...own, blocks: [{ id: "b1", type: "items", visible: false }, { id: "b2", type: "grand_total", visible: true }] }] });
    expect(screen.getByRole("alert").textContent).toContain("item table is hidden");
  });

  it("refuses to save a layout with nothing shown", () => {
    mount("/settings/print/restaurant-designer?id=r1", { restaurantBillTemplates: [{ ...own, blocks: [{ id: "b1", type: "items", visible: false }] }] });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(state.updateSetting).not.toHaveBeenCalledWith("restaurantBillTemplates", expect.anything());
    expect(screen.getByRole("status").textContent).toContain("Show at least one part");
  });

  it("shows a loading note until the print settings are ready", () => {
    state.ready = false;
    mount("/settings/print/restaurant-designer");
    expect(screen.getByText(/Loading print settings/)).toBeDefined();
  });
});
