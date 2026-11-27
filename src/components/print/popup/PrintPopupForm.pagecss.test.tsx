// @page / isolation CSS emitted by PrintPopupForm per print flow.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useEffect } from "react";
import { cleanup, render } from "@testing-library/react";

const state = vi.hoisted(() => ({
  printType: "purchase" as string,
  printData: {} as Record<string, unknown>,
  settings: {} as Record<string, unknown>,
  dotPage: null as Record<string, unknown> | null,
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
vi.mock("../renderer/PrintRenderer", () => ({
  // Stands in for the template load: reports the saved dot-matrix page settings.
  default: ({ onDotMatrixPage }: { onDotMatrixPage?: (p: Record<string, unknown> | null) => void }) => {
    useEffect(() => {
      onDotMatrixPage?.(state.dotPage);
    }, [onDotMatrixPage]);
    return null;
  },
}));

import PrintPopupForm from "./PrintPopupForm";

const css = () => document.querySelector("#print-area style")?.textContent || "";
const pageRule = () => (css().match(/size:\s*([^;]+);/) || [])[1];
const ISOLATION = "#root > *:not(#print-area)";
const MIN_WIDTH_RESET = /html,\s*body\s*\{\s*min-width:\s*0\s*!important/;

beforeEach(() => {
  state.printType = "purchase";
  state.printData = {};
  state.dotPage = null;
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

  it("thermal document: valid page rule (printer paper decides), isolated, receipt fits the paper", () => {
    state.settings = { ...state.settings, printMode: "thermal", paperSize: "Letter" };
    render(<PrintPopupForm />);
    expect(pageRule()).toBe("auto");
    expect(css()).toMatch(/margin:\s*0;/);
    expect(css()).toContain(ISOLATION);
    expect(css()).toContain('[data-thermal-receipt="sheet"]');
    expect(css()).toMatch(/max-width:\s*100%\s*!important/);
    expect(css()).toMatch(/min-height:\s*0\s*!important/);
    // No shrink-to-fit on a page narrower than 320 px (XP-76C: 240 px).
    expect(css()).toMatch(MIN_WIDTH_RESET);
    expect(css()).toContain("body > *:not(#root)");
  });

  it("thermal page-width fix applies to non-document thermal prints too, without receipt rules", () => {
    state.printType = "sales_report";
    state.settings = { ...state.settings, printMode: "thermal" };
    render(<PrintPopupForm />);
    expect(css()).toMatch(MIN_WIDTH_RESET);
    expect(css()).not.toContain("body > *:not(#root)");
  });

  it("A4 and dot-matrix prints keep the html/body minimum width", () => {
    render(<PrintPopupForm />);
    expect(css()).not.toMatch(MIN_WIDTH_RESET);
    cleanup();
    state.settings = { ...state.settings, printMode: "dot_matrix" };
    render(<PrintPopupForm />);
    expect(css()).not.toMatch(MIN_WIDTH_RESET);
  });

  it("thermal never emits the invalid '<length> auto' page size", () => {
    // `size: 80mm auto` is rejected by browsers, which then print on Letter/A4.
    for (const width of ["80mm", "58mm"]) {
      state.settings = { ...state.settings, printMode: "thermal", thermalReceiptWidth: width };
      render(<PrintPopupForm />);
      expect(pageRule()).toBe("auto");
      expect(css()).not.toMatch(/size:\s*\d+(\.\d+)?mm\s+auto/);
      cleanup();
    }
  });

  it("thermal non-document print keeps page auto, no isolation, no receipt rules", () => {
    state.printType = "sales_report";
    state.settings = { ...state.settings, printMode: "thermal" };
    render(<PrintPopupForm />);
    expect(pageRule()).toBe("auto");
    expect(css()).not.toContain(ISOLATION);
    expect(css()).not.toContain("data-thermal-receipt");
  });

  it("A4 and dot-matrix documents carry no thermal receipt rules", () => {
    render(<PrintPopupForm />);
    expect(css()).not.toContain("data-thermal-receipt");
    cleanup();
    state.settings = { ...state.settings, printMode: "dot_matrix" };
    render(<PrintPopupForm />);
    expect(css()).not.toContain("data-thermal-receipt");
  });

  it("dot-matrix page rule unchanged by paperSize", () => {
    state.settings = { ...state.settings, printMode: "dot_matrix", paperSize: "A5" };
    render(<PrintPopupForm />);
    expect(pageRule()).toBe("24.2cm 28cm");
  });

  it("snapshot _printMode overrides settings (thermal snapshot ignores paperSize)", () => {
    state.printData = { _printMode: "thermal" };
    state.settings = { ...state.settings, paperSize: "A5" };
    render(<PrintPopupForm />);
    expect(pageRule()).toBe("auto");
  });

  it("non-document prints keep A4 portrait and no isolation", () => {
    state.printType = "sales_report";
    state.settings = { ...state.settings, paperSize: "Letter" };
    render(<PrintPopupForm />);
    expect(pageRule()).toBe("A4 portrait");
    expect(css()).not.toContain(ISOLATION);
  });
});

describe("PrintPopupForm dot-matrix paper size", () => {
  beforeEach(() => {
    state.settings = { printMode: "dot_matrix", paperSize: "A4" };
  });

  it("no saved template: default 24.2cm x 28cm", () => {
    render(<PrintPopupForm />);
    expect(pageRule()).toBe("24.2cm 28cm");
  });

  it("uses the saved template's paperWidth / paperHeight", () => {
    state.dotPage = { paperWidth: 21, paperHeight: 29.7 };
    render(<PrintPopupForm />);
    expect(pageRule()).toBe("21cm 29.7cm");
  });

  it("invalid or missing dimensions fall back per dimension", () => {
    for (const [page, expected] of [
      [{ paperWidth: 0, paperHeight: 0 }, "24.2cm 28cm"],
      [{ paperWidth: -3, paperHeight: "abc" }, "24.2cm 28cm"],
      [{ paperWidth: 500, paperHeight: 30 }, "24.2cm 30cm"],
      [{ paperHeight: 12 }, "24.2cm 12cm"],
      [{}, "24.2cm 28cm"],
    ] as const) {
      state.dotPage = page as Record<string, unknown>;
      render(<PrintPopupForm />);
      expect(pageRule()).toBe(expected);
      cleanup();
    }
  });

  it("dot-matrix documents reuse the shared app-shell isolation; paper and margin unchanged", () => {
    state.dotPage = { paperWidth: 21, paperHeight: 29.7 };
    render(<PrintPopupForm />);
    expect(css()).toContain(ISOLATION);
    expect(pageRule()).toBe("21cm 29.7cm");
    expect(css()).toMatch(/margin:\s*0;/);
    // only the one shared rule: no second isolation implementation
    expect(css().split(ISOLATION).length - 1).toBe(1);
    cleanup();
    // non-document dot-matrix output stays un-isolated
    state.printType = "sales_report";
    render(<PrintPopupForm />);
    expect(css()).not.toContain(ISOLATION);
  });

  it("a saved dot-matrix page never leaks into thermal or A4 printing", () => {
    state.dotPage = { paperWidth: 21, paperHeight: 29.7 };
    state.settings = { printMode: "thermal", thermalReceiptWidth: "80mm" };
    render(<PrintPopupForm />);
    expect(pageRule()).toBe("auto");
    cleanup();
    state.settings = { printMode: "regular", paperSize: "A4" };
    render(<PrintPopupForm />);
    expect(pageRule()).toBe("A4 portrait");
  });
});
