// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

vi.mock("../../../store/authStore", () => ({ useAuthStore: (sel: (s: { staffRole: string | null }) => unknown) => sel({ staffRole: null }) }));

import ActionControls from "./ActionControls";

const props = (over: Record<string, unknown> = {}) => ({
  activeRole: "RESTAURANT", canSendToKot: true, canSettleBill: true, sending: false, settling: false,
  paymentMode: "CASH", onPaymentModeChange: () => {}, banks: [{ id: 1, name: "SBI" }], bankId: 1, onBankChange: () => {},
  splitMode: false, splitAmounts: { CASH: "", BANK: "", CREDIT: "" }, onEditSplit: () => {}, total: 10,
  onSendToKot: () => {}, onSendToKotAndPrint: () => {}, onSettleBill: () => {}, onSettleBillAndPrint: () => {},
  onHold: () => {}, onDiscard: () => {},
  ...over,
}) as unknown as React.ComponentProps<typeof ActionControls>;

afterEach(cleanup);

describe("ActionControls payment row", () => {
  it("shows Cash, each Payment Mode and Due, with no bank dropdown and no dead buttons", () => {
    const onPayModeSelect = vi.fn();
    render(<ActionControls {...props({
      paymentMode: "BANK", payModeId: 2, onPayModeSelect,
      payModes: [{ id: 1, name: "Card", bank_id: 3 }, { id: 2, name: "GPay", bank_id: 2 }],
    })} />);
    for (const name of ["Cash", "Card", "GPay", "Due"]) expect(screen.getByRole("button", { name })).toBeDefined();
    expect(screen.queryByRole("button", { name: "Other" })).toBeNull();
    expect(screen.queryByRole("button", { name: "EBill" })).toBeNull();
    expect(screen.queryByText("Default bank")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Card" }));
    expect(onPayModeSelect).toHaveBeenCalledWith(1);
  });

  it("falls back to Cash, Card and Due when no Payment Modes are set up", () => {
    const onPaymentModeChange = vi.fn();
    render(<ActionControls {...props({ onPaymentModeChange, payModes: [] })} />);
    fireEvent.click(screen.getByRole("button", { name: "Card" }));
    expect(onPaymentModeChange).toHaveBeenCalledWith("BANK");
  });
});

describe("ActionControls kitchen and more menus", () => {
  it("KOT sends alone; KOT + Print is in its menu", () => {
    const onSendToKot = vi.fn();
    const onSendToKotAndPrint = vi.fn();
    render(<ActionControls {...props({ onSendToKot, onSendToKotAndPrint })} />);
    expect(screen.queryByRole("button", { name: "KOT + Print" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "KOT" }));
    expect(onSendToKot).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole("button", { name: "More KOT options" }));
    fireEvent.click(screen.getByRole("button", { name: "KOT + Print" }));
    expect(onSendToKotAndPrint).toHaveBeenCalledOnce();
    expect(screen.queryByRole("button", { name: "KOT + Print" })).toBeNull();
  });

  it("Discard is in the More menu and closes it", () => {
    const onDiscard = vi.fn();
    render(<ActionControls {...props({ onDiscard })} />);
    expect(screen.queryByRole("button", { name: "Discard" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "More actions" }));
    fireEvent.click(screen.getByRole("button", { name: "Discard" }));
    expect(onDiscard).toHaveBeenCalledOnce();
    expect(screen.queryByRole("button", { name: "Discard" })).toBeNull();
  });
});

describe("ActionControls KOT blocked reason", () => {
  it("explains why KOT is disabled", () => {
    render(<ActionControls {...props({ canSendToKot: false, kotBlockedReason: "Pick a table to send to the kitchen" })} />);
    expect(screen.getByTestId("kot-blocked-reason").textContent).toContain("Pick a table");
    expect((screen.getByRole("button", { name: "KOT" }) as HTMLButtonElement).disabled).toBe(true);
  });
  it("names the bank parts of a split in the chip", () => {
    render(<ActionControls {...props({
      splitMode: true, splitAmounts: { CASH: "40", BANK: "60", CREDIT: "" }, total: 100,
      payModes: [{ id: 1, name: "GPay", bank_id: 2 }], splitBankLegs: [{ payModeId: 1, amount: 60 }],
    })} />);
    expect(screen.getByText(/Cash .*40.* \+ GPay .*60/)).toBeDefined();
  });
});
