// @page / isolation CSS emitted by PrintPopupForm per print flow.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";

const state = vi.hoisted(() => ({
  printType: "purchase" as string,
  printData: {} as Record<string, unknown>,
  settings: {} as Record<string, unknown>,
}));

vi.mock("../../../context/PrintModalContext", () => ({
  usePrintModal: () => ({
    isOpen: true,
    printType: state.printType,
    printData: state.printData,
    closePrintForm: vi.fn(),
  }),
}));
vi.mock("../../../context/PrintSettingsContext", () => ({
  usePrintSettings: () => ({ settings: state.settings, saveStatus: "loading" }),
}));
vi.mock("../renderer/PrintRenderer", () => ({ default: () => null }));

import PrintPopupForm from "./PrintPopupForm";

const css = () => document.querySelector("#print-area style")?.textContent || "";
const pageRule = () => (css().match(/size:\s*([^;]+);/) || [])[1];
const ISOLATION = "#root > *:not(#print-area)";

beforeEach(() => {
  state.printType = "purchase";
  state.printData = {};
  state.settings = { printMode: "regular", paperSize: "A4", thermalReceiptWidth: "80mm" };
});
afterEach(cleanup);

describe("PrintPopupForm @page", () => {
  it("regular flow honors A4 / A5 / Letter, portrait", () => {
    for (const [paper, expected] of [
      ["A4", "A4 portrait"],
      ["A5", "A5 portrait"],
      ["Letter", "letter portrait"],
    ]) {
      state.settings = { ...state.settings, paperSize: paper };
      render(<PrintPopupForm />);
      expect(pageRule()).toBe(expected);
      cleanup();
    }
  });

  it("regular flow falls back to A4 portrait for missing/invalid paperSize", () => {
    for (const paper of [undefined, "80mm", "junk"]) {
      state.settings = { ...state.settings, paperSize: paper };
      render(<PrintPopupForm />);
      expect(pageRule()).toBe("A4 portrait");
      cleanup();
    }
  });

  it("regular flow isolates the print area", () => {
    render(<PrintPopupForm />);
    expect(css()).toContain(ISOLATION);
  });

  it("thermal page rule unchanged and not isolated", () => {
    state.settings = { ...state.settings, printMode: "thermal", paperSize: "Letter" };
    render(<PrintPopupForm />);
    expect(pageRule()).toBe("80mm auto");
    expect(css()).not.toContain(ISOLATION);
  });

  it("dot-matrix page rule unchanged and not isolated", () => {
    state.settings = { ...state.settings, printMode: "dot_matrix", paperSize: "A5" };
    render(<PrintPopupForm />);
    expect(pageRule()).toBe("24.2cm 28cm");
    expect(css()).not.toContain(ISOLATION);
  });

  it("snapshot _printMode overrides settings (thermal snapshot ignores paperSize)", () => {
    state.printData = { _printMode: "thermal" };
    state.settings = { ...state.settings, paperSize: "A5" };
    render(<PrintPopupForm />);
    expect(pageRule()).toBe("80mm auto");
  });

  it("non-document prints keep A4 portrait and no isolation", () => {
    state.printType = "sales_report";
    state.settings = { ...state.settings, paperSize: "Letter" };
    render(<PrintPopupForm />);
    expect(pageRule()).toBe("A4 portrait");
    expect(css()).not.toContain(ISOLATION);
  });
});
