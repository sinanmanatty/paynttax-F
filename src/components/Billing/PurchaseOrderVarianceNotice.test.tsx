// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import PurchaseOrderVarianceNotice from "./PurchaseOrderVarianceNotice";
import { buildPurchaseOrderVariance } from "../../utils/purchaseOrderVariance";

afterEach(cleanup);

const show = (ref: Parameters<typeof buildPurchaseOrderVariance>[0], total: number, tax: number) =>
  render(<PurchaseOrderVarianceNotice variance={buildPurchaseOrderVariance(ref, total, tax)} />);

describe("PurchaseOrderVarianceNotice", () => {
  it("exclusive legacy PO: payable and VAT both differ and both differences are shown", () => {
    show({ orderNo: "PO-1", total: 1080, taxAmount: 180, taxCalcVersion: null }, 1062, 162);
    expect(screen.getByTestId("po-variance-order-total").textContent).toBe("1,080.00");
    expect(screen.getByTestId("po-variance-invoice-total").textContent).toBe("1,062.00");
    expect(screen.getByTestId("po-variance-total-diff").textContent).toBe("-18.00");
    expect(screen.getByTestId("po-variance-tax-diff").textContent).toBe("-18.00");
    expect(screen.getByTestId("po-variance-total-diff").getAttribute("data-differs")).toBe("true");
    expect(screen.getByTestId("po-variance-tax-diff").getAttribute("data-differs")).toBe("true");
    expect(screen.getByTestId("po-variance-message").textContent).toContain("Both the payable and the VAT amount differ");
  });

  it("inclusive legacy PO: identical payable but different VAT is still flagged", () => {
    show({ orderNo: "PO-4", total: 1062, taxAmount: 180, taxCalcVersion: null }, 1062, 162);
    expect(screen.getByTestId("po-variance-total-diff").textContent).toBe("0.00");
    expect(screen.getByTestId("po-variance-total-diff").getAttribute("data-differs")).toBe("false");
    expect(screen.getByTestId("po-variance-tax-diff").textContent).toBe("-18.00");
    expect(screen.getByTestId("po-variance-tax-diff").getAttribute("data-differs")).toBe("true");
    expect(screen.getByTestId("po-variance-notice").getAttribute("data-differs")).toBe("true");
    expect(screen.getByTestId("po-variance-message").textContent)
      .toContain("The payable is unchanged, but the VAT amount differs");
  });

  it("states a match for a version-2 PO with identical inputs", () => {
    show({ orderNo: "PO-2", total: 1062, taxAmount: 162, taxCalcVersion: 2 }, 1062, 162);
    expect(screen.getByTestId("po-variance-total-diff").textContent).toBe("0.00");
    expect(screen.getByTestId("po-variance-tax-diff").textContent).toBe("0.00");
    expect(screen.getByTestId("po-variance-notice").getAttribute("data-differs")).toBe("false");
    expect(screen.getByTestId("po-variance-message").textContent).toContain("match the Purchase Order");
  });

  it("explains a version-2 PO whose inputs were edited", () => {
    show({ orderNo: "PO-2", total: 1062, taxAmount: 162, taxCalcVersion: 2 }, 1168.2, 178.2);
    expect(screen.getByTestId("po-variance-message").textContent).toContain("changed after loading");
  });

  it("is informational: renders no button and nothing that can disable saving", () => {
    show({ orderNo: "PO-1", total: 1080, taxAmount: 180, taxCalcVersion: null }, 1062, 162);
    expect(screen.queryAllByRole("button")).toHaveLength(0);
    expect(screen.getByRole("status")).toBeTruthy();
  });
});
