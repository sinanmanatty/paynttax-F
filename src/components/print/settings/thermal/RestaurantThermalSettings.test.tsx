// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

vi.mock("./KotPrintSettings", () => ({ default: () => <div>KOT SECTION</div> }));
vi.mock("./DeliverySlipSettings", () => ({ default: () => <div>DELIVERY SECTION</div> }));
vi.mock("./RestaurantBillSettings", () => ({ default: () => <div>BILL SECTION</div> }));

import RestaurantThermalSettings from "./RestaurantThermalSettings";

afterEach(cleanup);

describe("RestaurantThermalSettings", () => {
  it("opens on the customer bill and switches to the kitchen ticket and back", () => {
    render(<RestaurantThermalSettings />);
    expect(screen.getByText("BILL SECTION")).toBeDefined();
    expect(screen.queryByText("KOT SECTION")).toBeNull();
    fireEvent.click(screen.getByRole("tab", { name: "Kitchen Ticket" }));
    expect(screen.getByText("KOT SECTION")).toBeDefined();
    expect(screen.queryByText("BILL SECTION")).toBeNull();
    fireEvent.click(screen.getByRole("tab", { name: "Delivery Slip" }));
    expect(screen.getByText("DELIVERY SECTION")).toBeDefined();
    expect(screen.queryByText("KOT SECTION")).toBeNull();
    fireEvent.click(screen.getByRole("tab", { name: "Customer Bill" }));
    expect(screen.getByText("BILL SECTION")).toBeDefined();
  });
});
