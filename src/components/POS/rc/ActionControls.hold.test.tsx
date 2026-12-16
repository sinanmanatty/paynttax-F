// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import ActionControls from "./ActionControls";

afterEach(cleanup);

const props = (over: Record<string, unknown> = {}) =>
  ({
    activeRole: "cashier",
    canSendToKot: true,
    canSettleBill: true,
    sending: false,
    settling: false,
    paymentMode: "CASH",
    onPaymentModeChange: () => {},
    banks: [],
    bankId: null,
    onBankChange: () => {},
    splitMode: false,
    splitAmounts: { CASH: "", BANK: "", CREDIT: "" },
    onEditSplit: () => {},
    total: 10,
    onSendToKot: () => {},
    onSendToKotAndPrint: () => {},
    onSettleBill: () => {},
    onSettleBillAndPrint: () => {},
    onHold: () => {},
    onDiscard: () => {},
    ...over,
  }) as unknown as React.ComponentProps<typeof ActionControls>;

describe("ActionControls Hold (POS-CHARGES-01)", () => {
  it("disables Hold, explains why, and never calls onHold when blocked", () => {
    const onHold = vi.fn();
    render(<ActionControls {...props({ onHold, holdUnavailableReason: "no hold for V2 draft" })} />);
    fireEvent.click(screen.getByRole("button", { name: "More actions" }));
    const btn = screen.getByRole("button", { name: "Hold" }) as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
    expect(screen.getByTestId("v2-hold-unavailable").textContent).toContain("no hold for V2 draft");
    fireEvent.click(btn);
    expect(onHold).not.toHaveBeenCalled();
  });
  it("keeps Hold working when no reason is set (V2 OFF / sent orders)", () => {
    const onHold = vi.fn();
    render(<ActionControls {...props({ onHold })} />);
    fireEvent.click(screen.getByRole("button", { name: "More actions" }));
    const btn = screen.getByRole("button", { name: "Hold" }) as HTMLButtonElement;
    expect(btn.disabled).toBe(false);
    expect(screen.queryByTestId("v2-hold-unavailable")).toBeNull();
    fireEvent.click(btn);
    expect(onHold).toHaveBeenCalledOnce();
  });
});
