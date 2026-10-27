// Width advisory + document-field catalogue in the existing designer.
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

const KEY = "dotMatrixDesignerTemplate";
const saved = {
  pageSettings: { name: "T", paperWidth: 24.2, paperHeight: 28, fontPt: 11, offsetX: 0, offsetY: 0, backgroundColor: "#ffffff" },
  designerFields: [
    { id: "date", label: "DATE", x: 62, y: 33, width: 52, align: "center" },
    { id: "customer", label: "CUSTOMER NAME", x: 24, y: 28, width: 130, align: "center" },
  ],
  templateOptions: {},
};
// Select through the left-hand field list ("Date", "Customer Name").
const fieldBtn = (c: HTMLElement, label: string) =>
  Array.from(c.querySelectorAll<HTMLElement>("button")).find(
    (b) => b.textContent?.startsWith(label) && b.textContent.toLowerCase().includes(label.toLowerCase()) && !b.style.left,
  )!;
const storedWidth = (id: string) =>
  JSON.parse(localStorage.getItem(KEY) || "{}").designerFields.find((f: any) => f.id === id).width;

beforeEach(() => localStorage.setItem(KEY, JSON.stringify(saved)));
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

describe("designer width advisory", () => {
  it("warns on a narrow date, leaves width untouched and Save enabled", () => {
    const { container } = setup();
    fireEvent.click(fieldBtn(container, "Date"));
    expect(screen.getByTestId("width-advisory").textContent).toMatch(/Field may clip/);
    expect(storedWidth("date")).toBe(52);
    const save = screen.getByRole("button", { name: /save/i }) as HTMLButtonElement;
    expect(save.disabled).toBe(false);
  });

  it("clears once the user widens the field; free-text fields never warn", () => {
    const { container } = setup();
    fireEvent.click(fieldBtn(container, "Date"));
    fireEvent.change(screen.getByLabelText("Width (px)"), { target: { value: "100" } });
    expect(screen.queryByTestId("width-advisory")).toBeNull();
    fireEvent.click(fieldBtn(container, "Customer Name"));
    expect(screen.queryByTestId("width-advisory")).toBeNull();
  });

  it("advisory is unaffected by designer zoom", () => {
    const { container } = setup();
    fireEvent.click(fieldBtn(container, "Date"));
    fireEvent.click(screen.getByLabelText("Zoom out"));
    expect(screen.getByTestId("width-advisory")).toBeTruthy();
    expect(storedWidth("date")).toBe(52);
  });
});

describe("designer document-field catalogue", () => {
  it("adds an optional document field once without touching existing fields", () => {
    const { container } = setup();
    const select = screen.getByTitle(/optional document field/i);
    fireEvent.change(select, { target: { value: "tax-amount" } });
    fireEvent.change(select, { target: { value: "tax-amount" } });
    const stored = JSON.parse(localStorage.getItem(KEY) || "{}").designerFields;
    expect(stored.filter((f: any) => f.id === "tax-amount")).toHaveLength(1);
    expect(stored.find((f: any) => f.id === "date").width).toBe(52);
    expect(stored.find((f: any) => f.id === "customer").x).toBe(24);
    void container;
  });
});
