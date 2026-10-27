// Designer zoom only changes how the layout is DRAWN: px widths and the print
// offset scale with the canvas like the percent positions do, and the stored
// measurements never change.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

vi.mock("../../../utils/printSampleData", () => ({ useSamplePrintDocument: () => ({ items: [] }) }));
vi.mock("../../../context/PrintSettingsContext", () => ({
  usePrintSettings: () => ({ settings: {}, updateSetting: vi.fn() }),
}));
vi.mock("../../../services/printSettingsService", () => ({
  createPrintTemplate: vi.fn(),
  getPrintTemplate: vi.fn(),
  savePrintSettings: vi.fn(),
  updatePrintTemplate: vi.fn(),
}));

import DotMatrixDesignerPage from "./DotMatrixDesignerPage";

const STORAGE_KEY = "dotMatrixDesignerTemplate";
const saved = {
  pageSettings: { name: "T", paperWidth: 24.2, paperHeight: 28, fontPt: 11, offsetX: 36, offsetY: 18, backgroundColor: "#ffffff" },
  designerFields: [
    { id: "customer", label: "CUSTOMER NAME", x: 24, y: 28, width: 130, align: "center" },
    { id: "description", label: "DESCRIPTION", x: 13, y: 49, width: 340 },
  ],
  templateOptions: {},
};

const canvas = (c: HTMLElement) =>
  Array.from(c.querySelectorAll<HTMLElement>("div")).find((d) => d.style.backgroundSize)!;
const fieldButton = (c: HTMLElement, label: string) =>
  Array.from(c.querySelectorAll<HTMLElement>("button")).find((b) => b.textContent?.startsWith(label))!;
const px = (v: string) => Number.parseFloat(v);

beforeEach(() => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
});
afterEach(() => {
  cleanup();
  localStorage.clear();
});

const setup = () =>
  render(
    <MemoryRouter>
      <DotMatrixDesignerPage />
    </MemoryRouter>,
  );

const zoomTo = (target: number) => {
  // default zoom 88; buttons step by 5 within 70..120
  const steps = Math.round((target - 88) / 5);
  for (let i = 0; i < Math.abs(steps); i++) {
    fireEvent.click(screen.getByLabelText(steps > 0 ? "Zoom in" : "Zoom out"));
  }
};

describe("Designer zoom consistency", () => {
  it("at the default 88% zoom the canvas, field widths and offset all use the 0.88 scale", () => {
    const { container } = setup();
    const scale = 0.88;
    expect(px(canvas(container).style.width)).toBeCloseTo(24.2 * 36 * scale, 3);
    expect(px(fieldButton(container, "CUSTOMER NAME").style.width)).toBeCloseTo(130 * scale, 3);
    expect(px(fieldButton(container, "DESCRIPTION").style.width)).toBeCloseTo(340 * scale, 3);
    expect(canvas(container).style.transform).toBe(`translate(${36 * scale}px, ${18 * scale}px)`);
  });

  it("keeps percent positions and scales px widths / offset at non-100% zooms", () => {
    // reachable from the default 88 in steps of 5
    for (const target of [73, 98, 118]) {
      const r = setup();
      zoomTo(target);
      const scale = target / 100;
      const cust = fieldButton(r.container, "CUSTOMER NAME");
      expect(cust.style.left).toBe("24%");
      expect(cust.style.top).toBe("28%");
      expect(px(cust.style.width)).toBeCloseTo(130 * scale, 3);
      expect(px(canvas(r.container).style.width)).toBeCloseTo(24.2 * 36 * scale, 3);
      expect(canvas(r.container).style.transform).toBe(`translate(${36 * scale}px, ${18 * scale}px)`);
      cleanup();
    }
  });

  it("100% zoom draws the stored values exactly (36 px = 1 cm)", () => {
    const r = setup();
    // 88 -> 100 is not a multiple of 5 step; 90 -> 100 via 120/100 check uses steps of 5 from 88.
    // Reach exactly 100 by stepping out to 70 then in 6 times (70 -> 100).
    zoomTo(70);
    for (let i = 0; i < 6; i++) fireEvent.click(screen.getByLabelText("Zoom in"));
    expect(canvas(r.container).style.width).toBe(`${24.2 * 36}px`);
    expect(fieldButton(r.container, "DESCRIPTION").style.width).toBe("340px");
    expect(canvas(r.container).style.transform).toBe("translate(36px, 18px)");
  });

  it("zooming never changes the stored layout measurements", () => {
    const r = setup();
    zoomTo(70);
    zoomTo(120);
    fireEvent.click(screen.getByLabelText("Zoom out"));
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    expect(stored.pageSettings.offsetX).toBe(36);
    expect(stored.pageSettings.offsetY).toBe(18);
    const byId = Object.fromEntries(stored.designerFields.map((f: any) => [f.id, f]));
    expect(byId.customer).toMatchObject({ x: 24, y: 28, width: 130 });
    expect(byId.description).toMatchObject({ x: 13, y: 49, width: 340 });
    void r;
  });

  it("offset inputs are labelled in designer pixels with an explanation, values unchanged", () => {
    const r = setup();
    fireEvent.click(fieldButton(r.container, "CUSTOMER NAME"));
    expect(r.container.textContent).not.toContain("(mm)");
    expect(r.container.textContent).toContain("Designer pixels, not millimetres");
    expect(r.container.textContent).toContain("36 px = 1 cm");
    const offsetInputs = Array.from(r.container.querySelectorAll<HTMLInputElement>("input[type=number]")).map((i) => i.value);
    expect(offsetInputs).toContain("36");
    expect(offsetInputs).toContain("18");
  });
});
