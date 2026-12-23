// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import LandedCostSection, { chargeErrors, landedChargesTotal, previewLines } from "./LandedCostSection";

const mocks = vi.hoisted(() => ({ getInventoryFeatures: vi.fn(), previewLandedCost: vi.fn() }));
vi.mock("../../services/inventory/uomV3Service", () => mocks);

const feature = (effective, blocker = null) => ({ data: { data: [
  { feature: "LANDED_COST", enabled: effective, released: effective, effective, blocker }] } });
const items = [
  { product_id: 1, product_name: "Rice", qty: 10, rate: 40, discount_pct: 0, tax_pct: 5 },
  { product_id: 2, product_name: "Oil", qty: 5, rate: 100, discount_pct: 10, tax_pct: 5 },
];

function Harness({ initial = [], locked = false, onAvail }) {
  const [charges, setCharges] = useState(initial);
  return <LandedCostSection charges={charges} onChange={setCharges} getItems={() => items} locked={locked}
    onAvailabilityChange={onAvail} />;
}

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("landed cost helpers", () => {
  it("totals only positive amounts and flags invalid ones", () => {
    expect(landedChargesTotal([{ amount: "50" }, { amount: "" }, { amount: "-3" }])).toBe(50);
    expect(chargeErrors([{ amount: "0" }, { amount: "1" }])).toEqual(["Enter an amount greater than zero", null]);
  });
  it("estimates net-of-tax values without changing tax rules", () => {
    expect(previewLines(items, "exclusive").map((l) => l.net_acquisition_cost)).toEqual(["400.0000", "450.0000"]);
    expect(previewLines([{ product_id: 1, qty: 1, rate: 105, tax_pct: 5 }], "inclusive")[0].net_acquisition_cost)
      .toBe("100.0000");
  });
});

describe("LandedCostSection", () => {
  it("renders nothing and reports unavailable while the feature is off", async () => {
    mocks.getInventoryFeatures.mockResolvedValue(feature(false, "accountant approval pending"));
    const onAvail = vi.fn();
    const { container } = render(<Harness onAvail={onAvail} />);
    await waitFor(() => expect(onAvail).toHaveBeenCalledWith(false));
    expect(container.textContent).toBe("");
  });

  it("shows saved charges read-only with a warning when the feature is off", async () => {
    mocks.getInventoryFeatures.mockResolvedValue(feature(false, "accountant approval pending"));
    render(<Harness initial={[{ charge_type: "FREIGHT", basis: "QUANTITY", amount: "30", description: "" }]} />);
    expect(await screen.findByText(/switched off \(accountant approval pending\)/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Add charge" })).toBeNull();
    expect(screen.getByLabelText(/Amount/).disabled).toBe(true);
  });

  it("adds a charge, validates it and previews the server allocation", async () => {
    mocks.getInventoryFeatures.mockResolvedValue(feature(true));
    mocks.previewLandedCost.mockResolvedValue({ data: { data: { total_charges: "60.0000", lines: [
      { index: 0, allocated_landed_cost: "40.0000", net_acquisition_cost: "440.0000" },
      { index: 1, allocated_landed_cost: "20.0000", net_acquisition_cost: "470.0000" }] } } });
    render(<Harness />);
    fireEvent.click(await screen.findByRole("button", { name: "Add charge" }));
    fireEvent.click(screen.getByRole("button", { name: "Preview allocation" }));
    expect(await screen.findByText("Fix the highlighted charges first")).toBeTruthy();
    expect(mocks.previewLandedCost).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(/Amount/), { target: { value: "60" } });
    fireEvent.click(screen.getByRole("button", { name: "Preview allocation" }));
    expect(await screen.findByText("440.0000")).toBeTruthy();
    expect(mocks.previewLandedCost).toHaveBeenCalledWith({
      lines: [{ product_id: 1, qty: "10", base_qty: "10", net_acquisition_cost: "400.0000" },
              { product_id: 2, qty: "5", base_qty: "5", net_acquisition_cost: "450.0000" }],
      charges: [{ charge_type: "FREIGHT", basis: "QUANTITY", amount: "60", description: null }],
    });
    expect(screen.getByText("Total charges:").textContent).toContain("60.00");
  });

  it("locks the charges of a posted purchase", async () => {
    mocks.getInventoryFeatures.mockResolvedValue(feature(true));
    render(<Harness locked initial={[{ charge_type: "LOADING", basis: "VALUE", amount: "12", description: "" }]} />);
    expect(await screen.findByText(/Posted purchase: charges cannot be edited/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Remove charge/ })).toBeNull();
  });
});

describe("LandedCostSection hidden until opened", () => {
  it("stays mounted and reports availability but renders nothing while hidden with no charges", async () => {
    mocks.getInventoryFeatures.mockResolvedValue(feature(true));
    const onAvail = vi.fn();
    const { container } = render(<LandedCostSection charges={[]} onChange={() => {}} getItems={() => items} hidden
      onAvailabilityChange={onAvail} />);
    await waitFor(() => expect(onAvail).toHaveBeenCalledWith(true));
    expect(container.textContent).toBe("");
  });

  it("still shows charges that already exist even when hidden is set", async () => {
    mocks.getInventoryFeatures.mockResolvedValue(feature(true));
    render(<LandedCostSection charges={[{ charge_type: "FREIGHT", basis: "QUANTITY", amount: "200", description: "" }]}
      onChange={() => {}} getItems={() => items} hidden />);
    expect(await screen.findByText("Landed cost (same supplier bill)")).toBeTruthy();
  });
});

describe("LandedCostSection preview", () => {
  it("goes away when the page resets the charges", async () => {
    mocks.getInventoryFeatures.mockResolvedValue(feature(true));
    mocks.previewLandedCost.mockResolvedValue({ data: { data: { total_charges: "60.0000", lines: [
      { index: 0, allocated_landed_cost: "40.0000", net_acquisition_cost: "440.0000" },
      { index: 1, allocated_landed_cost: "20.0000", net_acquisition_cost: "470.0000" }] } } });
    const charges = [{ charge_type: "FREIGHT", basis: "QUANTITY", amount: "60", description: "" }];
    const props = { onChange: () => {}, getItems: () => items };
    const view = render(<LandedCostSection charges={charges} {...props} />);
    fireEvent.click(await screen.findByRole("button", { name: "Preview allocation" }));
    expect(await screen.findByText("440.0000")).toBeTruthy();
    view.rerender(<LandedCostSection charges={[]} {...props} />);
    await waitFor(() => expect(screen.queryByText("440.0000")).toBeNull());
  });
});
