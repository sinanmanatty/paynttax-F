// Saved dot-matrix layouts keep their stored values; only the unit they are
// resolved against changed (paper box in cm, Designer px converted at 36/cm).
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import DotMatrixPrintPreview from "./DotMatrixPrintPreview";

afterEach(cleanup);

const printData = {
  customerName: "Buyer",
  invoiceNo: "INV-1",
  invoiceDate: "2026-10-01",
  currencySymbol: "INR",
  items: [{ name: "Widget", description: "", qty: 2, price: 50, tax: 0, total: 100 }],
  subtotal: 100,
  discount: 0,
  total: 100,
} as any;

const saved = () => ({
  pageSettings: { paperWidth: 24.2, paperHeight: 28, fontPt: 11, offsetX: 0, offsetY: 0 },
  designerFields: [
    { id: "customer", label: "CUSTOMER NAME", x: 24, y: 28, width: 130, align: "center" as const },
    { id: "invoice", label: "INVOICE NO", x: 62, y: 28, width: 88, align: "center" as const },
    { id: "description", label: "DESCRIPTION", x: 13, y: 49, width: 340 },
    { id: "amount", label: "AMOUNT", x: 71, y: 49, width: 78, align: "right" as const },
  ],
});

const box = (c: HTMLElement) => c.querySelector<HTMLElement>(".relative")!;
const absolute = (c: HTMLElement) => Array.from(c.querySelectorAll<HTMLElement>(".absolute"));

describe("DotMatrixPrintPreview geometry", () => {
  it("sizes the page box in cm from the saved paper (not 36 px/cm)", () => {
    const { container } = render(<DotMatrixPrintPreview printData={printData} customTemplate={saved()} />);
    expect(box(container).style.width).toBe("24.2cm");
    expect(box(container).style.height).toBe("28cm");
  });

  it("keeps saved percent positions exactly", () => {
    const { container } = render(<DotMatrixPrintPreview printData={printData} customTemplate={saved()} />);
    const [customer, invoice, description, amount] = absolute(container);
    expect([customer.style.left, customer.style.top]).toEqual(["24%", "28%"]);
    expect([invoice.style.left, invoice.style.top]).toEqual(["62%", "28%"]);
    expect([description.style.left, description.style.top]).toEqual(["13%", "49%"]);
    expect([amount.style.left, amount.style.top]).toEqual(["71%", "49%"]);
  });

  it("converts saved px widths at the Designer scale (field widths and item columns)", () => {
    const { container } = render(<DotMatrixPrintPreview printData={printData} customTemplate={saved()} />);
    const [customer, invoice, description, amount] = absolute(container);
    expect(customer.style.width).toBe("3.611cm"); // 130 / 36
    expect(invoice.style.width).toBe("2.444cm"); // 88 / 36
    expect(description.style.width).toBe("9.444cm"); // 340 / 36
    expect(amount.style.width).toBe("2.167cm"); // 78 / 36
    expect(description.textContent).toContain("Widget"); // item column still binds
  });

  it("converts the saved print offset at the Designer scale", () => {
    const t = saved();
    t.pageSettings.offsetX = 18;
    t.pageSettings.offsetY = 36;
    const { container } = render(<DotMatrixPrintPreview printData={printData} customTemplate={t} />);
    expect(box(container).style.transform).toBe("translate(0.5cm, 1cm)");
  });

  it("custom paper size is used for the box", () => {
    const t = saved();
    t.pageSettings.paperWidth = 21;
    t.pageSettings.paperHeight = 29.7;
    const { container } = render(<DotMatrixPrintPreview printData={printData} customTemplate={t} />);
    expect(box(container).style.width).toBe("21cm");
    expect(box(container).style.height).toBe("29.7cm");
  });

  it("invalid or missing paper falls back to 24.2cm x 28cm", () => {
    const t = saved();
    (t.pageSettings as any).paperWidth = -5;
    (t.pageSettings as any).paperHeight = "x";
    const bad = render(<DotMatrixPrintPreview printData={printData} customTemplate={t} />);
    expect([box(bad.container).style.width, box(bad.container).style.height]).toEqual(["24.2cm", "28cm"]);
    cleanup();
    const none = render(<DotMatrixPrintPreview printData={printData} customTemplate={null} />);
    expect([box(none.container).style.width, box(none.container).style.height]).toEqual(["24.2cm", "28cm"]);
  });

  it("never mutates the saved template", () => {
    const t = saved();
    const before = JSON.stringify(t);
    render(<DotMatrixPrintPreview printData={printData} customTemplate={t} />);
    expect(JSON.stringify(t)).toBe(before);
  });
});
