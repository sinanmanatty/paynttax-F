import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import ThermalReceiptPreview, { formatAmount } from "./ThermalReceiptPreview";
import type { InvoiceTemplateProps } from "../invoice/invoiceTemplateTypes";

let mockWidth = "80mm";

vi.mock("../../../../context/PrintSettingsContext", () => ({
  usePrintSettings: () => ({
    settings: new Proxy(
      {},
      {
        get: (_target, key: string) => {
          if (key === "thermalReceiptWidth") return mockWidth;
          if (key === "thermalFontSize") return "normal";
          if (key === "thermalShowQty") return true;
          if (key === "thermalShowRate") return true;
          if (key === "thermalShowTax") return true;
          if (key === "thermalShowDiscount") return true;
          if (key === "thermalShowCustomer") return true;
          if (key === "thermalShowItemDescription") return true;
          return true;
        },
      },
    ),
  }),
}));

afterEach(() => {
  cleanup();
  mockWidth = "80mm";
});

const sampleInvoice: Partial<InvoiceTemplateProps> = {
  companyName: "Acme Supermarket LLC",
  companyAddress: "123 Business Way, Industrial Area, Dubai",
  companyPhone: "+971 4 1234567",
  trn: "100200300400003",
  invoiceNo: "INV-2026-0089",
  invoiceDate: "2026-10-26",
  customerName: "Mohammad Bin Rashid International Trading & Logistics FZ-LLC",
  customerPhone: "+971 50 9876543",
  currencySymbol: "AED",
  country: "United Arab Emirates",
  items: [
    {
      name: "Super Long Product Name That Needs Proper Line Wrapping To Avoid Layout Overflow",
      description: "SKU-99824-EXTRA-LONG-SPECIFICATION-DETAILS",
      qty: 5,
      price: 125.5,
      total: 627.5,
      tax: 5,
      components: [{ component_name: "VAT", component_rate: 5, component_amount: 31.38 }],
    },
    {
      name: "USB-C Fast Charging Cable 2M Braided",
      description: "SKU-USBC-2M",
      qty: 2,
      price: 45.0,
      total: 90.0,
      tax: 5,
      components: [{ component_name: "VAT", component_rate: 5, component_amount: 4.5 }],
    },
  ],
  subtotal: 717.5,
  taxAmount: 35.88,
  discount: 17.5,
  total: 735.88,
};

describe("ThermalReceiptPreview layout overflow fixes", () => {
  describe("formatAmount helper", () => {
    it("formats short, medium, and large amounts correctly with Indian numbering for INR", () => {
      expect(formatAmount(100, "INR")).toBe("100.00");
      expect(formatAmount(24000, "INR")).toBe("24,000.00");
      expect(formatAmount(125000, "INR")).toBe("1,25,000.00");
      expect(formatAmount(1250000, "INR")).toBe("12,50,000.00");
    });

    it("formats Western numbering for non-INR currencies", () => {
      expect(formatAmount(24000, "AED")).toBe("24,000.00");
      expect(formatAmount(1250000, "AED")).toBe("1,250,000.00");
    });
  });

  describe("Standard 80mm layout", () => {
    it("renders with 80mm container width and table-fixed items table", () => {
      mockWidth = "80mm";
      const { container } = render(<ThermalReceiptPreview printData={sampleInvoice} />);
      const receiptCard = container.querySelector(".w-\\[280px\\]");
      expect(receiptCard).toBeTruthy();

      const table = container.querySelector("table");
      expect(table).toBeTruthy();
      expect(table?.className).toContain("table-fixed");
      expect(table?.className).toContain("w-full");
    });

    it("ensures Item, Qty, Rate, and Amount headers and values are present and aligned", () => {
      mockWidth = "80mm";
      const { container } = render(
        <ThermalReceiptPreview printData={sampleInvoice} builtInTemplate="thermal_template_2" />,
      );
      const ths = container.querySelectorAll("th");
      expect(ths.length).toBe(4);
      expect(ths[0]?.textContent).toBe("Item");
      expect(ths[1]?.textContent).toBe("Qty");
      expect(ths[2]?.textContent).toBe("Rate");
      expect(ths[3]?.textContent).toBe("Amount");

      // Right-aligned monetary and numeric headers
      expect(ths[1]?.className).toContain("text-right");
      expect(ths[2]?.className).toContain("text-right");
      expect(ths[3]?.className).toContain("text-right");

      // Generous column widths on 80mm so large numbers fit
      expect(ths[2]?.className).toContain("w-[30%]");
      expect(ths[3]?.className).toContain("w-[32%]");

      // Long item description has break-words
      expect(container.querySelector("td.break-words")).toBeTruthy();

      // Figures use the header widths, never wrap and carry no currency prefix
      const row = container.querySelector("tbody tr") as HTMLElement;
      const cell = (name: string) => row.querySelector(`[data-thermal-cell="${name}"]`) as HTMLElement;
      for (const [name, width, value] of [
        ["qty", "w-[14%]", "5"],
        ["rate", "w-[30%]", "125.50"],
        ["amount", "w-[32%]", "627.50"],
      ]) {
        expect(cell(name).className).toContain(width);
        expect(cell(name).className).toContain("text-right");
        expect(cell(name).className).toContain("whitespace-nowrap");
        expect(cell(name).textContent).toBe(value);
      }
    });

    it("identifies the document currency once, on the grand total", () => {
      mockWidth = "80mm";
      const { container } = render(<ThermalReceiptPreview printData={sampleInvoice} />);
      const text = container.textContent || "";
      expect(text).not.toContain("CURRENCY:");
      expect(text).not.toContain("Amounts in");
      expect(text).toContain("SUB TOTAL:717.50");
      expect(text).toContain("DISCOUNT:17.50");
      expect(text).toContain("VAT:35.88");
      expect(text).toContain("GRAND TOTAL:AED 735.88");
      expect(text.split("AED").length - 1).toBe(1);
    });
  });

  describe("Standard 58mm layout (Requirement 10: compact two-line item layout)", () => {
    it("renders with 58mm container width and compact padding", () => {
      mockWidth = "58mm";
      const { container } = render(<ThermalReceiptPreview printData={sampleInvoice} />);
      const receiptCard = container.querySelector(".w-\\[220px\\]");
      expect(receiptCard).toBeTruthy();
      expect(receiptCard?.className).toContain("px-2.5");

      const table = container.querySelector("table");
      expect(table).toBeTruthy();
      expect(table?.className).toContain("table-fixed");
    });

    it("uses compact two-line layout so 4 items details and amounts never overflow", () => {
      mockWidth = "58mm";
      const { container } = render(<ThermalReceiptPreview printData={sampleInvoice} />);
      const text = container.textContent || "";

      // Header names the two-line row and the amount
      expect(text).toContain("Item / Qty × Rate");
      expect(text).toContain("Amount");

      // Line 2 shows Qty x Rate
      expect(text).toContain("5 × 125.50");
      expect(text).toContain("2 × 45.00");

      // Amount values are present and unclipped
      expect(text).toContain("627.50");
      expect(text).toContain("90.00");
      expect(text).toContain("AED 735.88");

      // Total column has 38% width for plenty of margin
      const totalHeader = container.querySelector("th.w-\\[38\\%\\]");
      expect(totalHeader).toBeTruthy();
    });
  });

  describe("PINV-0011 & Large amounts regression cases (100.00, 24,000.00, 1,25,000.00, 12,50,000.00)", () => {
    const pinv0011: Partial<InvoiceTemplateProps> = {
      companyName: "Big Enterprise Solutions Pvt Ltd",
      invoiceNo: "PINV-0011",
      invoiceDate: "2026-10-26",
      customerName: "Major Industrial Client",
      currencySymbol: "INR",
      country: "India",
      items: [
        {
          name: "Small Item",
          qty: 1,
          price: 100,
          total: 100,
          tax: 18,
          description: "DESC-100",
        },
        {
          name: "Commercial Equipment A",
          qty: 2,
          price: 24000,
          total: 48000,
          tax: 18,
          description: "DESC-24K",
        },
        {
          name: "Industrial Heavy Machinery B",
          qty: 1,
          price: 125000,
          total: 125000,
          tax: 18,
          description: "DESC-125K",
        },
        {
          name: "Turbine Generator System C",
          qty: 1,
          price: 1250000,
          total: 1250000,
          tax: 18,
          description: "DESC-1250K",
        },
      ],
      subtotal: 1423100,
      taxAmount: 256158,
      discount: 0,
      total: 1679258,
    };

    it("renders PINV-0011 in 80mm with Rate 24,000.00 and Total 48,000.00 without running together", () => {
      mockWidth = "80mm";
      const { container } = render(<ThermalReceiptPreview printData={pinv0011} />);
      const text = container.textContent || "";

      // Item cells have clean amounts without redundant currency prefix
      expect(text).toContain("24,000.00");
      expect(text).toContain("48,000.00");
      expect(text).toContain("1,25,000.00");
      expect(text).toContain("12,50,000.00");

      // Quantity x rate and amount are separate, the amount right-aligned
      const row = container.querySelectorAll("tbody tr")[1] as HTMLElement; // Commercial Equipment A
      const detail = row.querySelector('[data-thermal-cell="detail"]') as HTMLElement;
      const amount = row.querySelector('[data-thermal-cell="amount"]') as HTMLElement;
      expect(detail.textContent).toContain("2 × 24,000.00");
      expect(amount.textContent).toBe("48,000.00");
      expect(amount.className).toContain("text-right");

      // Totals section has the full currency
      expect(text).toContain("INR 16,79,258.00");
    });

    it("renders PINV-0011 in 58mm compact layout without clipping 12,50,000.00", () => {
      mockWidth = "58mm";
      const { container } = render(<ThermalReceiptPreview printData={pinv0011} />);
      const text = container.textContent || "";

      expect(text).toContain("2 × 24,000.00");
      expect(text).toContain("48,000.00");
      expect(text).toContain("1 × 1,25,000.00");
      expect(text).toContain("1,25,000.00");
      expect(text).toContain("1 × 12,50,000.00");
      expect(text).toContain("12,50,000.00");
    });
  });

  describe("Custom template receipt (Designer Preview & Custom Print)", () => {
    const customTemplate = {
      name: "Custom 80mm Template",
      widthCm: 8,
      heightCm: 28,
      elements: [
        {
          id: "company",
          type: "text" as const,
          label: "COMPANYDETAILS.COMPANYNAME",
          binding: "companyDetails.companyName",
          x: 0.5,
          y: 1,
          width: 7,
          align: "center" as const,
        },
        {
          id: "items-table",
          type: "table" as const,
          label: "ITEMS TABLE",
          binding: "items",
          x: 0.2,
          y: 4,
          width: 7.6,
          columns: [
            { id: "sl", header: "SL", binding: "sl", offsetX: 0.2, width: 0.6 },
            { id: "desc", header: "Description", binding: "description", offsetX: 0.8, width: 2.5 },
            { id: "qty", header: "Qty", binding: "qty", offsetX: 3.3, width: 0.8 },
            { id: "rate", header: "Rate", binding: "rate", offsetX: 4.1, width: 1.7 },
            { id: "total", header: "Total", binding: "netAmount", offsetX: 5.8, width: 1.8 },
          ],
        },
        {
          id: "gross-label",
          type: "text" as const,
          label: "Gross:",
          x: 0.25,
          y: 10,
          width: 2.5,
        },
        {
          id: "gross",
          type: "text" as const,
          label: "Gross Amount",
          binding: "details.grossAmount",
          x: 4.65,
          y: 10,
          width: 3,
          align: "right" as const,
        },
        {
          id: "net-label",
          type: "text" as const,
          label: "Net:",
          x: 0.25,
          y: 11,
          width: 2.5,
          bold: true,
        },
        {
          id: "net",
          type: "text" as const,
          label: "Net Amount",
          binding: "details.netAmount",
          x: 4.65,
          y: 11,
          width: 3,
          bold: true,
          align: "right" as const,
        },
      ],
    };

    it("renders CustomThermalTable in 80mm with generous widths and unclipped amounts", () => {
      const { container } = render(
        <ThermalReceiptPreview printData={sampleInvoice} customTemplate={customTemplate} />,
      );

      const table = container.querySelector("table");
      expect(table).toBeTruthy();
      expect(table?.className).toContain("table-fixed");

      // Verify no cell has the old erroneous inline paddingLeft: 200+px
      const ths = container.querySelectorAll("th");
      expect(ths.length).toBe(5);
      ths.forEach((th) => {
        expect(th.style.paddingLeft).not.toMatch(/2\d\dpx/);
        expect(th.style.width).toMatch(/\d+(\.\d+)?%/);
      });

      // Total header must be right-aligned
      const totalTh = ths[4];
      expect(totalTh.className).toContain("text-right");
      expect(totalTh.textContent).toBe("Total");

      // Description cell wraps words
      const descCell = container.querySelector("tbody td.break-words");
      expect(descCell).toBeTruthy();

      // Net Amount monetary cell is right-aligned with whitespace-nowrap and clean number
      const rowCells = container.querySelectorAll("tbody tr:first-child td");
      const totalTd = rowCells[4];
      expect(totalTd.className).toContain("text-right");
      expect(totalTd.className).toContain("whitespace-nowrap");
      expect(totalTd.textContent).toBe("627.50");

      // Grand totals are rendered
      expect(container.textContent).toContain("AED 717.50");
      expect(container.textContent).toContain("AED 735.88");
    });

    it("renders compact layout on 58mm custom template so 4+ columns do not squish", () => {
      mockWidth = "58mm";
      const { container } = render(
        <ThermalReceiptPreview printData={sampleInvoice} customTemplate={customTemplate} />,
      );

      // Card width should be 5.8cm * 34 = 197.2px
      const card = container.querySelector(".bg-white.text-black");
      expect(card?.getAttribute("style")).toContain("197.2px");

      // Uses compact two-line layout on 58mm
      expect(container.textContent).toContain("Item / Details");
      expect(container.textContent).toContain("5 × 125.50");
      expect(container.textContent).toContain("627.50");
      expect(container.textContent).toContain("AED 735.88");
    });
  });
});
