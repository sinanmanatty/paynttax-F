import { describe, expect, it, afterEach, vi } from "vitest";
import { render, cleanup, screen } from "@testing-library/react";
import SummaryCard from "./SummaryCard";

afterEach(cleanup);
const noop = () => {};

describe("SummaryCard reverse charge", () => {
  it("excludes the self-assessed tax from the payable and explains it", () => {
    const onGrandTotalChange = vi.fn();
    render(
      <SummaryCard
        type="purchase"
        subTotal={1000}
        taxAmount={180}
        itemsTotal={1180}
        discountAmount={0}
        onDiscountChange={noop}
        adjustmentAmount={0}
        onAdjustmentChange={noop}
        onGrandTotalChange={onGrandTotalChange}
        reverseCharge
      />,
    );
    expect(onGrandTotalChange).toHaveBeenLastCalledWith(1000);
    expect(screen.getByRole("note").textContent).toContain("180.00");
  });

  it("without reverse charge the payable includes tax", () => {
    const onGrandTotalChange = vi.fn();
    render(
      <SummaryCard
        type="purchase"
        subTotal={1000}
        taxAmount={180}
        itemsTotal={1180}
        discountAmount={0}
        onDiscountChange={noop}
        adjustmentAmount={0}
        onAdjustmentChange={noop}
        onGrandTotalChange={onGrandTotalChange}
      />,
    );
    expect(onGrandTotalChange).toHaveBeenLastCalledWith(1180);
    expect(screen.queryByRole("note")).toBeNull();
  });

  it("round off is computed on the net payable", () => {
    const onAdjustmentChange = vi.fn();
    render(
      <SummaryCard
        type="purchase"
        subTotal={1000.4}
        taxAmount={180.07}
        itemsTotal={1180.47}
        discountAmount={0}
        onDiscountChange={noop}
        adjustmentAmount={0}
        onAdjustmentChange={onAdjustmentChange}
        onGrandTotalChange={noop}
        roundingStep={1}
        reverseCharge
      />,
    );
    expect(onAdjustmentChange).toHaveBeenCalledWith(-0.4);
  });
});
