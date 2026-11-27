// Regression: a thermal receipt print renders every receipt element exactly
// once. Runs the real PrintPopupForm -> PrintRenderer -> ThermalReceiptPreview
// chain (only the contexts and the template service are mocked) and checks
// the print DOM, which is what the browser sends to the printer.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, waitFor } from "@testing-library/react";

const S = vi.hoisted(() => ({
  printData: {} as Record<string, unknown>,
  settings: {} as Record<string, unknown>,
}));

vi.mock("../../../context/PrintModalContext", () => ({
  usePrintModal: () => ({
    isOpen: true,
    printType: "invoice",
    printData: S.printData,
    openPrintForm: () => {},
    closePrintForm: () => {},
  }),
}));
vi.mock("../../../context/PrintSettingsContext", () => ({
  usePrintSettings: () => ({ settings: S.settings, saveStatus: "idle" }),
}));
vi.mock("../../../services/printSettingsService", () => ({
  getPrintTemplates: () => Promise.resolve({ data: { data: [] } }),
  getPrintTemplate: () => Promise.reject(new Error("no template")),
}));

import PrintPopupForm from "./PrintPopupForm";

type Line = { name: string; qty: number; price: number; total: number };

const BASE_SETTINGS = {
  printMode: "thermal",
  askPrinterType: true,
  paperSize: "A4",
  modeTemplates: {},
  categoryTemplates: {},
  selectedTemplate: null,
  hideThermalHeader: false,
  hideThermalFooter: false,
  thermalHeaderText: "PAYNTTAX ERP",
  thermalFooterText: "Thank you, visit again",
  thermalReceiptWidth: "80mm",
  thermalShowLogo: true,
  thermalShowTax: true,
  thermalShowCustomer: true,
  thermalShowItemDescription: true,
  thermalFontSize: "normal",
  thermalItemLayout: "two_line",
  thermalShowCustomerPhone: true,
  thermalShowQty: true,
  thermalShowRate: true,
  thermalShowDiscount: true,
  thermalShowQrCode: false,
  thermalShowPaymode: true,
  barcodeSettings: { labelWidth: 50, labelHeight: 25, margins: { top: 0, right: 0, bottom: 0, left: 0 } },
};

function sale(lines: Line[], extra: Record<string, unknown> = {}) {
  const subtotal = lines.reduce((sum, l) => sum + l.total, 0);
  return {
    companyName: "Al Noor Hypermarket",
    companyAddress: "Doha, Qatar",
    companyPhone: "+974 4400 1234",
    trn: "",
    country: "Qatar",
    currency: "QAR",
    currencySymbol: "QAR",
    documentTitle: "Invoice",
    invoiceNo: "INV-0009",
    invoiceDate: "26/11/2026",
    customerName: "Ahmed K.",
    customerPhone: "",
    paymentMode: "CASH",
    payments: [{ mode: "CASH", amount: subtotal }],
    items: lines.map((l) => ({ ...l, description: "", tax: 0, components: [], taxableAmount: l.total, taxAmount: 0 })),
    subtotal,
    taxAmount: 0,
    discount: 0,
    adjustment: 0,
    total: subtotal,
    documentStatus: "posted",
    _printMode: "thermal",
    ...extra,
  };
}

const FOUR: Line[] = [
  { name: "Banana 1KG", qty: 1, price: 5.95, total: 5.95 },
  { name: "Basmati Rice 5KG", qty: 1, price: 45, total: 45 },
  { name: "Biscuit Pack", qty: 1, price: 3.5, total: 3.5 },
  { name: "Chicken 1KG", qty: 1, price: 19.5, total: 19.5 },
];

const CASES: Array<{ label: string; data: Record<string, unknown>; width?: string }> = [
  { label: "1 item", data: sale([{ name: "Fresh Eggs 30pcs", qty: 1, price: 18, total: 18 }]) },
  { label: "4 items", data: sale(FOUR) },
  {
    label: "long item names",
    data: sale([
      { name: "Fresh Chicken Breast Boneless Skinless Family Tray", qty: 0.75, price: 32.5, total: 24.38 },
      { name: "Tissue Pack (10 rolls) Extra Soft Three Ply", qty: 2, price: 15.5, total: 31 },
    ]),
  },
  {
    label: "large amounts with tax, discount and split payment",
    data: sale(
      [
        { name: "Samsung 55in UHD Smart TV", qty: 10, price: 1250, total: 12500 },
        { name: "White Bread", qty: 1, price: 4.5, total: 4.5 },
      ],
      {
        trn: "300123456700003",
        subtotal: 12504.5,
        taxAmount: 625.23,
        discount: 26.22,
        total: 13103.51,
        paymentMode: "CASH + CARD",
        payments: [
          { mode: "CASH", amount: 10000 },
          { mode: "CARD", amount: 3103.51 },
        ],
      },
    ),
  },
  { label: "58mm two-line layout", data: sale(FOUR), width: "58mm" },
];

const count = (haystack: string, needle: string) => haystack.split(needle).length - 1;

let print: ReturnType<typeof vi.fn>;
beforeEach(() => {
  print = vi.fn();
  window.print = print as unknown as typeof window.print;
});
afterEach(cleanup);

describe("thermal receipt print renders every element exactly once", () => {
  for (const { label, data, width } of CASES) {
    it(label, async () => {
      S.settings = { ...BASE_SETTINGS, thermalReceiptWidth: width ?? "80mm" };
      S.printData = data;
      const { container } = render(<PrintPopupForm />);
      await waitFor(() => expect(print).toHaveBeenCalled(), { timeout: 5000 });
      // One print job only.
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(print).toHaveBeenCalledTimes(1);

      expect(container.querySelectorAll("#print-area")).toHaveLength(1);
      const areas = container.querySelectorAll("#print-area");
      const sheets = areas[0].querySelectorAll('[data-thermal-receipt="sheet"]');
      expect(sheets).toHaveLength(1);
      const sheet = sheets[0] as HTMLElement;
      const parts = (name: string) => sheet.querySelectorAll(`[data-thermal-part="${name}"]`).length;

      expect(parts("store")).toBe(1);
      expect(parts("subtitle")).toBe(1);
      expect(parts("title")).toBe(1);
      expect(parts("meta")).toBe(1);
      expect(parts("rule")).toBe(2);
      expect(parts("items-caption")).toBe(1);
      expect(parts("items")).toBe(1);
      expect(parts("totals")).toBe(1);
      expect(parts("grand-total")).toBe(1);
      expect(parts("footer")).toBe(1);
      expect(parts("company")).toBe(data.trn ? 3 : 2);

      const text = sheet.textContent ?? "";
      for (const value of ["Al Noor Hypermarket", "Doha, Qatar", "INV-0009", "26/11/2026", "Ahmed K.", "THANK YOU, VISIT AGAIN"]) {
        expect(count(text, value), value).toBe(1);
      }

      // One table row per sale line, each product printed once.
      const lines = data.items as Line[];
      const rows = sheet.querySelectorAll('[data-thermal-part="items"] tbody tr');
      expect(rows).toHaveLength(lines.length);
      for (const line of lines) {
        expect(count(text, line.name), line.name).toBe(1);
      }
    });
  }
});
