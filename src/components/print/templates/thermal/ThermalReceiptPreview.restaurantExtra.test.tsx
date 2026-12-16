// Online platform, rider/COD and "Due" on the restaurant thermal bill (58mm and 80mm,
// both the main preview and the simple styles). Retail stays as before.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import type { ReactElement } from "react";
import type { InvoiceTemplateProps } from "../invoice/invoiceTemplateTypes";

let width: "58mm" | "80mm" = "80mm";
const settingsProxy = () =>
  new Proxy({ thermalFontSize: "normal" } as Record<string, unknown>, {
    get: (target, key: string) =>
      key === "thermalReceiptWidth" ? width : key in target ? target[key] : true,
  });
vi.mock("../../../../context/PrintSettingsContext", () => ({
  usePrintSettings: () => ({ settings: settingsProxy() }),
}));

import ThermalReceiptPreview from "./ThermalReceiptPreview";
import SimpleReceipt from "./SimpleReceipt";

afterEach(() => {
  cleanup();
  width = "80mm";
});

const base: Partial<InvoiceTemplateProps> = {
  companyName: "Spice Garden",
  companyAddress: "12 Beach Rd",
  companyPhone: "000",
  trn: "T1",
  currencySymbol: "INR",
  invoiceNo: "INV-0010",
  invoiceDate: "2026-10-27",
  customerName: "Asha",
  customerPhone: "9000000001",
  paymentMode: "CASH",
  items: [{ name: "Burger", description: "", qty: 1, price: 100, tax: 5, total: 105 }],
  subtotal: 100,
  taxAmount: 5,
  discount: 0,
  total: 105,
};

const views: Array<[string, (d: Partial<InvoiceTemplateProps>) => ReactElement]> = [
  ["preview", (d) => <ThermalReceiptPreview printData={d} />],
  ["simple", (d) => <SimpleReceipt style="plain" data={d} settings={settingsProxy() as never} />],
];

describe("thermal restaurant bill extras", () => {
  for (const w of ["58mm", "80mm"] as const) {
    for (const [name, view] of views) {
      it(`${w} ${name}: online platform and platform order id`, () => {
        width = w;
        const { container } = render(
          view({ ...base, orderTypeLabel: "Online", platformName: "Swiggy", platformOrderId: "SW-77" }),
        );
        const t = (container.textContent ?? "").toLowerCase();
        expect(t).toContain("platform:");
        expect(t).toContain("swiggy");
        expect(t).toContain("platform order id:");
        expect(t).toContain("sw-77");
      });

      it(`${w} ${name}: delivery rider and cash on delivery`, () => {
        width = w;
        const { container } = render(
          view({ ...base, orderTypeLabel: "Delivery", deliveryAddress: "44 Hill St", driverName: "Ravi", isCod: true }),
        );
        const t = (container.textContent ?? "").toLowerCase();
        expect(t).toContain("rider:");
        expect(t).toContain("ravi");
        expect(t).toContain("cash on delivery");
      });

      it(`${w} ${name}: credit sale prints Due with the amount, not CREDIT`, () => {
        width = w;
        const { container } = render(
          view({
            ...base,
            orderTypeLabel: "Takeaway",
            tokenNumber: "T-3",
            paymentMode: "CREDIT",
            payments: [{ mode: "CREDIT", amount: 105 }],
          }),
        );
        const t = container.textContent ?? "";
        expect(t).toContain("Due");
        expect(t).not.toContain("CREDIT");
      });

      it(`${w} ${name}: retail credit and cash bills are unchanged`, () => {
        width = w;
        const retail = render(
          view({ ...base, paymentMode: "CREDIT", payments: [{ mode: "CREDIT", amount: 105 }] }),
        );
        expect(retail.container.textContent).toContain("CREDIT");
        expect(retail.container.textContent).not.toContain("Platform");
        retail.unmount();
        const cash = render(view({ ...base, orderTypeLabel: "Takeaway" }));
        expect((cash.container.textContent ?? "").toLowerCase()).not.toContain("due");
      });
    }
  }

  it("simple receipt: dine-in covers now print", () => {
    const { container } = render(
      <SimpleReceipt
        style="plain"
        data={{ ...base, orderTypeLabel: "Dine In", tableName: "T4", coverCount: 3 }}
        settings={settingsProxy() as never}
      />,
    );
    expect(container.textContent).toContain("Covers: 3");
  });
});
