// The print-only receipt geometry and typography (utils/printPage.ts
// THERMAL_RECEIPT_PRINT_CSS) targets these data attributes; if they disappear
// the receipt silently goes back to overflowing narrow rolls, feeding a fixed
// blank length, and printing grey 6-9 px text.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";

const S = vi.hoisted(() => ({
  settings: {
    thermalReceiptWidth: "80mm",
    thermalFontSize: "normal",
    hideThermalHeader: false,
    hideThermalFooter: false,
    thermalHeaderText: "",
    thermalFooterText: "Thank you",
    // Text settings: the catch-all below would otherwise answer `true`.
    thermalLogo: "",
    thermalHeaderLines: "",
  } as Record<string, unknown>,
}));

vi.mock("../../../../context/PrintSettingsContext", () => ({
  usePrintSettings: () => ({
    settings: new Proxy(S.settings, {
      get: (t, k: string) => (k in t ? t[k] : true),
    }),
  }),
}));

import ThermalReceiptPreview from "./ThermalReceiptPreview";

afterEach(() => {
  cleanup();
  S.settings.thermalFontSize = "normal";
  S.settings.thermalReceiptWidth = "80mm";
});

const sale = (extra: Record<string, unknown> = {}) =>
  ({
    companyName: "Acme",
    companyAddress: "Doha",
    documentTitle: "Invoice",
    invoiceNo: "INV-1",
    invoiceDate: "26/11/2026",
    items: [{ name: "Water", qty: 2, price: 1.25, tax: 0, total: 2.5 }],
    subtotal: 2.5,
    taxAmount: 0,
    discount: 0,
    total: 2.5,
    ...extra,
  }) as never;

const part = (root: ParentNode, name: string) =>
  Array.from(root.querySelectorAll(`[data-thermal-part="${name}"]`));

describe("ThermalReceiptPreview print hooks", () => {
  it("marks the frame and the receipt sheet for print geometry", () => {
    const { container } = render(<ThermalReceiptPreview printData={sale()} />);
    const root = container.querySelector('[data-thermal-receipt="root"]');
    const sheet = container.querySelector('[data-thermal-receipt="sheet"]');
    expect(root).not.toBeNull();
    expect(sheet).not.toBeNull();
    expect(root?.contains(sheet as Node)).toBe(true);
    // Screen design unchanged: fixed preview width stays on the sheet.
    expect(sheet?.className).toContain("w-[280px]");
    expect(sheet?.textContent).toContain("INV-1");
  });

  it("marks every receipt part the print typography styles", () => {
    const { container } = render(<ThermalReceiptPreview printData={sale()} />);
    expect(part(container, "store")[0]?.textContent).toBe("Acme");
    expect(part(container, "company")[0]?.textContent).toBe("Doha");
    expect(part(container, "title")[0]?.textContent).toBe("Invoice");
    expect(part(container, "meta")[0]?.textContent).toContain("INV-1");
    expect(part(container, "rule")).toHaveLength(2);
    expect(part(container, "items")[0]?.tagName).toBe("TABLE");
    expect(part(container, "totals")).toHaveLength(1);
    expect(part(container, "grand-total")).toHaveLength(1);
    expect(part(container, "footer")).toHaveLength(1);
    // The LOGO box is a design placeholder: flagged so paper drops it.
    expect(part(container, "placeholder")[0]?.textContent).toContain("LOGO");
  });

  it("marks the final total row when the receipt shows a breakdown", () => {
    const { container } = render(
      <ThermalReceiptPreview printData={sale({ subtotal: 2.5, taxAmount: 0.13, total: 2.63 })} />,
    );
    const grand = part(container, "grand-total");
    expect(grand).toHaveLength(1);
    expect(grand[0]?.textContent).toContain("2.63");
    expect(part(container, "totals")[0]?.contains(grand[0] as Node)).toBe(true);
  });

  it("marks the 58mm two-line item table too", () => {
    S.settings.thermalReceiptWidth = "58mm";
    const { container } = render(<ThermalReceiptPreview printData={sale()} />);
    expect(part(container, "items")[0]?.tagName).toBe("TABLE");
  });

  it("carries the print font size from the thermalFontSize setting", () => {
    const size = () =>
      document.querySelector('[data-thermal-receipt="sheet"]')?.getAttribute("data-thermal-font-size");
    for (const [setting, expected] of [
      ["small", "small"],
      ["normal", "normal"],
      ["large", "large"],
      ["unknown", "normal"],
    ]) {
      S.settings.thermalFontSize = setting;
      render(<ThermalReceiptPreview printData={sale()} />);
      expect(size()).toBe(expected);
      cleanup();
    }
  });

  it("previews at the printed sizes, without a fixed minimum height", () => {
    const { container } = render(<ThermalReceiptPreview printData={sale()} />);
    expect(part(container, "store")[0]?.className).toContain("text-[18px]");
    expect(part(container, "title")[0]?.className).toContain("text-[14px]");
    const sheet = container.querySelector('[data-thermal-receipt="sheet"]');
    expect(sheet?.className).toContain("text-[12px]");
    expect(sheet?.className).not.toContain("min-h-");
  });
});
