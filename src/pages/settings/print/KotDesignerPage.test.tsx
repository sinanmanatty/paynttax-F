// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const state = vi.hoisted(() => ({ settings: {} as Record<string, unknown>, updateSetting: vi.fn(), ready: true }));
vi.mock("../../../context/PrintSettingsContext", () => ({
  usePrintSettings: () => ({ settings: state.settings, updateSetting: state.updateSetting, settingsReady: state.ready }),
}));
vi.mock("../../../utils/printHtml", () => ({ printHtmlDocument: vi.fn() }));

import KotDesignerPage from "./KotDesignerPage";

const own = { id: "r1", name: "Mine", blocks: [{ id: "b1", type: "items", visible: true }, { id: "b2", type: "kot_no", visible: true }] };

const mount = (url: string, settings: Record<string, unknown> = {}) => {
  state.settings = { ...settings };
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes><Route path="/settings/print/kot-designer" element={<KotDesignerPage />} /></Routes>
    </MemoryRouter>,
  );
};

afterEach(() => { cleanup(); state.updateSetting.mockReset(); state.ready = true; });

describe("KotDesignerPage", () => {
  it("starts a new layout from a preset and saves it as the one in use", () => {
    mount("/settings/print/kot-designer?from=compact");
    expect((screen.getByLabelText("Layout name") as HTMLInputElement).value).toBe("My ticket (Compact ticket)");
    fireEvent.click(screen.getByRole("button", { name: /Save & use/ }));
    const call = state.updateSetting.mock.calls.find((c) => c[0] === "kotTemplates");
    expect(call?.[1]).toHaveLength(1);
    expect(call?.[1][0].name).toBe("My ticket (Compact ticket)");
    expect(state.updateSetting).toHaveBeenCalledWith("kotLayout", "custom");
    expect(state.updateSetting).toHaveBeenCalledWith("kotTemplateId", call?.[1][0].id);
  });

  it("edits a saved layout in place and Save alone does not change what prints", () => {
    mount("/settings/print/kot-designer?id=r1", { kotTemplates: [own], kotLayout: "custom", kotTemplateId: "r1" });
    expect(screen.getByText("Publish")).toBeDefined();
    fireEvent.change(screen.getByLabelText("Layout name"), { target: { value: "Renamed" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    const call = state.updateSetting.mock.calls.find((c) => c[0] === "kotTemplates");
    expect(call?.[1].map((t: { name: string }) => t.name)).toEqual(["Renamed"]);
    expect(state.updateSetting).not.toHaveBeenCalledWith("kotLayout", "custom");
  });

  it("warns when the items are hidden", () => {
    mount("/settings/print/kot-designer?id=r1", { kotTemplates: [{ ...own, blocks: [{ id: "b1", type: "items", visible: false }, { id: "b2", type: "kot_no", visible: true }] }] });
    expect(screen.getByRole("alert").textContent).toContain("items are hidden");
  });

  it("refuses to save a layout with nothing shown", () => {
    mount("/settings/print/kot-designer?id=r1", { kotTemplates: [{ ...own, blocks: [{ id: "b1", type: "items", visible: false }] }] });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(state.updateSetting).not.toHaveBeenCalledWith("kotTemplates", expect.anything());
    expect(screen.getByRole("status").textContent).toContain("Show at least one part");
  });

  it("shows a loading note until the print settings are ready", () => {
    state.ready = false;
    mount("/settings/print/kot-designer");
    expect(screen.getByText(/Loading print settings/)).toBeDefined();
  });
});
