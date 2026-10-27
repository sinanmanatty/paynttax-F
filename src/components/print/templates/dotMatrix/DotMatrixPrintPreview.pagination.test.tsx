// Synthetic snapshots only; nothing here touches ERP data.
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import DotMatrixPrintPreview from "./DotMatrixPrintPreview";

afterEach(cleanup);

const fld = (id: string, x: number, y: number, width = 80) => ({ id, label: id.toUpperCase(), x, y, width });
const layout = [
  fld("customer", 24, 28, 130),
  fld("invoice", 62, 28, 88),
  fld("sl", 8, 49, 50),
  fld("description", 13, 49, 340),
  fld("qty", 54, 49, 70),
  fld("rate", 64, 49, 64),
  fld("amount", 71, 49, 78),
  fld("sub-total", 66, 80, 86),
  fld("grand-total", 66, 88, 104),
];
const items = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ name: `Item ${i + 1}`, description: "", qty: 1, price: 10, tax: 0, total: 10 }));
const data = (n: number, extra: object = {}) => ({
  customerName: "Acme", invoiceNo: "INV-9", invoiceDate: "2026-10-27",
  currencySymbol: "INR", subtotal: 7777.77, discount: 0, total: 8888.88, taxAmount: 0,
  items: items(n), ...extra,
});
const tpl = (extra: object = {}) => ({
  pageSettings: { paperWidth: 24.2, paperHeight: 28 },
  designerFields: layout,
  ...extra,
});
const pages = (c: HTMLElement) => Array.from(c.querySelectorAll<HTMLElement>("[data-dot-matrix-page]"));
const descRows = (page: HTMLElement) =>
  Array.from(page.querySelectorAll<HTMLElement>("div[style*='left: 13%'] > div")).map((d) => d.textContent);

describe("dot-matrix multipage rendering", () => {
  it("zero items and one item: a single page that looks like before", () => {
    for (const n of [0, 1]) {
      const { container } = render(<DotMatrixPrintPreview printData={data(n)} customTemplate={tpl()} />);
      expect(pages(container)).toHaveLength(1);
      const page = pages(container)[0];
      expect(page.style.breakAfter).toBe("");
      expect(page.style.overflow).toBe("");
      expect(page.textContent).toContain("INR 8,888.88");
      cleanup();
    }
  });

  it("items exactly filling a page stay on one page; one more makes two", () => {
    let r = render(<DotMatrixPrintPreview printData={data(18)} customTemplate={tpl()} />);
    expect(pages(r.container)).toHaveLength(1);
    expect(descRows(pages(r.container)[0])).toHaveLength(18);
    cleanup();
    r = render(<DotMatrixPrintPreview printData={data(19)} customTemplate={tpl()} />);
    const p = pages(r.container);
    expect(p).toHaveLength(2);
    expect(descRows(p[0])).toHaveLength(18);
    expect(descRows(p[1])).toEqual(["Item 19"]);
  });

  it("40 and 90 items: right page counts, continuous numbering, no blank trailing page", () => {
    for (const [n, count] of [[40, 3], [90, 5]] as const) {
      const { container } = render(<DotMatrixPrintPreview printData={data(n)} customTemplate={tpl()} />);
      const p = pages(container);
      expect(p).toHaveLength(count);
      const sl = p.flatMap((pg) =>
        Array.from(pg.querySelectorAll<HTMLElement>("div[style*='left: 8%'] > div")).map((d) => Number(d.textContent)),
      );
      expect(sl).toEqual(Array.from({ length: n }, (_, i) => i + 1));
      expect(descRows(p[count - 1]).length).toBeGreaterThan(0);
      cleanup();
    }
  });

  it("totals print only on the final page; header fields repeat on every page", () => {
    const { container } = render(<DotMatrixPrintPreview printData={data(40)} customTemplate={tpl()} />);
    const p = pages(container);
    p.forEach((pg, i) => {
      const last = i === p.length - 1;
      expect(pg.textContent?.includes("INR 8,888.88")).toBe(last);
      expect(pg.textContent?.includes("INR 7,777.77")).toBe(last);
      expect(pg.textContent).toContain("Acme");
      expect(pg.textContent).toContain("INV-9");
    });
  });

  it("every sheet keeps the configured paper size; only the last has no page break", () => {
    const { container } = render(
      <DotMatrixPrintPreview printData={data(40)} customTemplate={tpl({ pageSettings: { paperWidth: 21, paperHeight: 20 } })} />,
    );
    const p = pages(container);
    for (const pg of p) {
      expect(pg.style.width).toBe("21cm");
      expect(pg.style.height).toBe("20cm");
    }
    p.slice(0, -1).forEach((pg) => expect(pg.style.breakAfter).toBe("page"));
    expect(p[p.length - 1].style.breakAfter).toBe("");
  });

  it("rows never reach the first field below the item area (no overlap)", () => {
    for (const cm of [28, 20, 15]) {
      const { container } = render(
        <DotMatrixPrintPreview printData={data(90)} customTemplate={tpl({ pageSettings: { paperWidth: 24.2, paperHeight: cm } })} />,
      );
      const heightPx = (cm * 96) / 2.54;
      for (const pg of pages(container)) {
        const rows = descRows(pg).length;
        const bottom = 0.49 * heightPx + rows * 18;
        expect(bottom).toBeLessThanOrEqual(0.8 * heightPx);
      }
      cleanup();
    }
  });

  it("saved field positions and widths are untouched on every sheet", () => {
    const { container } = render(<DotMatrixPrintPreview printData={data(40)} customTemplate={tpl()} />);
    for (const pg of pages(container)) {
      const d = pg.querySelector<HTMLElement>("div[style*='left: 13%']")!;
      expect(d.style.top).toBe("49%");
      expect(d.style.width).toBe("9.444cm");
    }
  });

  it("values are shown as given: no recalculation from the rows", () => {
    const { container } = render(<DotMatrixPrintPreview printData={data(40)} customTemplate={tpl()} />);
    const last = pages(container).pop()!;
    expect(last.textContent).toContain("INR 7,777.77");
    expect(last.textContent).toContain("INR 8,888.88");
    expect(last.textContent).not.toContain("INR 400.00");
  });

  it("an incompatible layout falls back to the legacy single page", () => {
    const tight = [fld("sl", 8, 90), fld("description", 13, 90), fld("grand-total", 66, 90.5)];
    const { container } = render(
      <DotMatrixPrintPreview printData={data(5)} customTemplate={tpl({ designerFields: tight })} />,
    );
    expect(pages(container)).toHaveLength(1);
    expect(container.firstElementChild!.getAttribute("data-pagination")).toBe("incompatible");
    expect(descRows(pages(container)[0])).toHaveLength(5);
  });

  it("ledger documents are not paginated", () => {
    const { container } = render(
      <DotMatrixPrintPreview printData={data(60, { isLedgerDocument: true })} customTemplate={tpl()} />,
    );
    expect(pages(container)).toHaveLength(1);
    expect(descRows(pages(container)[0])).toHaveLength(60);
  });
});
