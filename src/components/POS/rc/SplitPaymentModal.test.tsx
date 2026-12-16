// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import SplitPaymentModal from "./SplitPaymentModal";

const modes = [{ id: 1, name: "GPay", bank_id: 2 }, { id: 2, name: "PhonePe", bank_id: 1 }];

const mount = (over: Record<string, unknown> = {}) => {
  const onBankLegsChange = vi.fn();
  const onAmountChange = vi.fn();
  render(
    <SplitPaymentModal open total={100} splitAmounts={{ CASH: "", BANK: "", CREDIT: "" }} payModes={modes}
      bankLegs={[]} onBankLegsChange={onBankLegsChange} onAmountChange={onAmountChange} onClose={() => {}} onConfirm={() => {}} {...over} />,
  );
  return { onBankLegsChange, onAmountChange };
};

afterEach(cleanup);

describe("SplitPaymentModal with Payment Modes", () => {
  it("shows Cash, each mode and Due, and reports bank parts per mode", () => {
    const { onBankLegsChange, onAmountChange } = mount();
    for (const name of ["Cash", "GPay", "PhonePe", "Due"]) expect(screen.getByRole("button", { name })).toBeDefined();
    expect(screen.queryByRole("button", { name: "Card" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "GPay" }));
    fireEvent.change(screen.getByPlaceholderText(/0.00/), { target: { value: "30" } });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    fireEvent.click(screen.getByRole("button", { name: "PhonePe" }));
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    const last = onBankLegsChange.mock.calls.at(-1)![0];
    expect(last).toEqual([{ payModeId: 1, bank_id: 2, amount: 30 }, { payModeId: 2, bank_id: 1, amount: 70 }]);
    expect(onAmountChange).toHaveBeenCalledWith("BANK", expect.stringContaining("100"));
  });

  it("reopens with the saved bank parts", () => {
    mount({ bankLegs: [{ payModeId: 2, bank_id: 1, amount: 100 }] });
    expect(screen.getByText(/PhonePe — /)).toBeDefined();
    expect(screen.getByText("Balanced")).toBeDefined();
  });

  it("keeps the single Card tab when no Payment Modes exist", () => {
    mount({ payModes: [] });
    expect(screen.getByRole("button", { name: "Card" })).toBeDefined();
    expect(screen.queryByRole("button", { name: "GPay" })).toBeNull();
  });
});
