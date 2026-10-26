// Task 2: Settings "Current Template" shows the EFFECTIVE template, in the
// same naming the gallery uses (not the raw legacy invoiceTemplate id).
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const state: { settings: Record<string, unknown> } = { settings: {} };
vi.mock("../../../../context/PrintSettingsContext", () => ({
  usePrintSettings: () => ({ settings: state.settings }),
}));
const getPrintTemplates = vi.fn();
vi.mock("../../../../services/printSettingsService", () => ({
  getPrintTemplates: (...a: unknown[]) => getPrintTemplates(...a),
}));

import RegularPrintSettings from "./RegularPrintSettings";

afterEach(() => {
  cleanup();
  getPrintTemplates.mockReset();
});
const mount = () =>
  render(
    <MemoryRouter>
      <RegularPrintSettings />
    </MemoryRouter>,
  );

describe("RegularPrintSettings current template", () => {
  it("shows gallery name for an explicit Sales pick", () => {
    state.settings = { categoryTemplates: { Invoice: "compact" }, selectedTemplate: null, invoiceTemplate: "classic" };
    mount();
    expect(screen.getByText("Template 3 (Compact)")).toBeTruthy();
    expect(getPrintTemplates).not.toHaveBeenCalled();
  });

  it("category pick beats a stale legacy invoiceTemplate", () => {
    state.settings = { categoryTemplates: { Invoice: "modern" }, selectedTemplate: null, invoiceTemplate: "compact" };
    mount();
    expect(screen.getByText("Template 2 (Modern)")).toBeTruthy();
  });

  it("shows the backend default custom template when nothing is picked", async () => {
    state.settings = { categoryTemplates: {}, selectedTemplate: null, invoiceTemplate: "classic" };
    getPrintTemplates.mockResolvedValue({ data: { data: [{ id: 9, template_name: "Shop Layout", is_default: true }] } });
    mount();
    await waitFor(() => expect(screen.getByText("Custom: Shop Layout")).toBeTruthy());
  });

  it("falls back to Classic when nothing is picked and no default exists", async () => {
    state.settings = { categoryTemplates: {}, selectedTemplate: null, invoiceTemplate: "classic" };
    getPrintTemplates.mockResolvedValue({ data: { data: [] } });
    mount();
    await waitFor(() => expect(getPrintTemplates).toHaveBeenCalled());
    expect(screen.getByText("Template 1 (Classic)")).toBeTruthy();
  });
});
