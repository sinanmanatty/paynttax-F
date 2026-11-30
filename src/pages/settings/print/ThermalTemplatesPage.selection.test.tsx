// The "Selected" mark must match what a print would use: a picked preset wins
// over the backend default custom template.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { ReactNode } from "react";

const saved = vi.hoisted(() => ({
  modeTemplates: {} as Record<string, string>,
  selectedTemplate: "custom:11" as string,
}));

vi.mock("../../../context/PrintSettingsContext", () => ({
  usePrintSettings: () => ({
    settings: {
      ...saved, thermalTemplate: "thermal_template_1", thermalReceiptWidth: "80mm", thermalFontSize: "normal",
      thermalShowQty: true, thermalShowRate: true, thermalShowTax: true, thermalFooterText: "", thermalHeaderText: "",
    },
    updateSetting: vi.fn(),
  }),
}));
vi.mock("../../../components/layout/Layout", () => ({
  default: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock("../../../services/printSettingsService", () => {
  const template = (id: number, template_name: string, is_default: boolean) => ({
    id, template_name, is_default, settings: { name: template_name, widthCm: 8, heightCm: 20, elements: [] },
  });
  return {
    getPrintTemplates: async () => ({
      data: { data: [template(12, "Shop default", true), template(13, "Shop second", false)] },
    }),
    getPrintSettings: async () => ({
      data: { data: {
        selected_template: saved.selectedTemplate,
        regular_settings: { global_settings: { modeTemplates: saved.modeTemplates } },
      } },
    }),
    savePrintSettings: vi.fn(async () => ({})),
    setDefaultPrintTemplate: vi.fn(async () => ({})),
  };
});

import ThermalTemplatesPage from "./ThermalTemplatesPage";

afterEach(cleanup);

async function selectedCards(modeTemplates: Record<string, string>, selectedTemplate = "custom:11") {
  saved.modeTemplates = modeTemplates;
  saved.selectedTemplate = selectedTemplate;
  render(<MemoryRouter><ThermalTemplatesPage /></MemoryRouter>);
  await screen.findByRole("heading", { name: "Shop default" });
  await new Promise((resolve) => setTimeout(resolve, 20));
  const names = ["Shop default", "Shop second", "Retail Pro", "Column Pro"];
  let result: string[] = [];
  await waitFor(() => {
    result = names.filter((name) =>
      screen.getByRole("heading", { name }).parentElement?.textContent?.includes("Selected"));
  });
  return result;
}

describe("thermal template selection", () => {
  it("marks a picked preset, not the default custom template", async () => {
    expect(await selectedCards({ thermal: "thermal_template_1" })).toEqual(["Retail Pro"]);
  });

  it("marks a preset picked in the older shared setting", async () => {
    expect(await selectedCards({}, "thermal_template_2")).toEqual(["Column Pro"]);
  });

  it("marks the default custom template when nothing is picked", async () => {
    expect(await selectedCards({})).toEqual(["Shop default"]);
  });

  it("marks a picked custom template", async () => {
    expect(await selectedCards({ thermal: "custom:thermal:13" })).toEqual(["Shop second"]);
  });
});
