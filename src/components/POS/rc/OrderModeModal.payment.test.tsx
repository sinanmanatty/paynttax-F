// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../services/creations/kotMasterService", () => ({ getNextTakeawayToken: vi.fn() }));

import OrderModeModal, { type OrderModePayload } from "./OrderModeModal";

const initial: OrderModePayload = {
  tableId: null, tableName: null, coverCount: null, customerName: null, customerPhone: "9876543210", tokenNumber: "",
  deliveryAddress: "MG Road", isCod: null, driverId: null, driverName: null, aggregatorPlatform: null,
  platformOrderId: "", riderPickupPin: "",
};
const mount = (over: Partial<OrderModePayload> = {}) => {
  const onConfirm = vi.fn();
  render(<OrderModeModal open mode="DELIVERY" tables={[]} customers={[]} orderTypes={[]} activeKots={[]} drivers={[]}
    initial={{ ...initial, ...over }} onConfirm={onConfirm} onClose={vi.fn()} />);
  return onConfirm;
};
const checked = (name: string) => (screen.getByRole("radio", { name }) as HTMLInputElement).checked;

afterEach(cleanup);

describe("delivery payment choice", () => {
  it("starts on cash on delivery and saves it when the cashier changes nothing", () => {
    const onConfirm = mount();
    expect(checked("Cash on delivery")).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: /Confirm/ }));
    expect(onConfirm.mock.calls[0][0].isCod).toBe(true);
  });

  it("saves already paid, and shows it again when reopened", () => {
    const onConfirm = mount();
    fireEvent.click(screen.getByRole("radio", { name: "Already paid" }));
    fireEvent.click(screen.getByRole("button", { name: /Confirm/ }));
    expect(onConfirm.mock.calls[0][0].isCod).toBe(false);
    cleanup();
    mount({ isCod: false });
    expect(checked("Already paid")).toBe(true);
  });
});
