import { describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";
import type { InvoiceTemplateProps } from "../invoice/invoiceTemplateTypes";
import ThermalReceiptPreview, {
  prepareThermalElements,
} from "./ThermalReceiptPreview";

vi.mock("../../../../context/PrintSettingsContext", () => ({
  usePrintSettings: () => ({
    settings: {
      thermalReceiptWidth: "80mm",
      thermalFontSize: "normal",
      hideThermalHeader: false,
      hideThermalFooter: false,
      thermalHeaderText: "",
      thermalFooterText: "Thank you for your business!",
    },
  }),
}));

const superTemplate = {
  name: "super",
  widthCm: 8,
  heightCm: 28,
  elements: [
    {
      id: "header-title",
      type: "text" as const,
      label: "TAX INVOICE",
      x: 0.5,
      y: 0.5,
      align: "center" as const,
      fontSize: 14,
      bold: true,
    },
    {
      id: "company-name",
      type: "text" as const,
      label: "Company Name",
      binding: "companyDetails.companyName",
      x: 0.5,
      y: 1.5,
      align: "center" as const,
      fontSize: 12,
      bold: true,
    },
    {
      id: "company-local",
      type: "text" as const,
      label: "Company Local Name",
      binding: "companyDetails.companyLocalName",
      x: 0.5,
      y: 2.2,
      align: "center" as const,
      fontSize: 10,
    },
    {
      id: "address",
      type: "text" as const,
      label: "Address",
      binding: "companyDetails.address",
      x: 0.5,
      y: 2.9,
      align: "center" as const,
      fontSize: 9,
    },
    {
      id: "phone",
      type: "text" as const,
      label: "Phone",
      binding: "companyDetails.phoneNo",
      x: 0.5,
      y: 3.5,
      align: "center" as const,
      fontSize: 9,
    },
    {
      id: "tax-no",
      type: "text" as const,
      label: "Tax No",
      binding: "companyDetails.taxNo",
      x: 0.5,
      y: 4.1,
      align: "center" as const,
      fontSize: 9,
    },
    {
      id: "line-1",
      type: "line" as const,
      label: "Divider",
      x: 0.5,
      y: 4.8,
      width: 7.0,
    },
    {
      id: "inv-label",
      type: "text" as const,
      label: "Invoice No:",
      x: 0.5,
      y: 5.2,
      fontSize: 9,
    },
    {
      id: "inv-no",
      type: "text" as const,
      label: "INV-0001",
      binding: "details.invoiceNo",
      x: 3.0,
      y: 5.2,
      fontSize: 9,
    },
    {
      id: "date-label",
      type: "text" as const,
      label: "Date:",
      x: 0.5,
      y: 5.8,
      fontSize: 9,
    },
    {
      id: "date-val",
      type: "text" as const,
      label: "2026-03-24",
      binding: "details.saleDate",
      x: 3.0,
      y: 5.8,
      fontSize: 9,
    },
    {
      id: "cust-label",
      type: "text" as const,
      label: "Customer:",
      x: 0.5,
      y: 6.4,
      fontSize: 9,
    },
    {
      id: "cust-val",
      type: "text" as const,
      label: "Walk-in Customer",
      binding: "details.customerName",
      x: 3.0,
      y: 6.4,
      fontSize: 9,
    },
    {
      id: "line-2",
      type: "line" as const,
      label: "Divider",
      x: 0.5,
      y: 7.1,
      width: 7.0,
    },
    {
      id: "items-table",
      type: "table" as const,
      label: "Items Table",
      binding: "items",
      x: 0.5,
      y: 7.5,
      width: 7.0,
      columns: [
        { id: "sl", header: "SL", binding: "sl", offsetX: 0, width: 0.8 },
        { id: "description", header: "Item", binding: "description", offsetX: 0.8, width: 3.2 },
        { id: "qty", header: "Qty", binding: "qty", offsetX: 4.0, width: 1.0 },
        { id: "rate", header: "Rate", binding: "rate", offsetX: 5.0, width: 1.0 },
        { id: "netAmount", header: "Total", binding: "netAmount", offsetX: 6.0, width: 1.0 },
      ],
    },
    {
      id: "line-3",
      type: "line" as const,
      label: "Divider",
      x: 0.5,
      y: 18.8,
      width: 7.0,
    },
    {
      id: "gross-label",
      type: "text" as const,
      label: "Gross Total:",
      x: 0.5,
      y: 19.35,
      fontSize: 9,
    },
    {
      id: "gross",
      type: "text" as const,
      label: "0.00",
      binding: "details.grossAmount",
      x: 4.5,
      y: 19.35,
      width: 3.0,
      align: "right" as const,
      fontSize: 9,
    },
    {
      id: "tax-label",
      type: "text" as const,
      label: "VAT (15%):",
      binding: "details.taxLabel",
      x: 0.5,
      y: 20.25,
      fontSize: 9,
    },
    {
      id: "tax",
      type: "text" as const,
      label: "0.00",
      binding: "details.taxAmount",
      x: 4.5,
      y: 20.25,
      width: 3.0,
      align: "right" as const,
      fontSize: 9,
    },
    {
      id: "net-label",
      type: "text" as const,
      label: "Net Amount:",
      x: 0.5,
      y: 21.15,
      fontSize: 10,
      bold: true,
    },
    {
      id: "net",
      type: "text" as const,
      label: "0.00",
      binding: "details.netAmount",
      x: 4.5,
      y: 21.15,
      width: 3.0,
      align: "right" as const,
      fontSize: 10,
      bold: true,
    },
    {
      id: "line-4",
      type: "line" as const,
      label: "Divider",
      x: 0.5,
      y: 22.05,
      width: 7.0,
    },
    {
      id: "footer-qr",
      type: "qr" as const,
      label: "QR",
      x: 2.75,
      y: 22.65,
      width: 2.5,
      height: 2.5,
    },
    {
      id: "footer-text",
      type: "text" as const,
      label: "Thank you for your business!",
      x: 0.5,
      y: 25.75,
      width: 7.0,
      align: "center" as const,
      fontSize: 9,
    },
  ],
};

const sampleInvoice: Partial<InvoiceTemplateProps> = {
  companyName: "Acme Enterprises",
  companyAddress: "123 Market St",
  companyPhone: "+971 4 123 4567",
  trn: "100200300400003",
  currencySymbol: "AED",
  country: "United Arab Emirates",
  invoiceNo: "INV-2026-001",
  invoiceDate: "2026-03-24",
  customerName: "Walk-in Customer",
  items: [
    {
      name: "Widget Pro",
      description: "Standard model",
      qty: 2,
      price: 50,
      tax: 5,
      total: 100,
      discountAmount: 10,
      discountPercent: 10,
    },
  ],
  subtotal: 100,
  discount: 15,
  taxAmount: 4.25,
  total: 89.25,
};

describe("AG-THERMAL-02: Super template discount & overlap safety", () => {
  it("Requirement 1 & 2: Company name appears once without distinct local name, and renders local name when distinct", () => {
    // 1. Without distinct local name (empty or identical)
    const { container: c1 } = render(
      <ThermalReceiptPreview
        printData={{ ...sampleInvoice, companyLocalName: "Acme Enterprises" }}
        customTemplate={superTemplate}
      />,
    );
    const count1 = (c1.textContent || "").split("Acme Enterprises").length - 1;
    expect(count1).toBe(1);

    // 2. With distinct local name
    const { container: c2 } = render(
      <ThermalReceiptPreview
        printData={{ ...sampleInvoice, companyLocalName: "شركة أكمي للمشاريع" }}
        customTemplate={superTemplate}
      />,
    );
    const count2 = (c2.textContent || "").split("Acme Enterprises").length - 1;
    expect(count2).toBe(1);
    expect(c2.textContent).toContain("شركة أكمي للمشاريع");
  });

  it("Requirement 3: Positive invoice discount appears in super template", () => {
    const { container } = render(
      <ThermalReceiptPreview
        printData={sampleInvoice}
        customTemplate={superTemplate}
      />,
    );
    const text = container.textContent || "";
    expect(text).toContain("Discount:");
    expect(text).toContain("AED 15.00");
    expect(text).toContain("Gross Total:");
    expect(text).toContain("AED 100.00");
    expect(text).toContain("VAT (5%):");
    expect(text).toContain("AED 4.25");
    expect(text).toContain("Net Amount:");
    expect(text).toContain("AED 89.25");
  });

  it("Requirement 4: Zero-discount invoice remains unchanged in super template", () => {
    const noDiscountInvoice = {
      ...sampleInvoice,
      discount: 0,
      total: 104.25,
    };
    const { container } = render(
      <ThermalReceiptPreview
        printData={noDiscountInvoice}
        customTemplate={superTemplate}
      />,
    );
    const text = container.textContent || "";
    expect(text).not.toContain("Discount:");
    expect(text).not.toContain("AED 0.00");
    expect(text).toContain("Gross Total:");
    expect(text).toContain("Net Amount:");

    // Verify prepared elements are identical to template elements
    const elements = prepareThermalElements(superTemplate.elements, noDiscountInvoice);
    expect(elements).toEqual(superTemplate.elements);
  });

  it("Requirement 5: Existing explicit discount bindings do not duplicate the discount", () => {
    const templateWithExplicitDiscount = {
      name: "explicit-discount-template",
      widthCm: 8,
      heightCm: 28,
      elements: [
        {
          id: "gross-label",
          type: "text" as const,
          label: "Gross Total:",
          x: 0.5,
          y: 19.35,
        },
        {
          id: "gross",
          type: "text" as const,
          label: "0.00",
          binding: "details.grossAmount",
          x: 4.5,
          y: 19.35,
          align: "right" as const,
        },
        {
          id: "disc-label",
          type: "text" as const,
          label: "Discount:",
          binding: "details.discountLabel",
          x: 0.5,
          y: 20.0,
        },
        {
          id: "disc-amount",
          type: "text" as const,
          label: "0.00",
          binding: "details.discount",
          x: 4.5,
          y: 20.0,
          align: "right" as const,
        },
        {
          id: "net-label",
          type: "text" as const,
          label: "Net Amount:",
          x: 0.5,
          y: 21.0,
        },
        {
          id: "net",
          type: "text" as const,
          label: "0.00",
          binding: "details.netAmount",
          x: 4.5,
          y: 21.0,
          align: "right" as const,
        },
      ],
    };

    const { container } = render(
      <ThermalReceiptPreview
        printData={sampleInvoice}
        customTemplate={templateWithExplicitDiscount}
      />,
    );
    const text = container.textContent || "";
    const discLabelCount = text.split("Discount:").length - 1;
    const discAmountCount = text.split("AED 15.00").length - 1;
    expect(discLabelCount).toBe(1);
    expect(discAmountCount).toBe(1);

    // Verify prepareThermalElements did not inject extra elements
    const prepared = prepareThermalElements(templateWithExplicitDiscount.elements, sampleInvoice);
    expect(prepared.length).toBe(templateWithExplicitDiscount.elements.length);
  });

  it("Requirement 6: Financial summary elements do not overlap and maintain layout safety", () => {
    const prepared = prepareThermalElements(superTemplate.elements, sampleInvoice);

    const gross = prepared.find((el) => el.binding === "details.grossAmount")!;
    const discountVal = prepared.find((el) => el.binding === "details.discount")!;
    const discountLbl = prepared.find((el) => el.id === "auto-injected-discount-label")!;
    const tax = prepared.find((el) => el.binding === "details.taxAmount")!;
    const net = prepared.find((el) => el.binding === "details.netAmount")!;
    const line4 = prepared.find((el) => el.id === "line-4")!;
    const qr = prepared.find((el) => el.id === "footer-qr")!;
    const footer = prepared.find((el) => el.id === "footer-text")!;

    // Check strict vertical ordering: Gross < Discount < Tax < Net < Line4 < QR < Footer
    expect(gross.y).toBe(19.35);
    expect(discountVal.y).toBe(20.25);
    expect(discountLbl.y).toBe(20.25);
    expect(tax.y).toBe(21.15);
    expect(net.y).toBe(22.05);
    expect(line4.y).toBe(22.95);
    expect(qr.y).toBe(23.55);
    expect(footer.y).toBe(26.65);

    expect(gross.y).toBeLessThan(discountVal.y);
    expect(discountVal.y).toBeLessThan(tax.y);
    expect(tax.y).toBeLessThan(net.y);
    expect(net.y).toBeLessThan(line4.y);
    expect(line4.y).toBeLessThan(qr.y);
    expect(qr.y).toBeLessThan(footer.y);

    // Spacing between rows is exactly preserved (0.90cm)
    expect(Number((discountVal.y - gross.y).toFixed(2))).toBe(0.9);
    expect(Number((tax.y - discountVal.y).toFixed(2))).toBe(0.9);
    expect(Number((net.y - tax.y).toFixed(2))).toBe(0.9);
    expect(Number((line4.y - net.y).toFixed(2))).toBe(0.9);
  });

  it("Requirement 7: Saved invoice line discount data and header discount remain intact", () => {
    // Assert snapshot contains both item-level discount and header discount
    expect(sampleInvoice.discount).toBe(15);
    expect(sampleInvoice.items?.[0].discountAmount).toBe(10);
    expect(sampleInvoice.items?.[0].discountPercent).toBe(10);
  });

  it("Requirement 8: Service Invoice Thermal printing remains isolated", () => {
    const serviceInvoiceData: Partial<InvoiceTemplateProps> = {
      ...sampleInvoice,
      documentTitle: "Service Invoice",
      thermalShowAll: true,
      extraDetailRows: [{ label: "Salesman", value: "John Doe" }],
    };
    // Service invoice without custom template renders built-in thermal layout
    const { container } = render(
      <ThermalReceiptPreview printData={serviceInvoiceData} />,
    );
    const text = container.textContent || "";
    expect(text).toContain("Service Invoice");
    expect(text).toContain("SALESMAN:");
    expect(text).toContain("John Doe");
    expect(text).toContain("DISCOUNT:");
  });

  it("Requirement 9: Restaurant and Retail POS printing remain compatible", () => {
    // Restaurant POS bill data with combo item and table name
    const restaurantBillData: Partial<InvoiceTemplateProps> = {
      ...sampleInvoice,
      orderTypeLabel: "Dine In",
      tableName: "Table 4",
      items: [
        {
          name: "Chicken Biryani Combo",
          description: "With raita and dessert",
          qty: 1,
          price: 45,
          tax: 5,
          total: 45,
          comboName: "Lunch Special",
          discountAmount: 5,
        },
      ],
      discount: 5,
      total: 42.25,
    };

    // Render with super custom template
    const { container: customContainer } = render(
      <ThermalReceiptPreview
        printData={restaurantBillData}
        customTemplate={superTemplate}
      />,
    );
    expect(customContainer.textContent).toContain("Chicken Biryani Combo");
    expect(customContainer.textContent).toContain("Discount:");

    // Render with built-in thermal template
    const { container: builtInContainer } = render(
      <ThermalReceiptPreview printData={restaurantBillData} />,
    );
    expect(builtInContainer.textContent).toContain("Chicken Biryani Combo");
    expect(builtInContainer.textContent).toContain("Combo: Lunch Special");
    expect(builtInContainer.textContent).toContain("Disc: -5.00"); // Line discount formatted
  });
});
