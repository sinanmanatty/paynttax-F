// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import SummaryCard from "./SummaryCard";

afterEach(cleanup);

describe("SummaryCard for Service Invoice", () => {
  it("reports the payable at currency precision (payments must equal it exactly)", () => {
    const onGrandTotalChange = vi.fn();
    render(
      <SummaryCard
        type="service_invoice" subTotal={327.49} taxAmount={24.9372} itemsTotal={352.4272}
        discountAmount={25} onDiscountChange={() => {}} adjustmentAmount={0} onAdjustmentChange={() => {}}
        onGrandTotalChange={onGrandTotalChange}
      />,
    );
    expect(onGrandTotalChange).toHaveBeenLastCalledWith(327.43);
  });
});
