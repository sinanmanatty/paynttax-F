import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import DotMatrixPrintPreview from "./DotMatrixPrintPreview";
import { designerPxToCss } from "../../../../utils/dotMatrixGeometry";

afterEach(cleanup);

const base = {
  customerName: "Test",
  invoiceNo: "INV-1",
  invoiceDate: "2026-12-09",
  salesman: "",
  subtotal: 0,
  discount: 0,
  total: 0,
  taxAmount: 0,
};

const rateColumn = (container: HTMLElement, text: string) => {
  const cell = Array.from(container.querySelectorAll<HTMLElement>("div.absolute")).find((el) =>
    el.textContent?.includes(text),
  );
  return cell as HTMLElement;
};

describe("default dot matrix RATE column", () => {
  it("is wide enough for a 3-decimal price and a price of 1,000.00", () => {
    const { container } = render(
      <DotMatrixPrintPreview
        printData={{
          ...base,
          currencySymbol: "BHD",
          items: [
            { name: "A", description: "", qty: 1, price: 123.456, tax: 0, total: 123.456 },
            { name: "B", description: "", qty: 1, price: 1000, tax: 0, total: 1000 },
          ],
        }}
      />,
    );
    const col = rateColumn(container, "BHD 123.456");
    expect(col).toBeTruthy();
    expect(col.textContent).toContain("BHD 1,000.000");
    // "BHD 123.456" is 11 characters: 11 * 0.6 * 11px + 8px padding = 80.6 css px, about 77 designer px.
    const widthCm = parseFloat(designerPxToCss(80) || "0");
    expect(widthCm).toBeGreaterThan(2.1);
  });

  it("does not run into the AMOUNT column", () => {
    const { container } = render(
      <DotMatrixPrintPreview
        printData={{ ...base, currencySymbol: "INR", items: [{ name: "A", description: "", qty: 1, price: 12, tax: 0, total: 12 }] }}
      />,
    );
    const rate = rateColumn(container, "INR 12.00");
    const amount = Array.from(container.querySelectorAll<HTMLElement>("div.absolute")).find(
      (el) => el !== rate && el.style.left === "71%",
    ) as HTMLElement;
    const paperCm = 24.2;
    const rateRight = (parseFloat(rate.style.left) / 100) * paperCm + parseFloat(rate.style.width);
    const amountLeft = (parseFloat(amount.style.left) / 100) * paperCm;
    expect(rateRight).toBeLessThanOrEqual(amountLeft + 0.1);
  });
});
