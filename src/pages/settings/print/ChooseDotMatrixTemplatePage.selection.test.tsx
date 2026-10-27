// TM1 browser findings: one shared selection, document defaults shown as
// their own scope, and nothing written just by viewing the chooser.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { ReactNode } from "react";

let current: Record<string, unknown> = {};
const updateSetting = vi.fn();
vi.mock("../../../context/PrintSettingsContext", () => ({
  usePrintSettings: () => ({ settings: current, updateSetting, saveStatus: "idle" }),
}));
vi.mock("../../../components/layout/Layout", () => ({
  default: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock("../../../services/printSettingsService", () => ({
  getPrintTemplates: vi.fn(),
  savePrintSettings: vi.fn(() => Promise.resolve({ data: {} })),
  setDefaultPrintTemplate: vi.fn(() => Promise.resolve({ data: {} })),
}));

import {
  getPrintTemplates,
  savePrintSettings,
  setDefaultPrintTemplate,
} from "../../../services/printSettingsService";
import ChooseDotMatrixTemplatePage from "./ChooseDotMatrixTemplatePage";

const mList = getPrintTemplates as unknown as ReturnType<typeof vi.fn>;
const t14 = {
  id: 14, admin_id: 1, template_name: "Complete Invoice Tem", print_type: "sales_invoice",
  print_mode: "dot_matrix", selected_template: null, settings: {}, is_default: true, is_active: true,
};
const t15 = { ...t14, id: 15, template_name: "Other", is_default: false };

const mount = async (settings: Record<string, unknown>) => {
  current = { modeTemplates: {}, selectedTemplate: null, ...settings };
  render(<MemoryRouter><ChooseDotMatrixTemplatePage /></MemoryRouter>);
  await waitFor(() => expect(screen.getByText("Complete Invoice Tem")).toBeTruthy());
};
const pressedPresets = () =>
  ["dot_matrix_1", "dot_matrix_2", "dot_matrix_3"].filter(
    (id) => screen.getByTestId(`preset-${id}`).getAttribute("aria-pressed") === "true",
  );

beforeEach(() => {
  localStorage.clear();
  updateSetting.mockClear();
  (savePrintSettings as ReturnType<typeof vi.fn>).mockClear();
  (setDefaultPrintTemplate as ReturnType<typeof vi.fn>).mockClear();
  mList.mockResolvedValue({ data: { data: [t14, t15] } });
});
afterEach(cleanup);

describe("dot-matrix chooser selection display", () => {
  it("a sales-invoice default is shown as document-specific, not as the shared selection", async () => {
    // Browser finding: no shared pick saved, #14 is_default for sales_invoice.
    localStorage.setItem("dotMatrixTemplate", "dot_matrix_1");
    await mount({ selectedTemplate: "custom:7" });
    expect(screen.queryByTestId("shared-badge-14")).toBeNull();
    expect(screen.getByTestId("default-badge-14").textContent).toBe("Default for Sales Invoice only");
    expect(pressedPresets()).toEqual([]);
    expect(screen.getByTestId("dot-matrix-shared-summary").textContent).toContain("No shared dot-matrix template");
  });

  it("an explicit shared custom pick marks exactly one card", async () => {
    await mount({ modeTemplates: { dot_matrix: "custom:dot_matrix:15" } });
    expect(screen.getByTestId("shared-badge-15")).toBeTruthy();
    expect(screen.queryByTestId("shared-badge-14")).toBeNull();
    expect(pressedPresets()).toEqual([]);
    // #14's sales_invoice default is masked by the shared pick: no claim.
    expect(screen.queryByTestId("default-badge-14")).toBeNull();
    expect(screen.getByTestId("dot-matrix-shared-summary").textContent).toContain("shared");
  });

  it("a shared preset pick marks only that preset", async () => {
    await mount({ modeTemplates: { dot_matrix: "dot_matrix_2" } });
    expect(pressedPresets()).toEqual(["dot_matrix_2"]);
    expect(screen.queryByTestId("shared-badge-14")).toBeNull();
    expect(screen.queryByTestId("shared-badge-15")).toBeNull();
  });

  it("legacy shared-column dot-matrix pick is still recognised", async () => {
    await mount({ selectedTemplate: "custom:dot_matrix:14" });
    expect(screen.getByTestId("shared-badge-14")).toBeTruthy();
    expect(pressedPresets()).toEqual([]);
  });

  it("a document-specific (non-shared type) default keeps its badge beside a shared pick", async () => {
    mList.mockResolvedValue({ data: { data: [t14, { ...t15, print_type: "purchase_invoice", is_default: true }] } });
    await mount({ modeTemplates: { dot_matrix: "custom:dot_matrix:14" } });
    expect(screen.getByTestId("default-badge-15").textContent).toBe("Default for Purchase Invoice only");
  });

  it("viewing writes nothing", async () => {
    await mount({});
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(updateSetting).not.toHaveBeenCalled();
    expect(savePrintSettings).not.toHaveBeenCalled();
    expect(setDefaultPrintTemplate).not.toHaveBeenCalled();
  });

  it("clicking a preset still saves only the dot-matrix slot", async () => {
    await mount({ modeTemplates: { thermal: "custom:thermal:3" } });
    fireEvent.click(screen.getByTestId("preset-dot_matrix_3"));
    expect(updateSetting).toHaveBeenCalledWith("modeTemplates", { thermal: "custom:thermal:3", dot_matrix: "dot_matrix_3" });
  });
});
