// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const state = vi.hoisted(() => ({ settings: {} as Record<string, unknown>, print: vi.fn(), nav: vi.fn() }));
vi.mock("../../../../context/PrintSettingsContext", () => ({
  usePrintSettings: () => ({ settings: state.settings, updateSetting: vi.fn(), settingsReady: true }),
}));
vi.mock("../../../../utils/kotPrint", () => ({ printDeliverySlip: state.print }));
vi.mock("react-router-dom", async (orig) => ({ ...(await orig<typeof import("react-router-dom")>()), useNavigate: () => state.nav }));

import DeliverySlipSettings from "./DeliverySlipSettings";

const mount = (settings: Record<string, unknown> = {}, search = "") => {
  state.settings = settings;
  render(<MemoryRouter><DeliverySlipSettings search={search} /></MemoryRouter>);
};
afterEach(() => { cleanup(); state.print.mockReset(); state.nav.mockReset(); });

describe("DeliverySlipSettings", () => {
  it("shows the layout name, previews the sample and switches sample orders", () => {
    mount();
    expect(screen.getByText("Standard slip")).toBeDefined();
    expect(screen.getByLabelText("Delivery slip preview").textContent).toContain("COLLECT");
    fireEvent.click(screen.getByRole("tab", { name: "Delivery (paid)" }));
    expect(screen.getByLabelText("Delivery slip preview").textContent).toContain("PREPAID");
  });

  it("opens Select and the designer, and test prints", () => {
    mount({ deliveryLayout: "compact" });
    expect(screen.getByText("Compact slip")).toBeDefined();
    fireEvent.click(screen.getByText("Select"));
    expect(state.nav).toHaveBeenCalledWith("/settings/print/delivery-templates");
    fireEvent.click(screen.getByRole("button", { name: "Open Designer" }));
    expect(state.nav).toHaveBeenCalledWith("/settings/print/delivery-designer");
    fireEvent.click(screen.getByRole("button", { name: "Test print delivery slip" }));
    expect(state.print).toHaveBeenCalledTimes(1);
  });

  it("hides when the search does not match", () => {
    mount({}, "zzz");
    expect(screen.queryByText("Delivery Slip (Rider Copy)")).toBeNull();
  });
});
